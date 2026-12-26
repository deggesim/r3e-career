import { describe, expect, it } from "vitest";
import { gameDataText } from "./fixtures";
import { readCatalog } from "./gameData";
import { CLIO_CUP } from "./series";

describe("readCatalog", () => {
  it("lists the seats of the series only", () => {
    const catalog = readCatalog(gameDataText(), CLIO_CUP);
    expect(catalog?.seats).toEqual([
      {
        liveryId: 1,
        number: "#7",
        teamName: "North Team",
        driverName: "Ada Berg",
      },
      {
        liveryId: 2,
        number: "#8",
        teamName: "North Team",
        driverName: "Costa",
      },
    ]);
  });

  it("lists the tracks by name with their capacity", () => {
    const catalog = readCatalog(gameDataText(), CLIO_CUP);
    expect(catalog?.tracks.map((track) => track.name)).toEqual([
      "Alpha Park",
      "Zeta Ring",
    ]);
    expect(catalog?.tracks[0]?.layouts).toEqual([
      { id: 11, name: "Short", maxCars: 16 },
    ]);
  });

  it("leaves out layouts that are too small or not for this car", () => {
    const data = JSON.parse(gameDataText()) as {
      tracks: Record<string, { layouts: object[] }>;
    };
    const layout = (Id: number, Name: string, MaxNumberOfVehicles = 30) => ({
      Id,
      Name,
      MaxNumberOfVehicles,
    });
    data.tracks["10"]!.layouts = [
      layout(11, "Oval"),
      layout(12, "Moto Circuit"),
      layout(13, "Drift Area", 1),
    ];
    data.tracks["20"]!.layouts = [
      layout(21, "GP Course Oval T1"),
      layout(22, "Speedway (Not Supported)"),
    ];
    expect(readCatalog(JSON.stringify(data), CLIO_CUP)?.tracks).toEqual([
      {
        id: 20,
        name: "Zeta Ring",
        layouts: [{ id: 21, name: "GP Course Oval T1", maxCars: 30 }],
      },
    ]);
  });

  it("accepts a file that starts with a byte order mark", () => {
    expect(readCatalog(`\uFEFF${gameDataText()}`, CLIO_CUP)).not.toBeNull();
  });

  it("has no seats when the game does not include the series", () => {
    expect(readCatalog(gameDataText(1), CLIO_CUP)?.seats).toEqual([]);
  });

  it.each(["", "not json", "[]", "{}", '{"liveries":{},"tracks":{"1":{}}}'])(
    "refuses %j",
    (text) => {
      expect(readCatalog(text, CLIO_CUP)).toBeNull();
    },
  );
});
