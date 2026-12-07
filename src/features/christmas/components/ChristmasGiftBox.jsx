/* =========================================================
   ChristmasGiftBox
   One clickable closed gift box, drawn as an SVG.

   There are three different looks (variant "red", "white", "gold").
   The look is ONLY decoration. All three boxes are identical for the
   reward logic: the reward is chosen by the server, never by the box.

   Props:
     variant  - "red" | "white" | "gold"
     label    - accessible name for screen readers
     state    - "idle" | "shaking" (waiting for server) | "open" | "dimmed"
     disabled - true while a gift is being opened
     onSelect - called when the customer clicks / presses Enter or Space
========================================================= */

// Colours of each design: body, ribbon, lid. (Red, white and gold only.)
const LOOKS = {
  red: { body: "#b3262d", lid: "#c93a41", ribbon: "#e6c36a", bow: "#e6c36a" },
  white: { body: "#f7f3ee", lid: "#ffffff", ribbon: "#b3262d", bow: "#b3262d" },
  gold: { body: "#d4af37", lid: "#e6c36a", ribbon: "#b3262d", bow: "#b3262d" },
};

const ChristmasGiftBox = ({ variant, label, state, disabled, onSelect }) => {
  const look = LOOKS[variant];

  return (
    <button
      type="button"
      className={`christmas-gift-box christmas-gift-box--${state}`}
      onClick={onSelect}
      disabled={disabled}
      aria-label={label}
    >
      {/* Soft light that appears behind the box when it opens */}
      <span className="christmas-gift-box__glow" aria-hidden="true" />

      <svg viewBox="0 0 120 130" className="christmas-gift-box__svg" aria-hidden="true" focusable="false">
        {/* BODY */}
        <rect x="16" y="58" width="88" height="64" rx="4" fill={look.body} />
        <rect x="54" y="58" width="12" height="64" fill={look.ribbon} />
        {variant === "white" && (
          // small dots so the white box looks different from the others
          <g fill="#b3262d" opacity="0.35">
            <circle cx="30" cy="80" r="3" />
            <circle cx="84" cy="96" r="3" />
            <circle cx="34" cy="108" r="3" />
            <circle cx="90" cy="76" r="3" />
          </g>
        )}
        {variant === "gold" && (
          // horizontal stripe so the gold box looks different
          <rect x="16" y="90" width="88" height="8" fill={look.ribbon} opacity="0.85" />
        )}

        {/* LID + BOW (this group lifts up when the box opens) */}
        <g className="christmas-gift-box__lid">
          <rect x="10" y="40" width="100" height="22" rx="4" fill={look.lid} />
          <rect x="54" y="40" width="12" height="22" fill={look.ribbon} />
          <path d="M60 40C44 40 34 22 44 16c10-5 16 10 16 24z" fill={look.bow} />
          <path d="M60 40c16 0 26-18 16-24-10-5-16 10-16 24z" fill={look.bow} />
          <circle cx="60" cy="40" r="5" fill={look.bow} stroke="rgba(0,0,0,0.15)" strokeWidth="1" />
        </g>
      </svg>
    </button>
  );
};

export default ChristmasGiftBox;
