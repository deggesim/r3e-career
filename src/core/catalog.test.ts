import { describe, expect, it } from "vitest";
import { readCareerCatalog, readInstalledCars, seatsOf } from "./catalog";
import { careerCatalog, careerGameText } from "./fixtures";
import { SERIES } from "./series";

type Data = {
  liveries: Record<
    string,
    {
      Class: number;
      TeamName: string;
      drivers: { Forename: string; Surname: string }[];
    }
  >;
  tracks: Record<
    string,
    { Name: string; layouts: { Name: string; MaxNumberOfVehicles: number }[] }
  >;
};

/** The catalog of the fixture's data after `change`. */
const readChanged = (change: (data: Data) => void) => {
  const data = JSON.parse(careerGameText()) as Data;
  change(data);
  return readCareerCatalog(JSON.stringify(data), SERIES)!;
};

describe("readCareerCatalog", () => {
  it("reads the same catalog that the tests use", () => {
    expect(readCareerCatalog(careerGameText(), SERIES)).toEqual(careerCatalog);
  });

  it("hides a series with fewer than 16 cars", () => {
    const keep = (count: number) =>
      readChanged(({ liveries }) => {
        for (let id = 1000 + count + 1; id <= 1024; id++) delete liveries[id];
      });
    const ids = careerCatalog.series.map(({ id }) => id);
    expect(keep(15).series.map(({ id }) => id)).toEqual(
      ids.filter((id) => id !== "clio-cup"),
    );
    expect(seatsOf(keep(15), "clio-cup")).toEqual([]);
    expect(seatsOf(keep(16), "clio-cup")).toHaveLength(16);
  });

  it("leaves out layouts for fewer than 24 cars, ovals and motorcycles", () => {
    const catalog = readChanged(({ tracks }) => {
      const [long, short] = tracks["100"]!.layouts;
      long!.MaxNumberOfVehicles = 23;
      short!.MaxNumberOfVehicles = 24;
      tracks["101"]!.layouts[0]!.Name = "Oval";
      tracks["101"]!.layouts[1]!.Name = "Moto GP";
      tracks["102"]!.layouts[0]!.Name = "Speedway";
    });
    const layouts = (trackId: number) =>
      catalog.tracks
        .find(({ id }) => id === trackId)
        ?.layouts.map(({ id }) => id);
    expect(layouts(100)).toEqual([201]);
    expect(layouts(101)).toBeUndefined();
    expect(layouts(102)).toEqual([205]);
  });

  it("makes each driver of a single-team series a team of their own", () => {
    const catalog = readChanged(({ liveries }) => {
      for (const livery of Object.values(liveries))
        if (livery.Class === 14240) livery.TeamName = "Works";
      liveries[1001]!.drivers = [];
    });
    const seats = seatsOf(catalog, "clio-cup");
    expect(seats).toHaveLength(24);
    for (const seat of seats)
      expect(seat.teamName).toBe(seat.driverName || "#1001");
    expect(seatsOf(catalog, "bmw-m2-cup")[0]!.teamName).toBe("Team 1");
  });

  it("writes the name of a driver who has only a surname, or none", () => {
    const catalog = readChanged(({ liveries }) => {
      liveries[1001]!.drivers = [{ Forename: "", Surname: "Costa" }];
      liveries[1002]!.drivers = [];
    });
    expect(
      seatsOf(catalog, "clio-cup")
        .slice(0, 2)
        .map(({ driverName }) => driverName),
    ).toEqual(["Costa", ""]);
  });

  it("lists the tracks by name", () => {
    const catalog = readChanged(({ tracks }) => {
      tracks["100"]!.Name = "Zeta Ring";
    });
    expect(catalog.tracks.at(-1)?.name).toBe("Zeta Ring");
  });

  it("accepts a file that starts with a byte order mark", () => {
    const text = `\uFEFF${careerGameText()}`;
    expect(readCareerCatalog(text, SERIES)).toEqual(careerCatalog);
  });

  it.each(["", "not json", "[]", "{}", '{"liveries":{},"tracks":{"1":{}}}'])(
    "refuses %j",
    (text) => {
      expect(readCareerCatalog(text, SERIES)).toBeNull();
    },
  );
});

describe("readInstalledCars", () => {
  it("knows the car of every livery, also in a series too small for the career", () => {
    const seats = careerCatalog.series.flatMap(({ seats }) => seats);
    expect(readInstalledCars(careerGameText())).toEqual(
      new Map(
        seats.map(({ liveryId, carId, carName, number }) => [
          liveryId,
          { carId, carName, number },
        ]),
      ),
    );
    const small = JSON.stringify({
      liveries: { "7": { Id: 7, Name: "#7", Car: 70, Class: 1 } },
      tracks: {},
    });
    expect(readInstalledCars(small)).toEqual(
      new Map([[7, { carId: 70, carName: "", number: "#7" }]]),
    );
  });

  it("is empty for a text that is not the data file", () => {
    expect(readInstalledCars("{")).toEqual(new Map());
  });
});
