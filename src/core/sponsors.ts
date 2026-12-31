import type { Championship } from "./careerYear";
import { SPONSOR_GOALS, type SponsorGoal } from "./ladder";
import { createRng, shuffle } from "./random";

/** Invented, never real. The ids are written in the saves: never change one. */
export const BRANDS = [
  { id: "kelthram", name: "Kelthram", trade: "lubricants" },
  { id: "tavorsk", name: "Tavorsk", trade: "lubricants" },
  { id: "grivaldane", name: "Grivaldane", trade: "lubricants" },
  { id: "dromvaska", name: "Dromvaska", trade: "insurance" },
  { id: "haldrique", name: "Haldrique", trade: "insurance" },
  { id: "caldrith", name: "Caldrith", trade: "insurance" },
  { id: "ostrellon", name: "Ostrellon", trade: "watches" },
  { id: "quillara", name: "Quillara", trade: "watches" },
  { id: "corvanthe", name: "Corvanthe", trade: "watches" },
  { id: "vostrune", name: "Vostrune", trade: "drinks" },
  { id: "zephrane", name: "Zephrane", trade: "drinks" },
  { id: "jastrovel", name: "Jastrovel", trade: "drinks" },
  { id: "skarnholt", name: "Skarnholt", trade: "tools" },
  { id: "brunskeld", name: "Brunskeld", trade: "tools" },
  { id: "ulvarest", name: "Ulvarest", trade: "tools" },
  { id: "fenwarra", name: "Fenwarra", trade: "logistics" },
  { id: "yarrowgant", name: "Yarrowgant", trade: "logistics" },
  { id: "halvessar", name: "Halvessar", trade: "logistics" },
  { id: "ithrenna", name: "Ithrenna", trade: "telecoms" },
  { id: "tessarune", name: "Tessarune", trade: "telecoms" },
  { id: "morvenix", name: "Morvenix", trade: "telecoms" },
  { id: "druvello", name: "Druvello", trade: "software" },
  { id: "wexmorrow", name: "Wexmorrow", trade: "software" },
  { id: "nordavelle", name: "Nordavelle", trade: "software" },
] as const;

export type Brand = (typeof BRANDS)[number];
export type BrandId = Brand["id"];

/** The four that come forward in a winter. The same one can come back the year after. */
export const sponsorsOf = (
  seed: string,
  year: number,
): Record<SponsorGoal, Brand> => {
  const drawn = shuffle(BRANDS, createRng(`${seed}:sponsors:${year}`));
  return Object.fromEntries(
    SPONSOR_GOALS.map((goal, index) => [goal, drawn[index]!]),
  ) as Record<SponsorGoal, Brand>;
};

/** When each goal had one sponsor, and the save did not say which. */
const FIRST_BRANDS: Record<SponsorGoal, BrandId> = {
  reliability: "kelthram",
  clean: "dromvaska",
  results: "ostrellon",
  podium: "vostrune",
};

/** Undefined without a sponsor. */
export const brandOf = ({
  sponsor,
  sponsorId,
}: Pick<Championship, "sponsor" | "sponsorId">): Brand | undefined =>
  sponsor &&
  (BRANDS.find(({ id }) => id === sponsorId) ??
    BRANDS.find(({ id }) => id === FIRST_BRANDS[sponsor]));
