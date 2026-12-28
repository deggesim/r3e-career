import { expect, it } from "vitest";
import { careerCatalog } from "./fixtures";
import { ownedFrom } from "./ownedContent";

const [first, second] = careerCatalog.series[0]!.seats;
const track = careerCatalog.tracks[0]!;

it("reads both address forms, once each, and leaves out what the career does not have", () => {
  const owned = ownedFrom(
    {
      cars: {
        declared: 4,
        pictures: [
          `local://images/1/carlivery_image_${first!.liveryId}.webp?width=512`,
          `/cdn/apex-production/Livery:${second!.liveryId}:small.webp?v=ab`,
          "local://images/2/carlivery_image_999999.webp",
          "/assets/logo.svg",
        ],
      },
      tracks: {
        declared: 1,
        pictures: [
          `local://images/${track.id}/track_fullsizesignatureimage_${track.id}.webp?width=960`,
        ],
      },
    },
    careerCatalog,
  );
  expect(owned.ownedCarIds).toEqual([
    ...new Set([first!.carId, second!.carId]),
  ]);
  expect(owned.ownedTrackIds).toEqual([track.id]);
  // What was read counts also the cars the career does not use
  expect(owned.cars).toEqual({ read: 3, declared: 4 });
  expect(owned.tracks).toEqual({ read: 1, declared: 1 });
});

it("reads the track address of a browser", () => {
  const owned = ownedFrom(
    {
      cars: { declared: 0, pictures: [] },
      tracks: {
        declared: 1,
        pictures: [
          `/cdn/apex-production/Track:${track.id}:image_1_listing_1080p.webp`,
        ],
      },
    },
    careerCatalog,
  );
  expect(owned.ownedTrackIds).toEqual([track.id]);
});
