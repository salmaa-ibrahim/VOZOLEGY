/* =========================================================
   ChristmasExperience
   THE ONLY CHRISTMAS COMPONENT THE REST OF THE WEBSITE KNOWS ABOUT.

   It is rendered once in src/App.jsx. It decides what to show:
     snow, music (+ button), gift button, gift modal.

   Everything is controlled from config/christmas.config.js.
   When the experience is disabled (or outside the campaign dates) this
   component returns null: nothing is created, no listeners, no timers.

   It also loads the Christmas styles, so the rest of the website never
   needs to import any Christmas CSS.
========================================================= */

import { useState } from "react";
import { useLocation } from "react-router-dom";

import { useApp } from "../../../contexts/AppContext";
import { christmasConfig, isChristmasActive } from "../config/christmas.config";
import "../styles/christmas.css";

import ChristmasGiftButton from "./ChristmasGiftButton";
import ChristmasGiftModal from "./ChristmasGiftModal";
import ChristmasMusic from "./ChristmasMusic";
import ChristmasSnow from "./ChristmasSnow";

const ChristmasExperience = () => {
  // Decided once per page load.
  const [isActive] = useState(() => isChristmasActive());
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { isAgeVerified } = useApp();
  const { pathname } = useLocation();

  if (!isActive) return null;

  // Keep the admin dashboard clean: no snow or buttons there.
  const isAdminPage = pathname.startsWith("/admin");

  // Buttons wait until the age gate is passed, so they never float above it.
  const showControls = isAgeVerified && !isAdminPage;

  return (
    <>
      {christmasConfig.ENABLE_SNOW && !isAdminPage && <ChristmasSnow />}

      {/* The music component stays mounted on every page, so music is never restarted by navigation. */}
      {christmasConfig.ENABLE_MUSIC && <ChristmasMusic showButton={showControls} />}

      {christmasConfig.ENABLE_GIFT_BUTTON && showControls && (
        <ChristmasGiftButton onClick={() => setIsModalOpen(true)} />
      )}

      {christmasConfig.ENABLE_GIFT_MODAL && (
        <ChristmasGiftModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      )}
    </>
  );
};

export default ChristmasExperience;
