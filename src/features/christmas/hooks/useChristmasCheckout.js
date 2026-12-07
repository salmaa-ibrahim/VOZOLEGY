/* =========================================================
   useChristmasCheckout
   Connects the Christmas coupon to the EXISTING cart and checkout.
   Used by CartPage and CheckoutPage (see README -> "FILES MODIFIED
   OUTSIDE THE CHRISTMAS FOLDER").

   WHAT IT DOES
   - Remembers which coupon code the customer applied.
   - Asks the server what that coupon is worth for this cart
     (discount numbers come from the DATABASE, not from here).
   - Places the order through the secure database function when a
     valid coupon is applied.

   WHEN CHRISTMAS IS DISABLED
   - It returns "nothing applied" values and makes NO requests, so
     the original checkout behaves exactly as before.
========================================================= */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { useAuth } from "../../../contexts/AuthContext";
import { isChristmasActive } from "../config/christmas.config";
import {
  clearAppliedCouponCode,
  getAppliedCouponCode,
  getFriendlyErrorMessage,
  placeOrderWithChristmasCoupon,
  previewChristmasCoupon,
  setAppliedCouponCode,
  subscribeToAppliedCoupon,
} from "../services/christmasRewardService";

const useChristmasCheckout = ({ subtotal, deliveryMethod }) => {
  const { user, loading: authLoading } = useAuth();

  // Computed once per page load (the feature is on/off for the whole visit).
  const [isActive] = useState(() => isChristmasActive());

  // The applied code, kept in sync across screens and tabs.
  const couponCode = useSyncExternalStore(
    subscribeToAppliedCoupon,
    getAppliedCouponCode,
    () => null,
  );

  const numericSubtotal = Number(subtotal || 0);
  const userId = user?.id || null;

  // Server answer for the current combination of coupon + cart.
  // "key" tells us which combination the answer belongs to.
  const [answer, setAnswer] = useState({ key: "", data: null, failed: false });

  const requestKey = `${couponCode}|${numericSubtotal}|${deliveryMethod}|${userId}`;
  const shouldAsk = isActive && Boolean(couponCode) && Boolean(userId);

  useEffect(() => {
    if (!shouldAsk) return undefined;

    let cancelled = false;

    previewChristmasCoupon(couponCode, numericSubtotal, deliveryMethod)
      .then((data) => {
        if (!cancelled) setAnswer({ key: requestKey, data, failed: false });
      })
      .catch((error) => {
        console.error("CHRISTMAS: coupon preview failed", error);
        if (!cancelled) setAnswer({ key: requestKey, data: null, failed: true });
      });

    return () => {
      cancelled = true;
    };
  }, [shouldAsk, couponCode, numericSubtotal, deliveryMethod, requestKey]);

  /* -------- Work out the status shown to the customer -------- */
  let status = "none"; // no coupon applied
  let message = "";
  let preview = null;

  if (isActive && couponCode) {
    if (authLoading) {
      status = "checking";
    } else if (!userId) {
      status = "login";
      message = "Log in to use your Christmas coupon.";
    } else if (answer.key !== requestKey) {
      status = "checking";
    } else if (answer.failed) {
      status = "error";
      message = "We couldn't check your coupon. Please try again.";
    } else if (answer.data?.valid) {
      status = "valid";
      preview = answer.data;
    } else {
      status = "invalid";
      message = getFriendlyErrorMessage(answer.data?.reason);
    }
  }

  // Money values (all from the server preview; 0 when no valid coupon)
  const discountAmount = preview ? Number(preview.discount || 0) : 0;
  const shippingDiscount = preview ? Number(preview.shipping_discount || 0) : 0;

  const applyCoupon = useCallback((code) => setAppliedCouponCode(code), []);
  const removeCoupon = useCallback(() => clearAppliedCouponCode(), []);

  /* -------- Place the order through the secure database function --------
     Only call this when `isValid` is true. It creates the order and uses up
     the coupon in one step. Returns an object shaped like the original
     order result so the checkout code can keep working. */
  const placeOrder = useCallback(
    async ({ cartItems, formData }) => {
      try {
        const result = await placeOrderWithChristmasCoupon({
          couponCode,
          cartItems,
          deliveryMethod,
          formData,
        });

        clearAppliedCouponCode(); // the coupon is used up

        return {
          id: result.order_id,
          order_number: result.order_number,
          total_amount: result.total_amount,
          shippingCost: result.shipping_cost,
        };
      } catch (error) {
        // Show the real reason (expired, already used...) instead of a generic one.
        console.error("CHRISTMAS: coupon order failed", error);
        throw new Error(
          getFriendlyErrorMessage(
            error,
            "We couldn't place your order right now. Please try again.",
          ),
          { cause: error },
        );
      }
    },
    [couponCode, deliveryMethod],
  );

  // A line of HTML added to the order e-mail so the discount is visible there.
  const emailDiscountHtml =
    status === "valid"
      ? `<div style="padding:12px 0; color:#b3262d; font-weight:700;">Christmas gift (${couponCode}): -${
          discountAmount + shippingDiscount
        } LE</div>`
      : "";

  return {
    isActive,
    couponCode,
    status,
    message,
    preview,
    isValid: status === "valid",

    discountAmount, // money off the products
    shippingDiscount, // money off the shipping
    freeShippingApplied: status === "valid" && shippingDiscount > 0,

    applyCoupon,
    removeCoupon,
    placeOrder,
    emailDiscountHtml,
  };
};

export default useChristmasCheckout;
