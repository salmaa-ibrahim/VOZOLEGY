/* =========================================================
   ChristmasGiftModal
   The "CHRISTMAS SPECIAL GIFT" pop-up with three gift boxes.

   HOW THE PIECES TALK TO EACH OTHER
     ChristmasExperience  -> decides if the modal is open
       ChristmasGiftModal -> the window (this file)
         useChristmasReward   -> screen steps + server requests
         ChristmasGiftBox x3  -> the clickable boxes
         ChristmasReward      -> the result screen

   The reward is chosen by the SERVER after a box is clicked.
   Which box was clicked has no effect on the reward.

   ACCESSIBILITY
   - role="dialog" + aria-modal, labelled by the title
   - Escape closes it, Tab stays inside, focus returns to the gift button
   - the background page does not scroll while it is open
========================================================= */

import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";

import useChristmasReward from "../hooks/useChristmasReward";
import { setAppliedCouponCode } from "../services/christmasRewardService";
import ChristmasGiftBox from "./ChristmasGiftBox";
import ChristmasReward from "./ChristmasReward";

// The three boxes. Only the look differs.
const GIFT_BOXES = [
  { variant: "red", label: "Gift box 1" },
  { variant: "white", label: "Gift box 2" },
  { variant: "gold", label: "Gift box 3" },
];

// Elements the Tab key may move between (used to keep focus inside the modal).
const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/* The modal content is a separate component that is only created while the
   modal is open, so every opening starts fresh (and loads the customer's gift). */
const ModalContent = ({ onClose }) => {
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);

  const { phase, reward, alreadyClaimed, selectedGift, errorMessage, openGift, retryLoading } =
    useChristmasReward();

  /* Focus handling + page scroll lock + keyboard (Escape / Tab) */
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll(FOCUSABLE);
        if (items.length === 0) return;

        const first = items[0];
        const last = items[items.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    // Cleanup: restore everything exactly as it was.
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [onClose]);

  /* "Shop Now": remember the coupon for the cart/checkout, then go shopping. */
  const handleShopNow = () => {
    if (reward && !reward.redeemed_at && new Date(reward.expires_at) > new Date()) {
      setAppliedCouponCode(reward.coupon_code);
    }
    onClose();
    navigate("/");
  };

  const showBoxes = ["ready", "opening", "unwrapping", "login"].includes(phase);
  const boxesBusy = phase === "opening" || phase === "unwrapping";

  // Visual state of one box.
  const getBoxState = (index) => {
    if (selectedGift === null) return "idle";
    if (index !== selectedGift) return "dimmed";
    return phase === "opening" ? "shaking" : "open";
  };

  return (
    <div className="christmas-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        className="christmas-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="christmas-modal-title"
        ref={dialogRef}
      >
        <button
          type="button"
          className="christmas-modal__close"
          onClick={onClose}
          aria-label="Close Christmas gift window"
          ref={closeButtonRef}
        >
          ×
        </button>

        <p className="christmas-modal__eyebrow">VOZOL EGY</p>
        <h2 id="christmas-modal-title" className="christmas-modal__title">
          CHRISTMAS SPECIAL GIFT
        </h2>
        <p className="christmas-modal__subtitle">Choose Your Christmas Gift!</p>

        {phase === "checking" && (
          <p className="christmas-modal__status" role="status">
            Checking your gift…
          </p>
        )}

        {phase === "login" && (
          <div className="christmas-modal__login">
            <p>
              Please log in (or create a free account) to open your gift. Each customer can open one gift.
            </p>
            <div className="christmas-modal__login-actions" onClick={onClose}>
              <Link to="/login" className="christmas-button">
                Log in
              </Link>
              <Link to="/register" className="christmas-button christmas-button--ghost">
                Create account
              </Link>
            </div>
          </div>
        )}

        {showBoxes && (
          <div className="christmas-gifts-row">
            {GIFT_BOXES.map((box, index) => (
              <ChristmasGiftBox
                key={box.variant}
                variant={box.variant}
                label={`${box.label}: open to reveal your reward`}
                state={getBoxState(index)}
                disabled={phase === "login" || boxesBusy}
                onSelect={() => openGift(index)}
              />
            ))}
          </div>
        )}

        {phase === "opening" && (
          <p className="christmas-modal__status" role="status">
            Opening your gift…
          </p>
        )}

        {phase === "ready" && errorMessage && (
          <p className="christmas-modal__error" role="alert">
            {errorMessage}
          </p>
        )}

        {phase === "error" && (
          <div className="christmas-modal__login">
            <p className="christmas-modal__error" role="alert">
              {errorMessage}
            </p>
            <button type="button" className="christmas-button" onClick={retryLoading}>
              Try again
            </button>
          </div>
        )}

        {phase === "revealed" && reward && (
          <ChristmasReward reward={reward} alreadyClaimed={alreadyClaimed} onShopNow={handleShopNow} />
        )}
      </div>
    </div>
  );
};

const ChristmasGiftModal = ({ isOpen, onClose }) => (isOpen ? <ModalContent onClose={onClose} /> : null);

export default ChristmasGiftModal;
