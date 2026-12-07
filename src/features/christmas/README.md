# VOZOL EGY – Christmas Experience

Everything Christmas lives in this folder (plus the SQL in `supabase/`).
Snow, music, the gift button/modal, and the gift coupon in cart + checkout.

## What is where

| File | What it does |
|---|---|
| `config/christmas.config.js` | **All switches and settings.** Start here. |
| `components/ChristmasExperience.jsx` | The one component the website renders. Decides what to show. Loads the CSS. |
| `components/ChristmasSnow.jsx` | Falling snow (CSS animation, no libraries). |
| `components/ChristmasMusic.jsx` + `hooks/useChristmasMusic.js` | Background music + ON/OFF button. |
| `components/ChristmasGiftButton.jsx` | Floating gift icon (bottom-left). |
| `components/ChristmasGiftModal.jsx`, `ChristmasGiftBox.jsx`, `ChristmasReward.jsx` | The gift pop-up, the 3 boxes, the result screen. |
| `hooks/useChristmasReward.js` | Steps of the modal + server request. |
| `services/christmasRewardService.js` | **The only file that talks to Supabase.** |
| `hooks/useChristmasCheckout.js`, `components/ChristmasCheckout*.jsx`, `ChristmasCartDiscount.jsx` | Coupon in cart and checkout. |
| `styles/christmas.css` | All styles (every class starts with `christmas-`). |
| `assets/christmas-music.mp3` | The music file. |
| `../../../supabase/migrations/20261207000000_christmas_rewards.sql` | Database tables + functions. |
| `../../../supabase/christmas/christmas_rollback.sql` | Cleanup script. |

## How it works (short)

1. A customer **must be logged in** to open a gift (see Limitations).
2. Clicking any box calls the database function `christmas_claim_gift()`. **The database picks the reward** (1/3 FREE SHIPPING, 1/3 5% OFF, 1/3 10% OFF) using a cryptographic random number. The browser does not send which box was clicked, so boxes cannot influence the reward.
3. The table has `UNIQUE (campaign_id, user_id)`: one gift per customer, enforced by the database even for simultaneous requests. Opening again just returns the same gift.
4. Coupon codes look like `XMAS-7F3A-9C21`, are unique, and belong to one user.
5. "Shop Now" remembers the code (text only) so cart/checkout show the discount. In checkout the customer can also type the code.
6. **Discounts are calculated by the database.** With a valid coupon, checkout calls `christmas_place_order()`, which in ONE transaction: reads prices from the `products` table (browser prices ignored), locks the coupon row, validates owner/expiry/unused, computes the discount, inserts the order and items, and marks the coupon used. Two simultaneous checkouts cannot both use a coupon.
7. Orders **without** a coupon use the original checkout code, untouched.

Rules implemented: 5%/10% apply to the product subtotal. Shipping rules are unchanged (100 LE, free from 2500 LE). The FREE SHIPPING coupon works for Standard Delivery only, and is refused (not consumed) if the order already has free shipping. Only one coupon per order. The 2500 LE threshold is checked on the subtotal *before* the percentage discount.

## Configuration guide (`config/christmas.config.js`)

- Enable/disable everything: `ENABLE_CHRISTMAS: true / false`
- Snow: `ENABLE_SNOW`; intensity `SNOW.FLAKE_COUNT_*`; size `SNOW.MIN/MAX_SIZE_PX`; speed `SNOW.MIN/MAX_DURATION_SECONDS` (smaller = faster)
- Music: `ENABLE_MUSIC`; volume `MUSIC.VOLUME`; replace the file `assets/christmas-music.mp3` (same name, make sure you own the rights)
- Gift button / modal: `ENABLE_GIFT_BUTTON`, `ENABLE_GIFT_MODAL`
- Campaign dates (what visitors see): `CAMPAIGN_START`, `CAMPAIGN_END`

### Change campaign dates / coupon expiry (server side – this is what is enforced)
Run in the Supabase SQL editor (test project first):
```sql
update public.christmas_campaigns
set starts_at = '2026-12-01T00:00:00+02:00',
    ends_at   = '2027-01-01T00:00:00+02:00',
    coupon_valid_days = 7,                         -- days a coupon lives after opening
    coupons_expire_by = '2027-01-08T00:00:00+02:00' -- no coupon lives past this
where id = 'christmas-2026';
```
Keep `CAMPAIGN_START/END` in the config equal to `starts_at/ends_at`.

## Database setup (TEST database first!)

1. Create a **separate** Supabase project for testing (the project cannot tell which database your Vercel Preview uses – check your Vercel env vars `VITE_SUPABASE_URL`; do not assume Preview is separate from Production).
2. Run `supabase/migrations/20261207000000_christmas_rewards.sql` in that project's SQL editor (or `supabase db push` against the linked test project).
3. Point a local `.env.local` at the test project (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). No service-role key is needed or used anywhere.
4. Only after full testing, apply the same file to production.

Not verified against your real schema: the SQL inserts into `orders` / `order_items` using the same columns as your current checkout, and assumes `products` has `id, name, flavor, price`. If your `orders` table has extra NOT NULL columns without defaults, the first test order will tell you.

## HOW TO REMOVE THE CHRISTMAS EXPERIENCE

### Option A – Temporarily disable
In `config/christmas.config.js` set `ENABLE_CHRISTMAS: false`. No music, snow, button, modal, timers, listeners or requests. Cart/checkout behave as original.
Server side (optional): `update public.christmas_campaigns set is_active = false;`

### Option B – Completely remove
1. `src/App.jsx`: delete the import `import ChristmasExperience from "./features/christmas/components/ChristmasExperience";` (and its comment line).
2. `src/App.jsx`: delete the line `<ChristmasExperience />` (and its comment).
3. `src/pages/Cart/CartPage.jsx`: delete the `ChristmasCartDiscount` import and the `<ChristmasCartDiscount ... />` line.
4. `src/pages/Checkout/CheckoutPage.jsx`: revert the Christmas edits (all marked with `CHRISTMAS` comments) – see the list below.
5. Delete the folder `src/features/christmas/` (this also deletes the CSS and the mp3; no CSS import exists anywhere else).
6. Database: run `supabase/christmas/christmas_rollback.sql` on test, then production. It drops the Christmas functions and **keeps** redeemed coupons by renaming the tables to `*_archive` (they document discounts on real orders). Orders, customers, products are never touched.
7. Delete `supabase/migrations/20261207000000_christmas_rewards.sql` and `supabase/christmas/` from the repo (only after the rollback ran).
8. There are no Christmas backend functions outside the database. There are no new environment variables.
9. Verify: `npm run build` succeeds; home page has no snow/music/gift button; add a product → cart → checkout → place an order; search the project for `christmas` (only unrelated words should remain).

## FILES MODIFIED OUTSIDE THE CHRISTMAS FOLDER

**`src/App.jsx`** – render the experience. Added: 1 import + `<ChristmasExperience />`. Reverse: delete both.

**`src/pages/Cart/CartPage.jsx`** – show the applied gift discount. Added: 1 import + `<ChristmasCartDiscount subtotal={subtotal} shipping={shipping} />` (renders nothing unless a valid coupon is applied). Reverse: delete both.

**`src/pages/Checkout/CheckoutPage.jsx`** – real coupon integration (all lines contain `CHRISTMAS`). Added:
1. 3 imports (hook, coupon box, summary row).
2. `const christmas = useChristmasCheckout({ subtotal, deliveryMethod });`
3. `isFreeStandardShipping` also true when the coupon gives free shipping: remove `&& (... || christmas.freeShippingApplied)` → back to `deliveryMethod === "standard" && numericSubtotal >= FREE_SHIPPING_THRESHOLD`.
4. `currentTotal` minus `christmas.discountAmount` → remove the subtraction.
5. Start of `createOrderInSupabase`: `if (christmas.isValid) { return christmas.placeOrder(...) }` → delete the block.
6. In `sendOrderEmail`: `isFreeShipping = isFreeStandardShipping` (original: the threshold expression) and `orderItems + christmas.emailDiscountHtml` (original: `orderItems`).
7. Guard `if (christmas.status === "checking") {...}` in `handlePlaceOrder` and the coupon-aware `alert(...)` in its catch (original: the plain alert text).
8. In the delivery option text: the extra `christmas.freeShippingApplied ? (...) :` branch.
9. In the summary: `<ChristmasCheckoutCoupon .../>`, `<ChristmasCheckoutSummaryRows .../>`, and `- christmas.discountAmount` on the express total.
Tip: `git diff src/pages/Checkout/CheckoutPage.jsx` against `main` shows exactly these lines, or simply restore the file from `main` (`git checkout main -- src/pages/Checkout/CheckoutPage.jsx`) *if you have not changed it on main since*.

## Music notes
- The audio object is created once; React re-renders and page navigation never restart it. A full refresh restarts from 00:00.
- Browsers block sound until the visitor interacts; if blocked, music starts on the first click/tap/key, and the music button pulses. Autoplay with sound cannot be guaranteed.
- "Off" lasts while browsing; a refresh tries to play again (as requested).
- The included track is an original synthesized music-box arrangement of two public-domain melodies (Jingle Bells, We Wish You a Merry Christmas), ~66 s, looped. Replace it if you want a richer recording.

## Limitations (honest)
- **Guests:** the site has no reliable guest identity (guest checkout exists but nothing identifies a guest server-side). localStorage/cookies are forgeable, so guests cannot claim; they are asked to log in/register. One gift per **account** is guaranteed by the database; a person can still create several accounts (email verification settings in your Supabase project decide how hard that is).
- Coupon orders require login (the coupon belongs to an account).
- Cart drawer (`CartDrawer.jsx`) does not show the gift; cart page and checkout do. Express WhatsApp message does not list the discount (express total is "to be confirmed"); the order row in Supabase does.
- EmailJS template is unchanged; the discount line is appended to the item list and the total is correct.
- Products' `available/stock_quantity` are not checked by the coupon order function (same as the existing checkout).
- Random reward = `gen_random_uuid()` (cryptographic) mod 3: equal 1/3 each.
