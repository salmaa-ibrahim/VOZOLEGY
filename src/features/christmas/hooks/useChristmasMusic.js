/* =========================================================
   useChristmasMusic
   Plays the background Christmas music and gives the floating
   button what it needs (on/off state + a toggle function).

   HOW THE AUDIO WORKS
   - We create ONE HTML Audio object (like a hidden <audio> tag)
     when the Christmas experience appears on screen.
   - It is created inside useEffect with an empty dependency list,
     so React re-renders and page navigation (React Router) NEVER
     restart or duplicate it. It only changes on a full page load.
   - When the experience disappears, the cleanup function stops the
     audio and removes every listener.

   HOW AUTOPLAY IS ATTEMPTED
   - On load we set currentTime = 0 (always start from 00:00) and call
     audio.play().

   WHY IT MAY BE BLOCKED
   - Browsers (Chrome, Safari, Firefox) refuse to play sound until the
     visitor has interacted with the page (click, tap, key press).
     In that case play() fails, and we wait for the FIRST interaction
     and start the music then. This is a browser rule: autoplay with
     sound can never be guaranteed.

   ON / OFF BUTTON
   - "Off" is remembered only in memory (a React state), so it lasts
     while the visitor navigates between pages. A full refresh starts
     again from 00:00 and tries to play, as requested.

   HOW TO REPLACE THE MUSIC FILE
   - Replace src/features/christmas/assets/christmas-music.mp3
     (same name). Volume is set in christmas.config.js.
========================================================= */

import { useCallback, useEffect, useRef, useState } from "react";

import musicFileUrl from "../assets/christmas-music.mp3";
import { christmasConfig } from "../config/christmas.config";

// Events the browser accepts as a "real" user interaction for audio.
const INTERACTION_EVENTS = ["click", "keydown", "touchend", "pointerup"];

const useChristmasMusic = () => {
  // The single audio object (never recreated by re-renders).
  const audioRef = useRef(null);

  // Mirrors isMusicOn so event listeners always read the latest value.
  const wantsMusicRef = useRef(true);

  // Removes the "wait for first interaction" listeners.
  const stopWaitingRef = useRef(() => {});

  // What the visitor chose (true until they press OFF).
  const [isMusicOn, setIsMusicOn] = useState(true);

  // True when the browser blocked autoplay and we are waiting for a tap.
  const [isWaitingForTap, setIsWaitingForTap] = useState(false);

  useEffect(() => {
    if (!christmasConfig.ENABLE_MUSIC) return undefined;

    const audio = new Audio(musicFileUrl);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = christmasConfig.MUSIC.VOLUME;
    audioRef.current = audio;

    // Set to true by the cleanup below, so late promise results are ignored.
    let isCancelled = false;

    // Starts playback; returns true when it worked.
    const startFromBeginning = async () => {
      audio.currentTime = 0;

      try {
        await audio.play();
        setIsWaitingForTap(false);
        return true;
      } catch {
        return false; // blocked by the browser's autoplay policy
      }
    };

    // Called once on the first click/tap/key press.
    const handleFirstInteraction = () => {
      stopWaiting();
      if (isCancelled) return;

      // Respect the visitor if they already pressed OFF.
      if (wantsMusicRef.current) {
        audio.play().catch(() => {});
        setIsWaitingForTap(false);
      }
    };

    const waitForFirstInteraction = () => {
      setIsWaitingForTap(true);
      INTERACTION_EVENTS.forEach((eventName) =>
        window.addEventListener(eventName, handleFirstInteraction),
      );
    };

    function stopWaiting() {
      INTERACTION_EVENTS.forEach((eventName) =>
        window.removeEventListener(eventName, handleFirstInteraction),
      );
    }

    stopWaitingRef.current = stopWaiting;

    // Try to autoplay right away; if blocked, wait for a tap.
    startFromBeginning().then((started) => {
      if (isCancelled) return; // Christmas was removed while we were waiting
      if (!started && wantsMusicRef.current) waitForFirstInteraction();
    });

    // CLEANUP: runs when Christmas is removed (or React StrictMode remounts in dev).
    return () => {
      isCancelled = true;
      stopWaiting();
      audio.pause();
      audio.removeAttribute("src");
      audio.load(); // releases the audio resource
      audioRef.current = null;
    };
  }, []);

  // Button handler: turns the music ON or OFF.
  const toggleMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (wantsMusicRef.current) {
      // Turn OFF
      wantsMusicRef.current = false;
      setIsMusicOn(false);
      setIsWaitingForTap(false);
      stopWaitingRef.current();
      audio.pause();
    } else {
      // Turn ON (this click is a user interaction, so the browser allows it)
      wantsMusicRef.current = true;
      setIsMusicOn(true);
      audio.play().catch(() => {});
    }
  }, []);

  return { isMusicOn, isWaitingForTap, toggleMusic };
};

export default useChristmasMusic;
