import type { Brand, BrandId } from "../../core/sponsors";
import styles from "./SponsorName.module.css";

/** Two flat colours and the paths of a 32 × 32 square: filled, drawn with a line, or both. */
type Logo = { ground: string; ink: string; fill?: string; line?: string };

/**
 * One idea for each trade, three shapes. No ground in flag yellow, which is for the player, nor in
 * chalk, which is for the car numbers.
 */
const LOGOS: Record<BrandId, Logo> = {
  // Lubricants: drops
  kelthram: {
    ground: "#1d4e89",
    ink: "#e8f1fa",
    fill: "M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z",
  },
  tavorsk: {
    ground: "#b3261e",
    ink: "#ffe3dc",
    fill: "M11 5c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12zM23 14c3 4.5 4.5 6.5 4.5 9a4.5 4.5 0 0 1-9 0c0-2.5 1.5-4.5 4.5-9z",
  },
  grivaldane: {
    ground: "#3b3b3b",
    ink: "#ff8c42",
    fill: "M16 9c3 4 4.5 6.5 4.5 9a4.5 4.5 0 0 1-9 0c0-2.5 1.5-5 4.5-9z",
    line: "M5 16a11 11 0 1 0 22 0a11 11 0 1 0-22 0z",
  },
  // Insurance: shields
  dromvaska: {
    ground: "#4a2c6f",
    ink: "#e6d8f7",
    fill: "M16 4l10 3v9c0 6-4 9-10 12c-6-3-10-6-10-12V7z",
  },
  haldrique: {
    ground: "#0b7a6b",
    ink: "#d5fff5",
    line: "M16 5l10 3v8c0 6-4 9-10 12c-6-3-10-6-10-12V8zM11 18l5-5 5 5",
  },
  caldrith: {
    ground: "#8a1c4a",
    ink: "#ffd9e8",
    fill: "M16 5v11H6V8zM16 16h10c0 6-4 9-10 12z",
    line: "M16 5l10 3v8c0 6-4 9-10 12c-6-3-10-6-10-12V8z",
  },
  // Watches: dials
  ostrellon: {
    ground: "#12263f",
    ink: "#d9b26f",
    line: "M5 16a11 11 0 1 0 22 0a11 11 0 1 0-22 0zM16 9v7l5 3",
  },
  quillara: {
    ground: "#5b1f1f",
    ink: "#f3d9b1",
    fill: "M16 11l5 5-5 5-5-5z",
    line: "M16 3v5M16 24v5M3 16h5M24 16h5",
  },
  corvanthe: {
    ground: "#2a2a4a",
    ink: "#cfd3ff",
    fill: "M21 6a11 11 0 1 0 0 20a11 11 0 0 1 0-20z",
  },
  // Energy drinks: bolts
  vostrune: {
    ground: "#d6336c",
    ink: "#fff0f5",
    fill: "M19 3L7 18h7l-2 11 13-16h-8z",
  },
  zephrane: {
    ground: "#00798c",
    ink: "#e3fbff",
    line: "M5 13l7-6 8 7 7-6M5 24l7-6 8 7 7-6",
  },
  jastrovel: {
    ground: "#e8590c",
    ink: "#fff4e6",
    fill: "M16 3l3.5 9.5L29 16l-9.5 3.5L16 29l-3.5-9.5L3 16l9.5-3.5z",
  },
  // Tools: a nut, a spanner, a saw
  skarnholt: {
    ground: "#495057",
    ink: "#f1f3f5",
    fill: "M12 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0z",
    line: "M16 5l9.5 5.5v11L16 27l-9.5-5.5v-11z",
  },
  brunskeld: {
    ground: "#a33b00",
    ink: "#ffe8d9",
    fill: "M8 4v10a8 8 0 0 0 5 7.4V28h6v-6.6A8 8 0 0 0 24 14V4h-5v10h-6V4z",
  },
  ulvarest: {
    ground: "#2b2d42",
    ink: "#edf2f4",
    fill: "M4 24V9l6 8V9l6 8V9l6 8V9l6 8v7z",
  },
  // Logistics: arrows and a crate
  fenwarra: {
    ground: "#0a58ca",
    ink: "#eaf2ff",
    fill: "M5 7l10 9-10 9zM17 7l10 9-10 9z",
  },
  yarrowgant: {
    ground: "#7a4f1d",
    ink: "#ffedd0",
    line: "M16 5l10 5.5v11L16 27 6 21.5v-11zM6 10.5l10 5.5 10-5.5M16 16v11",
  },
  halvessar: {
    ground: "#4d7c0f",
    ink: "#f1fcd8",
    fill: "M16 4l11 11h-7v13h-8V15H5z",
  },
  // Telecoms: waves
  ithrenna: {
    ground: "#5f3dc4",
    ink: "#f3f0ff",
    fill: "M13 24a3 3 0 1 0 6 0a3 3 0 1 0-6 0z",
    line: "M5 13a15 15 0 0 1 22 0M10 18.5a8.5 8.5 0 0 1 12 0",
  },
  tessarune: {
    ground: "#9c36b5",
    ink: "#fbeaff",
    fill: "M5 20h4v7H5zM11 15h4v12h-4zM17 10h4v17h-4zM23 5h4v22h-4z",
  },
  morvenix: {
    ground: "#364fc7",
    ink: "#dbe4ff",
    line: "M4 16q4-16 8 0t8 0t8 0",
  },
  // Software: brackets, blocks, a path
  druvello: {
    ground: "#212529",
    ink: "#69db7c",
    line: "M12 7l-8 9 8 9M20 7l8 9-8 9",
  },
  wexmorrow: {
    ground: "#1971c2",
    ink: "#fff3bf",
    fill: "M5 5h10v10H5zM17 5h10v10H17zM5 17h10v10H5z",
    line: "M18.5 18.5h7v7h-7z",
  },
  nordavelle: {
    ground: "#5c3d2e",
    ink: "#ffd8a8",
    line: "M8 26V7l16 18V6",
  },
};

/** Always next to the name, so screen readers skip it. */
export const SponsorLogo = ({
  id,
  isLarge,
}: {
  id: BrandId;
  /** At the head of a letter. */
  isLarge?: boolean;
}) => {
  const { ground, ink, fill, line } = LOGOS[id];
  return (
    <svg
      viewBox="0 0 32 32"
      className={`${styles.logo} ${isLarge ? styles.large : ""}`}
      aria-hidden="true"
    >
      <rect width="32" height="32" fill={ground} />
      {fill && <path d={fill} fill={ink} />}
      {line && <path d={line} fill="none" stroke={ink} strokeWidth="2.5" />}
    </svg>
  );
};

export const SponsorName = ({ brand }: { brand: Brand }) => (
  <span className={styles.sponsor}>
    <SponsorLogo id={brand.id} />
    {brand.name}
  </span>
);
