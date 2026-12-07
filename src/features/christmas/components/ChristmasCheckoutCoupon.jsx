/* =========================================================
   ChristmasCheckoutCoupon
   Small box on the CHECKOUT page where the customer applies the
   Christmas coupon (it is filled automatically after "Shop Now").

   It does not calculate anything. It shows the state returned by
   useChristmasCheckout (which asks the server).

   Props:
     christmas - the object returned by useChristmasCheckout, created in
                 CheckoutPage and passed down.
========================================================= */

import { useState } from "react";
import { Link } from "react-router-dom";

import { christmasConfig } from "../config/christmas.config";

const ChristmasCheckoutCoupon = ({ christmas }) => {
  const [typedCode, setTypedCode] = useState("");

  // Christmas is off: render nothing.
  if (!christmas.isActive) return null;

  const handleApply = (event) => {
    // The coupon box lives inside the checkout <form>, so stop the form from submitting.
    event.preventDefault();
    if (typedCode.trim()) {
      christmas.applyCoupon(typedCode);
      setTypedCode("");
    }
  };

  // A coupon is applied: show it with its status.
  if (christmas.couponCode) {
    const rewardName =
      christmasConfig.REWARD_TEXT[christmas.preview?.reward_type]?.short || "Christmas gift";

    return (
      <div className="christmas-coupon-box">
        <div className="christmas-coupon-box__row">
          <span className="christmas-coupon-box__title">🎁 Christmas gift</span>
          <button type="button" className="christmas-link-button" onClick={christmas.removeCoupon}>
            Remove
          </button>
        </div>

        <p className="christmas-coupon-box__code">
          {christmas.couponCode}
          {christmas.status === "valid" && <span> — {rewardName} applied</span>}
        </p>

        {christmas.status === "checking" && (
          <p className="christmas-coupon-box__hint" role="status">
            Checking your coupon…
          </p>
        )}
        {["invalid", "error", "login"].includes(christmas.status) && (
          <p className="christmas-coupon-box__error" role="alert">
            {christmas.message}{" "}
            {christmas.status === "login" && <Link to="/login">Log in</Link>}
          </p>
        )}
      </div>
    );
  }

  // No coupon applied yet: input field.
  return (
    <div className="christmas-coupon-box">
      <label className="christmas-coupon-box__title" htmlFor="christmas-coupon-input">
        🎁 Have a Christmas gift code?
      </label>
      <div className="christmas-coupon-box__row">
        <input
          id="christmas-coupon-input"
          className="christmas-coupon-box__input"
          type="text"
          value={typedCode}
          onChange={(event) => setTypedCode(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && handleApply(event)}
          placeholder="XMAS-XXXX-XXXX"
          autoComplete="off"
        />
        <button type="button" className="christmas-button christmas-button--small" onClick={handleApply}>
          Apply
        </button>
      </div>
    </div>
  );
};

export default ChristmasCheckoutCoupon;
