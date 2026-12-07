/* =========================================================
   CHRISTMAS REWARD SERVICE
   The ONLY file that talks to Supabase for the Christmas feature.

   IMPORTANT SECURITY IDEA
   - The reward is chosen by the DATABASE (function christmas_claim_gift).
   - Discounts are calculated by the DATABASE.
   - This file only sends requests and reads the answers.
     The browser never decides a reward or a discount amount.

   The SQL lives in: supabase/migrations/20261207000000_christmas_rewards.sql
========================================================= */

import { supabase } from "../../../lib/supabase";
import { christmasConfig } from "../config/christmas.config";

/* ---------------------------------------------------------
   FRIENDLY ERROR TEXTS
   The database raises short codes (like COUPON_EXPIRED).
   We turn them into messages for the customer.
--------------------------------------------------------- */
const ERROR_MESSAGES = {
  LOGIN_REQUIRED: "Please log in to use your Christmas gift.",
  CAMPAIGN_NOT_ACTIVE: "The Christmas gift campaign is not running right now.",
  COUPON_NOT_FOUND: "This coupon code is not valid for your account.",
  COUPON_ALREADY_USED: "This coupon has already been used.",
  COUPON_EXPIRED: "This coupon has expired.",
  COUPON_NOT_APPLICABLE_ALREADY_FREE_SHIPPING:
    "Your order already has free shipping, so this coupon is not needed. Keep it for a smaller order!",
  COUPON_NOT_APPLICABLE_FREE_SHIPPING_STANDARD_ONLY:
    "The free-shipping coupon works with Standard Delivery only.",
  INVALID_ITEMS: "Some products in your cart could not be verified. Please refresh your cart.",
  MISSING_CUSTOMER_FIELDS: "Please fill in all required fields.",
};

// Finds a known code inside an error message from Supabase.
export const getFriendlyErrorMessage = (errorOrCode, fallback) => {
  const text = String(errorOrCode?.message || errorOrCode || "");
  const knownCode = Object.keys(ERROR_MESSAGES)
    // longest first, so COUPON_NOT_APPLICABLE_* wins over shorter codes
    .sort((a, b) => b.length - a.length)
    .find((code) => text.includes(code));

  return knownCode
    ? ERROR_MESSAGES[knownCode]
    : fallback || "Something went wrong. Please try again.";
};

/* ---------------------------------------------------------
   1. OPEN A GIFT
   Asks the database to pick the reward at random.
   We do NOT send which gift box was clicked: the box is only
   a visual effect and must never influence the reward.
   Returns: { reward_type, coupon_code, expires_at, redeemed, already_claimed }
--------------------------------------------------------- */
export const claimChristmasGift = async () => {
  const { data, error } = await supabase.rpc("christmas_claim_gift");

  if (error) throw error;

  return data;
};

/* ---------------------------------------------------------
   2. READ MY EXISTING GIFT
   Row Level Security makes sure a customer can only ever read
   their OWN row. Returns null when they have not opened a gift.
--------------------------------------------------------- */
export const getMyChristmasReward = async () => {
  const { data, error } = await supabase
    .from("christmas_rewards")
    .select("reward_type, coupon_code, expires_at, redeemed_at")
    .eq("campaign_id", christmasConfig.CAMPAIGN_ID)
    .maybeSingle();

  if (error) throw error;

  return data;
};

/* ---------------------------------------------------------
   3. PREVIEW A COUPON (for the cart and checkout screens)
   The database returns the discount to DISPLAY. The real
   discount is recalculated again when the order is placed.
--------------------------------------------------------- */
export const previewChristmasCoupon = async (code, subtotal, deliveryMethod) => {
  const { data, error } = await supabase.rpc("christmas_preview_coupon", {
    p_code: code,
    p_subtotal: Number(subtotal || 0),
    p_delivery_method: deliveryMethod,
  });

  if (error) throw error;

  return data;
};

/* ---------------------------------------------------------
   4. PLACE AN ORDER THAT USES A COUPON
   Order + order items + coupon redemption happen together in ONE
   database transaction. We send only product ids and quantities:
   prices come from the products table, never from the browser.
--------------------------------------------------------- */
export const placeOrderWithChristmasCoupon = async ({
  couponCode,
  cartItems,
  deliveryMethod,
  formData,
}) => {
  const { data, error } = await supabase.rpc("christmas_place_order", {
    p_coupon_code: couponCode,
    p_items: cartItems.map((item) => ({
      id: String(item.id),
      quantity: Number(item.quantity || 1),
    })),
    p_delivery_method: deliveryMethod,
    p_customer: {
      full_name: formData.fullName,
      phone: formData.phone,
      whatsapp: formData.whatsapp,
      governorate: formData.governorate,
      city: formData.city,
      street: formData.street,
      building: formData.building,
      apartment: formData.apartment,
      address_details: formData.addressDetails,
    },
  });

  if (error) throw error;

  return data;
};

/* ---------------------------------------------------------
   THE "APPLIED COUPON" CODE (just the text of the code)
   Stored in localStorage so the cart and checkout both know
   which coupon the customer wants to use.

   This is only a CONVENIENCE. It cannot be abused: the database
   re-checks the code, the owner, the expiry and single use every time.
   A small event tells all screens when the code changes.
--------------------------------------------------------- */
const APPLIED_COUPON_KEY = "vozol_christmas_coupon";
const APPLIED_COUPON_EVENT = "vozol-christmas-coupon-changed";

export const getAppliedCouponCode = () => {
  try {
    return localStorage.getItem(APPLIED_COUPON_KEY) || null;
  } catch {
    return null;
  }
};

export const setAppliedCouponCode = (code) => {
  try {
    const cleanCode = String(code || "").trim().toUpperCase();

    if (cleanCode) {
      localStorage.setItem(APPLIED_COUPON_KEY, cleanCode);
    } else {
      localStorage.removeItem(APPLIED_COUPON_KEY);
    }
  } catch {
    // Storage can be blocked (private mode). Nothing else to do.
  }

  window.dispatchEvent(new Event(APPLIED_COUPON_EVENT));
};

export const clearAppliedCouponCode = () => setAppliedCouponCode(null);

// Lets React components re-render when the applied code changes.
export const subscribeToAppliedCoupon = (callback) => {
  window.addEventListener(APPLIED_COUPON_EVENT, callback);
  window.addEventListener("storage", callback); // other browser tabs

  return () => {
    window.removeEventListener(APPLIED_COUPON_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
};
