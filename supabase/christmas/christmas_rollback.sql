-- =====================================================================
-- CHRISTMAS ROLLBACK / CLEANUP  (run manually, never automatically)
-- Never deletes orders, customers or products.
-- Test on your TEST database first.
-- =====================================================================

-- STEP 1 (safest, recommended): just switch the campaign OFF.
-- Nobody can open gifts; existing unused coupons still work until they expire.
--   update public.christmas_campaigns set is_active = false;
-- To also block coupons immediately:
--   update public.christmas_rewards set expires_at = now() where redeemed_at is null;

-- STEP 2: remove the functions (safe: orders do not depend on them).
drop function if exists public.christmas_place_order(text, jsonb, text, jsonb);
drop function if exists public.christmas_preview_coupon(text, numeric, text);
drop function if exists public.christmas_claim_gift();
drop function if exists public.christmas_discount_for(text, numeric, text);

-- STEP 3: tables. Redeemed coupons are the record of discounts given on real
-- orders, so they are KEPT. Rename them to an archive instead of deleting.
do $$
begin
  if exists (select 1 from public.christmas_rewards where redeemed_at is not null) then
    alter table public.christmas_rewards rename to christmas_rewards_archive;
    alter table public.christmas_campaigns rename to christmas_campaigns_archive;
    raise notice 'Redeemed coupons exist: tables were RENAMED to *_archive, not deleted.';
  else
    drop table public.christmas_rewards;
    drop table public.christmas_campaigns;
    raise notice 'No redeemed coupons: tables dropped.';
  end if;
end $$;
