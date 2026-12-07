/* =========================================================
   useChristmasReward
   Controls what the gift modal shows, step by step.

   PHASES (the modal shows a different screen for each):
     "checking"   - looking up whether this customer already has a gift
     "login"      - the visitor is not logged in (derived, see below)
     "ready"      - three closed gifts, waiting for a click
     "opening"    - request sent to the server, waiting for the reward
     "unwrapping" - reward received, the lid animation is playing
     "revealed"   - shows the reward and the coupon code
     "error"      - the request failed (no reward is ever invented)

   The reward ALWAYS comes from the server (christmasRewardService).
   Which gift box was clicked is only remembered for the animation.
========================================================= */

import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "../../../contexts/AuthContext";
import {
  claimChristmasGift,
  getFriendlyErrorMessage,
  getMyChristmasReward,
} from "../services/christmasRewardService";

// How long the "lid opens" animation plays before the reward appears (ms).
const UNWRAP_ANIMATION_MS = 1100;

const useChristmasReward = () => {
  const { user, loading: authLoading } = useAuth();

  const [internalPhase, setInternalPhase] = useState("checking");
  const [reward, setReward] = useState(null);
  const [alreadyClaimed, setAlreadyClaimed] = useState(false);
  const [selectedGift, setSelectedGift] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Increase this number to run the "load my gift" check again (Try again button).
  const [loadAttempt, setLoadAttempt] = useState(0);

  const timerRef = useRef(null);
  const isMountedRef = useRef(true);

  // Guests cannot be identified safely, so they must log in first.
  const phase = !authLoading && !user ? "login" : internalPhase;

  // Remember whether the modal is still open, so we never update state after
  // it closed, and cancel the animation timer when it closes.
  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      clearTimeout(timerRef.current);
    };
  }, []);

  // When the modal opens: does this customer already have a gift?
  useEffect(() => {
    if (authLoading || !user) return undefined;

    let cancelled = false;

    getMyChristmasReward()
      .then((existingReward) => {
        if (cancelled) return;

        if (existingReward) {
          setReward(existingReward);
          setAlreadyClaimed(true);
          setInternalPhase("revealed");
        } else {
          setInternalPhase("ready");
        }
      })
      .catch((error) => {
        console.error("CHRISTMAS: could not load reward", error);
        if (cancelled) return;
        setErrorMessage("We couldn't load your gift. Please try again.");
        setInternalPhase("error");
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, loadAttempt]);

  // Called when the customer clicks one of the three gift boxes.
  const openGift = useCallback(async (giftIndex) => {
    setSelectedGift(giftIndex);
    setErrorMessage("");
    setInternalPhase("opening");

    try {
      // The SERVER chooses the reward. giftIndex is NOT sent.
      const result = await claimChristmasGift();

      if (!isMountedRef.current) return;

      setReward({
        reward_type: result.reward_type,
        coupon_code: result.coupon_code,
        expires_at: result.expires_at,
        redeemed_at: result.redeemed ? "used" : null,
      });
      setAlreadyClaimed(Boolean(result.already_claimed));
      setInternalPhase("unwrapping");

      // Let the lid animation play, then show the reward.
      timerRef.current = setTimeout(() => {
        if (isMountedRef.current) setInternalPhase("revealed");
      }, UNWRAP_ANIMATION_MS);
    } catch (error) {
      console.error("CHRISTMAS: claim failed", error);
      if (!isMountedRef.current) return;

      // No fake reward: just show the error and let them try again.
      setErrorMessage(
        getFriendlyErrorMessage(
          error,
          "We couldn't open your gift. Please check your connection and try again.",
        ),
      );
      setSelectedGift(null);
      setInternalPhase("ready");
    }
  }, []);

  // "Try again" after a failed load.
  const retryLoading = useCallback(() => {
    setErrorMessage("");
    setInternalPhase("checking");
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  return {
    retryLoading,
    phase,
    reward,
    alreadyClaimed,
    selectedGift,
    errorMessage,
    openGift,
  };
};

export default useChristmasReward;
