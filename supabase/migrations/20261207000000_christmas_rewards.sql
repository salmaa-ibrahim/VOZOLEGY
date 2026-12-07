-- =====================================================================
-- VOZOL EGY - CHRISTMAS EXPERIENCE - DATABASE MIGRATION
-- File: supabase/migrations/20261207000000_christmas_rewards.sql
--
-- !! DO NOT RUN THIS ON THE PRODUCTION DATABASE FIRST !!
-- Apply it to a separate TEST Supabase project first (see
-- src/features/christmas/README.md -> "Database setup").
--
-- WHAT THIS FILE CREATES (nothing existing is altered or dropped):
--   Tables
--     1. christmas_campaigns      - campaign dates + coupon lifetime (1 row)
--     2. christmas_rewards        - one row per customer gift/coupon
--   Functions (all start with "christmas_")
--     3. christmas_discount_for   - internal math: reward -> discount
--     4. christmas_claim_gift     - assigns the RANDOM reward (server side)
--     5. christmas_preview_coupon - checks a coupon for the cart/checkout UI
--     6. christmas_place_order    - creates the order AND redeems the
--                                   coupon in ONE atomic transaction
--
-- EXISTING TABLES THAT THESE FUNCTIONS READ/WRITE (not altered):
--   products (read), auth.users (read email), orders (insert),
--   order_items (insert).  No columns are added to them.
--
-- SAFE TO RE-RUN: uses "if not exists" / "create or replace".
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. CAMPAIGN SETTINGS  (the SERVER is the authority for dates/expiry)
-- ---------------------------------------------------------------------
create table if not exists public.christmas_campaigns (
  id                text primary key,                -- e.g. 'christmas-2026'
  starts_at         timestamptz not null,            -- gifts can be opened from here...
  ends_at           timestamptz not null,            -- ...until here
  coupon_valid_days integer     not null check (coupon_valid_days > 0),
  coupons_expire_by timestamptz not null,            -- hard cap for every coupon
  is_active         boolean     not null default true -- master switch on the server
);

-- Default campaign. Egypt is UTC+2 in December.
-- Edit later with a normal UPDATE (see README "Change campaign dates").
insert into public.christmas_campaigns
  (id, starts_at, ends_at, coupon_valid_days, coupons_expire_by)
values
  ('christmas-2026',
   '2026-12-01T00:00:00+02:00',
   '2027-01-01T00:00:00+02:00',
   7,
   '2027-01-08T00:00:00+02:00')
on conflict (id) do nothing;


-- ---------------------------------------------------------------------
-- 2. REWARDS / COUPONS  (one row = one customer's gift = one coupon)
-- ---------------------------------------------------------------------
create table if not exists public.christmas_rewards (
  id                    uuid primary key default gen_random_uuid(),
  campaign_id           text        not null references public.christmas_campaigns(id),

  -- Customer that owns the coupon (Supabase Auth user id).
  -- Intentionally NOT a foreign key to auth.users, so this table can never
  -- block deleting a user account in the existing website.
  user_id               uuid        not null,

  reward_type           text        not null
                          check (reward_type in ('FREE_SHIPPING', 'PERCENT_5', 'PERCENT_10')),
  coupon_code           text        not null unique,
  created_at            timestamptz not null default now(),
  expires_at            timestamptz not null,

  -- Filled in when the coupon is used on an order:
  redeemed_at           timestamptz,
  redeemed_order_id     text,        -- text on purpose: works whatever type orders.id has
  redeemed_order_number text,
  discount_amount       numeric,     -- money actually taken off (EGP)

  -- ONE GIFT PER CUSTOMER PER CAMPAIGN. The database itself enforces this,
  -- so two simultaneous requests (two tabs/devices) cannot both succeed.
  constraint christmas_rewards_one_per_user unique (campaign_id, user_id),

  -- A coupon is either fully "redeemed" or not at all.
  constraint christmas_rewards_redeemed_consistent
    check ((redeemed_at is null) = (redeemed_order_number is null))
);

create index if not exists christmas_rewards_user_idx on public.christmas_rewards (user_id);


-- ---------------------------------------------------------------------
-- 3. LOCK THE TABLES DOWN
--    The browser can NEVER insert/update/delete these tables directly.
--    It can only (a) read its OWN reward row and (b) call the functions.
-- ---------------------------------------------------------------------
alter table public.christmas_campaigns enable row level security;
alter table public.christmas_rewards   enable row level security;

revoke all on public.christmas_campaigns from anon, authenticated;
revoke all on public.christmas_rewards   from anon, authenticated;

grant select on public.christmas_rewards to authenticated;

drop policy if exists "christmas_rewards_read_own" on public.christmas_rewards;
create policy "christmas_rewards_read_own"
  on public.christmas_rewards
  for select
  to authenticated
  using (user_id = auth.uid());


-- ---------------------------------------------------------------------
-- 4. INTERNAL HELPER: how much does a reward take off this order?
--    This is the ONLY place the discount math lives (used by both the
--    preview and the real order function, so they can never disagree).
--
--    Existing shipping rules (copied from src/contexts/CartContext.jsx):
--      standard delivery: 100 EGP, FREE when subtotal >= 2500
--      express delivery : shipping is "by agreement" (0 in the total)
--    If you ever change those numbers in the website, change them here too.
-- ---------------------------------------------------------------------
create or replace function public.christmas_discount_for(
  p_reward_type text,
  p_subtotal    numeric,
  p_delivery    text
) returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  c_free_shipping_threshold constant numeric := 2500;
  c_standard_shipping_cost  constant numeric := 100;

  v_base_shipping numeric := 0;
  v_discount      numeric := 0;   -- money off the products
  v_ship_discount numeric := 0;   -- money off the shipping
begin
  if p_delivery = 'standard' then
    v_base_shipping := case when p_subtotal >= c_free_shipping_threshold
                            then 0 else c_standard_shipping_cost end;
  end if;

  if p_reward_type = 'PERCENT_5' then
    v_discount := round(p_subtotal * 0.05, 2);

  elsif p_reward_type = 'PERCENT_10' then
    v_discount := round(p_subtotal * 0.10, 2);

  elsif p_reward_type = 'FREE_SHIPPING' then
    -- Only meaningful for standard delivery that would otherwise cost money.
    if p_delivery <> 'standard' then
      return jsonb_build_object('applicable', false, 'reason', 'FREE_SHIPPING_STANDARD_ONLY');
    elsif v_base_shipping = 0 then
      return jsonb_build_object('applicable', false, 'reason', 'ALREADY_FREE_SHIPPING');
    end if;
    v_ship_discount := v_base_shipping;

  else
    return jsonb_build_object('applicable', false, 'reason', 'UNKNOWN_REWARD');
  end if;

  return jsonb_build_object(
    'applicable',        true,
    'discount',          v_discount,
    'shipping_discount', v_ship_discount,
    'shipping_cost',     v_base_shipping - v_ship_discount,
    'total', case when p_delivery = 'standard'
                  then p_subtotal - v_discount + (v_base_shipping - v_ship_discount)
                  else p_subtotal - v_discount end
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 5. CLAIM A GIFT  -> the server picks the reward at random.
--    The browser does not send which gift was clicked: the gift is only
--    a visual interaction and has NO influence on the reward.
--    Each reward has exactly 1/3 probability.
-- ---------------------------------------------------------------------
create or replace function public.christmas_claim_gift()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user     uuid := auth.uid();
  v_campaign public.christmas_campaigns%rowtype;
  v_reward   public.christmas_rewards%rowtype;
  v_roll     integer;
  v_type     text;
  v_code     text;
  v_expires  timestamptz;
  v_try      integer := 0;
begin
  -- Only logged-in customers can claim (guests cannot be identified safely).
  if v_user is null then
    raise exception 'LOGIN_REQUIRED';
  end if;

  select * into v_campaign
  from public.christmas_campaigns
  where is_active and now() >= starts_at and now() < ends_at
  order by starts_at desc
  limit 1;

  if not found then
    raise exception 'CAMPAIGN_NOT_ACTIVE';
  end if;

  -- Already claimed? Return the SAME reward again (refresh / new device safe).
  select * into v_reward
  from public.christmas_rewards
  where campaign_id = v_campaign.id and user_id = v_user;

  if found then
    return jsonb_build_object(
      'already_claimed', true,
      'reward_type',     v_reward.reward_type,
      'coupon_code',     v_reward.coupon_code,
      'expires_at',      v_reward.expires_at,
      'redeemed',        v_reward.redeemed_at is not null
    );
  end if;

  v_expires := least(now() + make_interval(days => v_campaign.coupon_valid_days),
                     v_campaign.coupons_expire_by);

  loop
    v_try := v_try + 1;

    -- RANDOM REWARD: gen_random_uuid() is cryptographically random.
    -- Its first 32 bits modulo 3 -> 0, 1 or 2 with equal probability.
    v_roll := (abs(('x' || left(replace(gen_random_uuid()::text, '-', ''), 8))::bit(32)::bigint) % 3)::integer;
    v_type := case v_roll when 0 then 'FREE_SHIPPING'
                          when 1 then 'PERCENT_5'
                          else        'PERCENT_10' end;

    -- Unique coupon code, e.g. XMAS-7F3A-9C21
    v_code := 'XMAS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4))
              || '-'  || upper(substr(replace(gen_random_uuid()::text, '-', ''), 5, 4));

    -- ATOMIC: the unique constraints decide the winner if two requests race.
    insert into public.christmas_rewards (campaign_id, user_id, reward_type, coupon_code, expires_at)
    values (v_campaign.id, v_user, v_type, v_code, v_expires)
    on conflict do nothing
    returning * into v_reward;

    if found then
      return jsonb_build_object(
        'already_claimed', false,
        'reward_type',     v_reward.reward_type,
        'coupon_code',     v_reward.coupon_code,
        'expires_at',      v_reward.expires_at,
        'redeemed',        false
      );
    end if;

    -- Nothing inserted: either another request of THIS customer won the race
    -- (return that reward) or the random code collided (try again).
    select * into v_reward
    from public.christmas_rewards
    where campaign_id = v_campaign.id and user_id = v_user;

    if found then
      return jsonb_build_object(
        'already_claimed', true,
        'reward_type',     v_reward.reward_type,
        'coupon_code',     v_reward.coupon_code,
        'expires_at',      v_reward.expires_at,
        'redeemed',        v_reward.redeemed_at is not null
      );
    end if;

    if v_try >= 5 then
      raise exception 'COULD_NOT_CREATE_COUPON';
    end if;
  end loop;
end;
$$;


-- ---------------------------------------------------------------------
-- 6. PREVIEW A COUPON (cart + checkout display only; changes nothing)
--    The subtotal comes from the browser, so this is only for DISPLAY.
--    christmas_place_order recalculates everything from the products table.
-- ---------------------------------------------------------------------
create or replace function public.christmas_preview_coupon(
  p_code            text,
  p_subtotal        numeric,
  p_delivery_method text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user   uuid := auth.uid();
  v_reward public.christmas_rewards%rowtype;
  v_calc   jsonb;
begin
  if v_user is null then
    return jsonb_build_object('valid', false, 'reason', 'LOGIN_REQUIRED');
  end if;

  -- A code that belongs to someone else looks exactly like "not found".
  select * into v_reward
  from public.christmas_rewards
  where coupon_code = upper(trim(coalesce(p_code, ''))) and user_id = v_user;

  if not found then
    return jsonb_build_object('valid', false, 'reason', 'COUPON_NOT_FOUND');
  end if;
  if v_reward.redeemed_at is not null then
    return jsonb_build_object('valid', false, 'reason', 'COUPON_ALREADY_USED');
  end if;
  if v_reward.expires_at <= now() then
    return jsonb_build_object('valid', false, 'reason', 'COUPON_EXPIRED');
  end if;

  v_calc := public.christmas_discount_for(
              v_reward.reward_type, greatest(coalesce(p_subtotal, 0), 0),
              coalesce(p_delivery_method, 'standard'));

  if not (v_calc ->> 'applicable')::boolean then
    return jsonb_build_object('valid', false, 'reason', v_calc ->> 'reason',
                              'reward_type', v_reward.reward_type);
  end if;

  return jsonb_build_object(
    'valid',             true,
    'reward_type',       v_reward.reward_type,
    'expires_at',        v_reward.expires_at,
    'discount',          (v_calc ->> 'discount')::numeric,
    'shipping_discount', (v_calc ->> 'shipping_discount')::numeric,
    'total',             (v_calc ->> 'total')::numeric
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 7. PLACE AN ORDER WITH A COUPON (atomic: order + items + redemption)
--    Used by checkout ONLY when a Christmas coupon is applied.
--    Orders WITHOUT a coupon still use the original checkout code.
--
--    Everything happens in ONE transaction:
--      * prices come from the products table (browser prices ignored)
--      * the coupon row is LOCKED, so two simultaneous checkouts cannot
--        both redeem it (the second one waits, then sees "already used")
--      * if anything fails, nothing is saved and the coupon stays unused
--
--    No new columns on orders: the coupon is written into orders.notes,
--    shipping_cost / total_amount hold the final amounts, and
--    christmas_rewards keeps the discount + order number.
-- ---------------------------------------------------------------------
create or replace function public.christmas_place_order(
  p_coupon_code     text,
  p_items           jsonb,     -- [{ "id": <product id>, "quantity": 2 }, ...]
  p_delivery_method text,      -- 'standard' | 'express'
  p_customer        jsonb      -- full_name, phone, whatsapp, governorate, city,
                               -- street, building, apartment, address_details
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user         uuid := auth.uid();
  v_email        text;
  v_reward       public.christmas_rewards%rowtype;
  v_calc         jsonb;
  v_subtotal     numeric;
  v_item_count   integer;
  v_match_count  integer;
  v_discount     numeric;
  v_ship_disc    numeric;
  v_shipping     numeric;
  v_total        numeric;
  v_order_id     public.orders.id%type;
  v_order_number text;
  v_notes        text;
begin
  if v_user is null then
    raise exception 'LOGIN_REQUIRED';
  end if;
  if p_delivery_method not in ('standard', 'express') then
    raise exception 'INVALID_DELIVERY_METHOD';
  end if;
  if coalesce(trim(p_customer ->> 'full_name'), '') = ''
     or coalesce(trim(p_customer ->> 'phone'), '') = ''
     or coalesce(trim(p_customer ->> 'whatsapp'), '') = ''
     or coalesce(trim(p_customer ->> 'governorate'), '') = ''
     or coalesce(trim(p_customer ->> 'city'), '') = '' then
    raise exception 'MISSING_CUSTOMER_FIELDS';
  end if;

  -- ---- 1. Lines: merge duplicates, validate against the products table ----
  -- The temp table copies the column TYPES of the products table, so this
  -- works whether products.id is a uuid or a number.
  drop table if exists christmas_tmp_lines;
  create temporary table christmas_tmp_lines on commit drop as
  select p.id as product_id, p.name as product_name, p.flavor as flavor,
         0::integer as quantity, p.price as unit_price
  from public.products p
  where false;

  insert into christmas_tmp_lines (product_id, product_name, flavor, quantity, unit_price)
  select p.id, p.name, p.flavor, x.qty, p.price
  from (
    select (item ->> 'id') as id, sum((item ->> 'quantity')::integer)::integer as qty
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as item
    group by (item ->> 'id')
  ) x
  join public.products p on p.id::text = x.id
  where x.qty between 1 and 99;

  select count(distinct (item ->> 'id')) into v_item_count
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as item;
  select count(*) into v_match_count from christmas_tmp_lines;

  if v_item_count = 0 or v_item_count <> v_match_count then
    raise exception 'INVALID_ITEMS';
  end if;

  select sum(quantity * unit_price) into v_subtotal from christmas_tmp_lines;

  -- ---- 2. Lock the coupon row and validate it ----
  select * into v_reward
  from public.christmas_rewards
  where coupon_code = upper(trim(coalesce(p_coupon_code, ''))) and user_id = v_user
  for update;                          -- <- the lock that makes redemption atomic

  if not found then
    raise exception 'COUPON_NOT_FOUND';
  end if;
  if v_reward.redeemed_at is not null then
    raise exception 'COUPON_ALREADY_USED';
  end if;
  if v_reward.expires_at <= now() then
    raise exception 'COUPON_EXPIRED';
  end if;

  v_calc := public.christmas_discount_for(v_reward.reward_type, v_subtotal, p_delivery_method);
  if not (v_calc ->> 'applicable')::boolean then
    raise exception 'COUPON_NOT_APPLICABLE_%', (v_calc ->> 'reason');
  end if;

  v_discount  := (v_calc ->> 'discount')::numeric;
  v_ship_disc := (v_calc ->> 'shipping_discount')::numeric;
  v_shipping  := (v_calc ->> 'shipping_cost')::numeric;
  v_total     := (v_calc ->> 'total')::numeric;

  -- ---- 3. Create the order (same columns as the original checkout) ----
  select email into v_email from auth.users where id = v_user;

  v_order_number := 'VZ-' || right(((extract(epoch from clock_timestamp()) * 1000)::bigint)::text, 8);

  v_notes := case when p_delivery_method = 'standard'
                  then 'Standard delivery - 2-3 business days'
                  else 'Same day express - shipping cost by agreement' end
             || ' | CHRISTMAS COUPON ' || v_reward.coupon_code || ' (' || v_reward.reward_type
             || '): -' || (v_discount + v_ship_disc)::text || ' EGP';

  insert into public.orders (
    user_id, customer_name, customer_email, customer_phone, customer_whatsapp,
    order_number, order_status, delivery_method, shipping_cost,
    governorate, city, street, building_number, apartment_number, address_details,
    subtotal, total_amount, currency, customer_notes, admin_notes, notes
  ) values (
    v_user,
    trim(p_customer ->> 'full_name'),
    v_email,
    trim(p_customer ->> 'phone'),
    trim(p_customer ->> 'whatsapp'),
    v_order_number, 'pending', p_delivery_method, v_shipping,
    trim(p_customer ->> 'governorate'),
    trim(p_customer ->> 'city'),
    nullif(trim(coalesce(p_customer ->> 'street', '')), ''),
    nullif(trim(coalesce(p_customer ->> 'building', '')), ''),
    nullif(trim(coalesce(p_customer ->> 'apartment', '')), ''),
    nullif(trim(coalesce(p_customer ->> 'address_details', '')), ''),
    v_subtotal, v_total, 'EGP', null, null, v_notes
  )
  returning id into v_order_id;

  -- ---- 4. Order items (names/prices come from the products table) ----
  insert into public.order_items (order_id, product_id, product_name, flavor, quantity, unit_price)
  select v_order_id, l.product_id, l.product_name, l.flavor, l.quantity, l.unit_price
  from christmas_tmp_lines l;

  -- ---- 5. Mark the coupon as used (same transaction) ----
  update public.christmas_rewards
  set redeemed_at           = now(),
      redeemed_order_id     = v_order_id::text,
      redeemed_order_number = v_order_number,
      discount_amount       = v_discount + v_ship_disc
  where id = v_reward.id;

  return jsonb_build_object(
    'order_id',          v_order_id,
    'order_number',      v_order_number,
    'reward_type',       v_reward.reward_type,
    'subtotal',          v_subtotal,
    'discount',          v_discount,
    'shipping_discount', v_ship_disc,
    'shipping_cost',     v_shipping,
    'total_amount',      v_total
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 8. WHO MAY CALL WHAT
--    Only logged-in customers ("authenticated") can call the 3 public
--    functions. The internal math helper is not callable from the browser.
-- ---------------------------------------------------------------------
revoke all on function public.christmas_discount_for(text, numeric, text) from public, anon, authenticated;
revoke all on function public.christmas_claim_gift()                       from public, anon;
revoke all on function public.christmas_preview_coupon(text, numeric, text) from public, anon;
revoke all on function public.christmas_place_order(text, jsonb, text, jsonb) from public, anon;

grant execute on function public.christmas_claim_gift()                         to authenticated;
grant execute on function public.christmas_preview_coupon(text, numeric, text)  to authenticated;
grant execute on function public.christmas_place_order(text, jsonb, text, jsonb) to authenticated;
