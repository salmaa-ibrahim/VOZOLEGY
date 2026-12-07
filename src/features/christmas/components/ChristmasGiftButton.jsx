/* =========================================================
   ChristmasGiftButton
   The floating gift icon (bottom-left corner). Clicking it opens the
   gift modal. It sits on the LEFT so it never overlaps the existing
   WhatsApp button on the right.
   Style/position/animation: christmas.css (.christmas-gift-button)
========================================================= */

const ChristmasGiftButton = ({ onClick }) => (
  <button
    type="button"
    className="christmas-gift-button"
    onClick={onClick}
    aria-label="Open your Christmas gift"
    aria-haspopup="dialog"
  >
    <svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true" focusable="false">
      {/* box */}
      <rect x="7" y="21" width="34" height="21" rx="2" fill="#fff" />
      {/* lid */}
      <rect x="5" y="15" width="38" height="8" rx="2" fill="#fff" />
      {/* gold ribbon */}
      <rect x="21" y="15" width="6" height="27" fill="#d4af37" />
      {/* bow */}
      <path d="M24 15C17 15 13 8 17 6c4-2 7 4 7 9z" fill="#d4af37" />
      <path d="M24 15c7 0 11-7 7-9-4-2-7 4-7 9z" fill="#d4af37" />
    </svg>
  </button>
);

export default ChristmasGiftButton;
