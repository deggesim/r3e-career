import type { Series } from "./gameData";

export const CLIO_CUP: Series = {
  id: "clio-cup",
  classId: 14240,
  carId: 14164,
  name: "Renault Clio Cup",
  excludedLayouts: /moto|speedway|^oval$/i,
  practiceMinutes: 10,
  qualifyingMinutes: 10,
};
