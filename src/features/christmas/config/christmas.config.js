/* =========================================================
   CHRISTMAS CONFIGURATION  -  THE ONLY FILE YOU NEED TO EDIT
   to turn things on/off or change how they look.

   Everything Christmas-related reads its settings from here.
   Nothing else in the website knows these values.
========================================================= */

export const christmasConfig = {
  /* -------------------------------------------------------
     MASTER SWITCH
     true  -> the Christmas experience is active.
     false -> NOTHING Christmas appears or runs: no music, no snow,
              no gift button, no modal, no timers, no listeners, no
              network requests. The website behaves as before.
  ------------------------------------------------------- */
  ENABLE_CHRISTMAS: true,

  /* -------------------------------------------------------
     INDIVIDUAL SWITCHES (only matter when ENABLE_CHRISTMAS is true)
  ------------------------------------------------------- */
  ENABLE_SNOW: true,
  ENABLE_MUSIC: true,
  ENABLE_GIFT_BUTTON: true,
  // If the modal is off, clicking the gift button does nothing,
  // so turn the button off as well.
  ENABLE_GIFT_MODAL: true,

  /* -------------------------------------------------------
     CAMPAIGN DATES (what the VISITOR sees)
     The whole experience is hidden outside this window.
     Use the Egypt time zone offset (+02:00 in winter).

     IMPORTANT: gifts/coupons are ALSO checked on the server using the
     table `christmas_campaigns` in Supabase. If you change the dates
     here, change them there too (SQL is in README.md, section
     "Change campaign dates / coupon expiry"). The server always wins.
  ------------------------------------------------------- */
  CAMPAIGN_START: "2026-12-01T00:00:00+02:00",
  CAMPAIGN_END: "2027-01-01T00:00:00+02:00",

  // Must match the `id` of the row in the `christmas_campaigns` table.
  CAMPAIGN_ID: "christmas-2026",

  /* -------------------------------------------------------
     COUPON EXPIRY
     Coupon lifetime is decided by the SERVER (it cannot be trusted
     to the browser): columns `coupon_valid_days` and
     `coupons_expire_by` in the `christmas_campaigns` table.
     The expiry date shown to the customer is read from the server.
  ------------------------------------------------------- */

  /* -------------------------------------------------------
     MUSIC
     To use another song: replace the file
       src/features/christmas/assets/christmas-music.mp3
     with your own mp3 (same file name). Make sure you own the rights.
  ------------------------------------------------------- */
  MUSIC: {
    VOLUME: 0.35, // 0 (silent) to 1 (full volume)
  },

  /* -------------------------------------------------------
     SNOW
     More snow     -> raise FLAKE_COUNT_DESKTOP / FLAKE_COUNT_MOBILE
     Bigger flakes -> raise MIN_SIZE_PX / MAX_SIZE_PX
     Faster snow   -> LOWER MIN_DURATION_SECONDS / MAX_DURATION_SECONDS
                      (duration = seconds one flake needs to fall)
     Sideways drift-> MAX_DRIFT_PX
     Keep the counts under ~80 so the page stays smooth on phones.
  ------------------------------------------------------- */
  SNOW: {
    FLAKE_COUNT_DESKTOP: 40,
    FLAKE_COUNT_MOBILE: 20,
    MIN_SIZE_PX: 12,
    MAX_SIZE_PX: 24,
    MIN_DURATION_SECONDS: 10,
    MAX_DURATION_SECONDS: 22,
    MAX_DRIFT_PX: 60,
    MAX_OPACITY: 0.7,
    MOBILE_MAX_WIDTH_PX: 768, // screens narrower than this count as "mobile"
  },

  /* -------------------------------------------------------
     TEXTS shown for each reward
  ------------------------------------------------------- */
  REWARD_TEXT: {
    FREE_SHIPPING: {
      short: "FREE SHIPPING",
      message: "Congratulations! You've won FREE SHIPPING!",
    },
    PERCENT_5: {
      short: "5% OFF",
      message: "Congratulations! You've won 5% OFF your order!",
    },
    PERCENT_10: {
      short: "10% OFF",
      message: "Congratulations! You've won 10% OFF your order!",
    },
  },
};

/* =========================================================
   Is the campaign currently running?
   Used by ChristmasExperience. Checked when the page loads.
========================================================= */
export const isChristmasActive = () => {
  if (!christmasConfig.ENABLE_CHRISTMAS) return false;

  const now = Date.now();
  const start = new Date(christmasConfig.CAMPAIGN_START).getTime();
  const end = new Date(christmasConfig.CAMPAIGN_END).getTime();

  return now >= start && now < end;
};
