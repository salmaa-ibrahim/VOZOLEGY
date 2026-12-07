/* =========================================================
   ChristmasMusic
   Starts the background music (through useChristmasMusic) and shows
   the small floating ON / OFF button.

   This component stays mounted while the visitor browses, so the
   music is not restarted by page navigation.

   Props:
     showButton - false hides the button but keeps the music playing
                  (used while the age gate is open or on admin pages).
========================================================= */

import useChristmasMusic from "../hooks/useChristmasMusic";

const ChristmasMusic = ({ showButton = true }) => {
  const { isMusicOn, isWaitingForTap, toggleMusic } = useChristmasMusic();

  if (!showButton) return null;

  // Pulses softly when the browser blocked autoplay and music starts on first tap.
  const needsTap = isMusicOn && isWaitingForTap;

  return (
    <button
      type="button"
      className={`christmas-music-button ${needsTap ? "christmas-music-button--waiting" : ""}`}
      onClick={toggleMusic}
      aria-pressed={isMusicOn}
      aria-label={isMusicOn ? "Turn Christmas music off" : "Turn Christmas music on"}
      title={needsTap ? "Tap anywhere to start the music" : "Christmas music"}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        {isMusicOn ? (
          <path
            d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M16 9l5 6M21 9l-5 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}
      </svg>
    </button>
  );
};

export default ChristmasMusic;
