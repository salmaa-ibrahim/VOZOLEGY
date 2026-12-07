import { useEffect, useMemo, useState } from "react";

import { christmasConfig } from "../config/christmas.config";

const { SNOW } = christmasConfig;

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const handleChange = (event) => setMatches(event.matches);

    mediaQuery.addEventListener("change", handleChange);

    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [query]);

  return matches;
};

const pseudoRandom = (index, salt) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

const between = (min, max, amount) => min + (max - min) * amount;

const SnowflakeShape = () => (
  <svg
    className="christmas-snow__shape"
    viewBox="0 0 100 100"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          {/* الذراع الرئيسي */}
          <path d="M50 50 L50 6" />
          {/* الفرعين على شكل V */}
          <path d="M50 27 L38 16 M50 27 L62 16" />
        </g>
      ))}
    </g>
  </svg>
);

const ChristmasSnow = () => {
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
  );
  const isMobile = useMediaQuery(`(max-width: ${SNOW.MOBILE_MAX_WIDTH_PX}px)`);

  const flakeCount = isMobile
    ? SNOW.FLAKE_COUNT_MOBILE
    : SNOW.FLAKE_COUNT_DESKTOP;

  const flakes = useMemo(
    () =>
      Array.from({ length: flakeCount }, (_, index) => ({
        id: index,
        style: {
          "--snow-left": `${(index / flakeCount) * 100 + pseudoRandom(index, 1) * 3}%`,
          "--snow-size": `${between(SNOW.MIN_SIZE_PX, SNOW.MAX_SIZE_PX, pseudoRandom(index, 2))}px`,
          "--snow-duration": `${between(SNOW.MIN_DURATION_SECONDS, SNOW.MAX_DURATION_SECONDS, pseudoRandom(index, 3))}s`,
          "--snow-delay": `-${between(0, SNOW.MAX_DURATION_SECONDS, pseudoRandom(index, 4))}s`,
          "--snow-drift": `${between(-SNOW.MAX_DRIFT_PX, SNOW.MAX_DRIFT_PX, pseudoRandom(index, 5))}px`,
          "--snow-opacity": between(
            0.35,
            SNOW.MAX_OPACITY,
            pseudoRandom(index, 6),
          ),
        },
      })),
    [flakeCount],
  );

  if (prefersReducedMotion) return null;

  return (
    <div className="christmas-snow" aria-hidden="true">
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="christmas-snow__flake"
          style={flake.style}
        >
          <SnowflakeShape />
        </span>
      ))}
    </div>
  );
};

export default ChristmasSnow;
