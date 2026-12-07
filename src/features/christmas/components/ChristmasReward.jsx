/* =========================================================
   ChristmasReward
   The "Congratulations" screen inside the gift modal.

   Everything shown here (reward type, coupon code, expiry date) was
   returned by the SERVER. This component only displays it.

   Props:
     reward         - { reward_type, coupon_code, expires_at, redeemed_at }
     alreadyClaimed - true when the customer had opened a gift before
     onShopNow      - called when "Shop Now" is pressed
========================================================= */

import { useEffect, useRef, useState } from "react";

import { christmasConfig } from "../config/christmas.config";

// Copies text to the clipboard (with an old-browser fallback).
const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers/pages where the clipboard API is not allowed.
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();

    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      document.body.removeChild(helper);
    }
  }
};

const ChristmasReward = ({ reward, alreadyClaimed, onShopNow }) => {
  const [copyState, setCopyState] = useState("idle"); // idle | copied | failed
  const resetTimerRef = useRef(null);

  // "Now" is read once, when the screen opens (used to tell if the coupon expired).
  const [openedAt] = useState(() => Date.now());

  // Cleanup: no timer is left running when the modal closes.
  useEffect(() => () => clearTimeout(resetTimerRef.current), []);

  const text = christmasConfig.REWARD_TEXT[reward.reward_type];
  const isUsed = Boolean(reward.redeemed_at);
  const isExpired = new Date(reward.expires_at).getTime() <= openedAt;
  const isUsable = !isUsed && !isExpired;

  const expiryDate = new Date(reward.expires_at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const handleCopy = async () => {
    const worked = await copyText(reward.coupon_code);
    setCopyState(worked ? "copied" : "failed");

    clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => setCopyState("idle"), 2000);
  };

  return (
    <div className="christmas-reward">
      <p className="christmas-reward__message">{text.message}</p>

      {alreadyClaimed && (
        <p className="christmas-reward__note">
          You have already opened your Christmas gift — here it is again.
        </p>
      )}

      <div className="christmas-reward__coupon">
        <span className="christmas-reward__coupon-label">Your reward</span>
        {/* <strong className="christmas-reward__code">{reward.coupon_code}</strong> */}
        <strong className="christmas-reward__code">
          {reward.reward_type === "PERCENT_5"
            ? "5% OFF"
            : reward.reward_type === "PERCENT_10"
              ? "10% OFF"
              : reward.reward_type === "FREE_SHIPPING"
                ? "FREE SHIPPING"
                : reward.coupon_code}
        </strong>
        <button
          type="button"
          className="christmas-button christmas-button--ghost"
          onClick={handleCopy}
        >
          {copyState === "copied" ? "Copied!" : "Copy Code"}
        </button>

        {/* Screen readers announce the result of copying */}
        <span
          className="christmas-visually-hidden"
          role="status"
          aria-live="polite"
        >
          {copyState === "copied" && "Coupon code copied"}
          {copyState === "failed" && "Could not copy the code"}
        </span>
        {copyState === "failed" && (
          <span className="christmas-reward__hint">
            Could not copy — please copy the code manually.
          </span>
        )}
      </div>

      {isUsed && (
        <p className="christmas-reward__expiry">
          This coupon has already been used.
        </p>
      )}
      {!isUsed && isExpired && (
        <p className="christmas-reward__expiry">
          This coupon expired on {expiryDate}.
        </p>
      )}
      {isUsable && (
        <p className="christmas-reward__expiry">Valid until {expiryDate}</p>
      )}

      <button type="button" className="christmas-button" onClick={onShopNow}>
        Shop Now
      </button>
    </div>
  );
};

export default ChristmasReward;
