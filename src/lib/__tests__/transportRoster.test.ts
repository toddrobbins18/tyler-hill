import { describe, expect, it } from "vitest";
import { normCamperNameKey } from "@/lib/routeReferenceWarehouse";
import {
  applyGeocodeResultsToTransportBoard,
  backfillRouteStopCoordinates,
  buildMappoint2026AddressHints,
  collectTransportAddressesNeedingGeocode,
  fixBoardAddressesFromEnrollment,
  mergeAddressHintsPreferringBundledMappoint,
  prepareBoardForPersist,
  pruneCoreStopsToSeasonRoster,
  pruneEmptyPassengerStops,
  repinTransportBoardCoordinates,
} from "@/lib/transportRoster";
import { CAMP_LOCATION } from "@/lib/transportStopTimes";

describe("transportRoster address hints", () => {
  it("matches roster names from MapPoint comma and ampersand lists", () => {
    const hints = buildMappoint2026AddressHints();

    expect(hints.get(normCamperNameKey("Aayhan Kazmi"))?.address).toContain("26 S George St");
    expect(hints.get(normCamperNameKey("Adam Detore"))?.address).toContain("3 Verity Ln");
    expect(hints.get(normCamperNameKey("Abigail Yuabov"))?.address).toContain("8 Willow Rd");
    expect(hints.get(normCamperNameKey("Alessandro Gallina"))?.address).toContain("248 Oyster Bay Rd");
    expect(hints.get(normCamperNameKey("Alexa Ferraro"))?.address).toContain("6 Maple Ave");
    expect(hints.get(normCamperNameKey("Anthony Ferraro"))?.address).toContain("6 Maple Ave");
    expect(hints.get(normCamperNameKey("Brayden Morrison"))?.address).toContain("11 Eden Roc Dr");
    expect(hints.get(normCamperNameKey("Adam Osman"))?.address).toContain("412 Mill River Rd");
  });

  it("builds a large hint map from routes and addresses CSV", () => {
    const hints = buildMappoint2026AddressHints();
    expect(hints.size).toBeGreaterThan(400);
  });
});

describe("transport board geocoding helpers", () => {
  it("collects unplotted and routed addresses missing coordinates", () => {
    const pending = collectTransportAddressesNeedingGeocode(
      [
        {
          id: 1,
          name: "Jamie Lee",
          address: "123 Main St, Glen Cove, NY",
          lat: 0,
          lng: 0,
          age: 10,
          session: "Session 1",
        },
      ],
      {
        7: [
          {
            name: "Open stop",
            address: "456 Oak Ave, Sea Cliff, NY",
            lat: 0,
            lng: 0,
            pickupTime: "",
            passengers: 0,
          },
        ],
      },
      CAMP_LOCATION.address,
    );

    expect(pending).toEqual([
      "123 Main St, Glen Cove, NY",
      "456 Oak Ave, Sea Cliff, NY",
    ]);
  });

  it("applies geocode results to unplotted campers and route stops", () => {
    const results = new Map([
      ["123 main st, glen cove, ny", { lat: 40.88, lng: -73.64 }],
    ]);

    const applied = applyGeocodeResultsToTransportBoard(
      [
        {
          id: 1,
          name: "Jamie Lee",
          address: "123 Main St, Glen Cove, NY",
          lat: 0,
          lng: 0,
          age: 10,
          session: "Session 1",
        },
      ],
      {},
      results,
      CAMP_LOCATION.address,
    );

    expect(applied.updatedCount).toBe(1);
    expect(applied.unplotted[0]?.lat).toBe(40.88);
    expect(applied.unplotted[0]?.lng).toBe(-73.64);
  });
});

describe("pruneCoreStopsToSeasonRoster", () => {
  it("keeps a staff passenger name when they are not an enrolled camper", () => {
    const pruned = pruneCoreStopsToSeasonRoster(
      {
        5: [
          {
            name: "Rebecca Reichenback",
            address: "10 Shore Rd, Port Washington, NY",
            lat: 40.84,
            lng: -73.7,
            pickupTime: "7:10 AM",
            passengers: 1,
            camperNames: ["Rebecca Reichenback"],
            stopRole: "guest",
          },
        ],
      },
      new Set(["alex rubel"]),
    );
    expect(pruned[5]?.[0]?.name).toBe("Rebecca Reichenback");
    expect(pruned[5]?.[0]?.camperNames).toEqual(["Rebecca Reichenback"]);
    expect(pruned[5]?.[0]?.passengers).toBe(1);
  });
});

describe("pruneEmptyPassengerStops", () => {
  it("drops MapPoint template stops with no riders but keeps staffed stops and camp", () => {
    const pruned = pruneEmptyPassengerStops({
      1: [
        {
          name: "Open",
          address: "50 Ashwood Rd, Port Washington, NY",
          lat: 40.84,
          lng: -73.71,
          pickupTime: "",
          passengers: 0,
        },
        {
          name: "Alex Rubel",
          address: "34 Dunes Ln, Port Washington, NY",
          lat: 40.84,
          lng: -73.72,
          pickupTime: "7:00 AM",
          passengers: 1,
          camperNames: ["Alex Rubel"],
        },
        {
          name: CAMP_LOCATION.name,
          address: CAMP_LOCATION.address,
          lat: CAMP_LOCATION.lat,
          lng: CAMP_LOCATION.lng,
          pickupTime: "",
          passengers: 0,
        },
      ],
    });

    expect(pruned[1]).toHaveLength(2);
    expect(pruned[1]?.[0]?.camperNames).toEqual(["Alex Rubel"]);
    expect(pruned[1]?.[1]?.address).toBe(CAMP_LOCATION.address);
  });

  it("keeps a fresh MapPoint template (open stops only) so Place Using Prior Routes can match them", () => {
    const template = {
      28: [
        {
          name: "91 Remsen Ave",
          address: "91 Remsen Ave, Roslyn, NY 11576",
          lat: 40.8,
          lng: -73.6,
          pickupTime: "",
          passengers: 0,
          camperNames: [] as string[],
        },
      ],
    };
    expect(pruneEmptyPassengerStops(template)[28]).toHaveLength(1);
  });
});

describe("prepareBoardForPersist", () => {
  it("keeps a configured 2027 template even when stops were emptied", () => {
    const saved = prepareBoardForPersist(
      {
        coreStops: {},
        routeMeta: [
          {
            id: 28,
            name: "Bus 28",
            bus: "Bus 28",
            departure: "7:00 AM",
            status: "Confirmed",
            color: "#000",
            capacity: 22,
          },
        ],
        unplottedCampers: [],
        routesConfigured: true,
        routesSeason: "2027",
        routesSource: "mappoint2026",
      },
      "2027",
    );
    expect(saved.routesConfigured).toBe(true);
    expect(saved.routeMeta).toHaveLength(1);
  });
});

describe("mergeAddressHintsPreferringBundledMappoint", () => {
  it("replaces wrong warehouse address with bundled MapPoint", () => {
    const bundled = buildMappoint2026AddressHints();
    const warehouse = new Map([
      [
        normCamperNameKey("Harris Goldberg"),
        { address: "69 Aspen Drive West, Woodbury, NY 11797", lat: 40.81, lng: -73.47 },
      ],
    ]);
    const merged = mergeAddressHintsPreferringBundledMappoint(warehouse, bundled);
    expect(merged.get(normCamperNameKey("Harris Goldberg"))?.address).toContain("121 Salem");
  });

  it("keeps the MapPoint coordinate when the warehouse street text already matches", () => {
    const bundled = buildMappoint2026AddressHints();
    const key = normCamperNameKey("Ava Greene");
    const hint = bundled.get(key);
    expect(hint?.address).toContain("Cambridge");
    const warehouse = new Map([
      [key, { address: hint!.address, lat: 40.7, lng: -73.4 }],
    ]);
    const merged = mergeAddressHintsPreferringBundledMappoint(warehouse, bundled);
    expect(merged.get(key)?.lat).toBeCloseTo(hint!.lat, 5);
    expect(merged.get(key)?.lng).toBeCloseTo(hint!.lng, 5);
    expect(merged.get(key)?.lat).not.toBeCloseTo(40.7, 2);
  });
});

describe("fixBoardAddressesFromEnrollment", () => {
  it("splits a mega-stop using MapPoint hints when 2026 home_address is null", () => {
    const hints = buildMappoint2026AddressHints();
    expect(hints.get(normCamperNameKey("Amelia Flores"))?.address).toContain("61 Locust");
    expect(hints.get(normCamperNameKey("August Meile"))?.address).toContain("9 Central");

    const fixed = fixBoardAddressesFromEnrollment({
      enrolled: [
        {
          id: "1",
          personId: null,
          name: "Amelia Flores",
          age: 7,
          session: null,
          grade: "1st",
          groupName: "Madrid",
          homeAddress: null,
        },
        {
          id: "2",
          personId: null,
          name: "August Meile",
          age: 5,
          session: null,
          grade: "Pre - K",
          groupName: "Manatees",
          homeAddress: null,
        },
      ],
      coreStops: {
        1: [
          {
            name: "Amelia Flores +1",
            address: "96 Barkers Point Rd, Port Washington, NY 11050",
            lat: 40.84,
            lng: -73.72,
            pickupTime: "7:07 AM",
            passengers: 2,
            camperNames: ["Amelia Flores", "August Meile"],
          },
        ],
      },
      unplottedCampers: [],
      addressHints: hints,
    });

    expect(fixed.splitStopCount).toBe(1);
    const stops = fixed.coreStops[1] ?? [];
    expect(stops.length).toBeGreaterThanOrEqual(2);
  });

  it("prefers MapPoint hint over conflicting CampMinder home (Harris Goldberg pattern)", () => {
    const hints = buildMappoint2026AddressHints();
    const salem = hints.get(normCamperNameKey("Harris Goldberg"))?.address;
    expect(salem).toContain("121 Salem");

    const fixed = fixBoardAddressesFromEnrollment({
      enrolled: [
        {
          id: "1",
          personId: "15965489",
          name: "Harris Goldberg",
          age: 8,
          session: null,
          grade: "3rd",
          groupName: "Syracuse",
          homeAddress: "69 Aspen Drive West, Woodbury, NY 11797",
        },
      ],
      coreStops: {
        33: [
          {
            name: "Harris Goldberg",
            address: "69 Aspen Drive West, Woodbury, NY 11797",
            lat: 40.81,
            lng: -73.47,
            pickupTime: "7:37 AM",
            passengers: 1,
            camperNames: ["Harris Goldberg"],
          },
        ],
      },
      unplottedCampers: [],
      addressHints: hints,
    });

    expect(fixed.fixedStopCount).toBe(1);
    expect(fixed.coreStops[33]?.[0]?.address).toContain("121 Salem");
  });

  it("splits shared stops when riders have different CampMinder addresses", () => {
    const fixed = fixBoardAddressesFromEnrollment({
      enrolled: [
        {
          id: "1",
          personId: null,
          name: "Amelia Flores",
          age: 10,
          session: null,
          grade: null,
          groupName: null,
          homeAddress: "61 Locust Avenue, Sea Cliff, NY 11579",
        },
        {
          id: "2",
          personId: null,
          name: "August Meile",
          age: 10,
          session: null,
          grade: null,
          groupName: null,
          homeAddress: "9 Central Drive, Glen Head, NY 11545",
        },
      ],
      coreStops: {
        1: [
          {
            name: "Amelia Flores +1",
            address: "9 Central Drive, Glen Head, NY 11545",
            lat: 40.1,
            lng: -73.6,
            pickupTime: "8:00",
            passengers: 2,
            camperNames: ["Amelia Flores", "August Meile"],
          },
        ],
      },
      unplottedCampers: [],
    });

    expect(fixed.splitStopCount).toBe(1);
    expect(fixed.fixedStopCount).toBe(1);
    const stops = fixed.coreStops[1] ?? [];
    expect(stops).toHaveLength(2);
    const amelia = stops.find((s) => s.camperNames?.includes("Amelia Flores"));
    const august = stops.find((s) => s.camperNames?.includes("August Meile"));
    expect(amelia?.address).toContain("61 Locust");
    expect(august?.address).toContain("9 Central Drive");
  });
});

describe("repinTransportBoardCoordinates", () => {
  it("moves a saved-but-wrong bus stop onto the MapPoint street", () => {
    const coreStops = {
      1: [
        {
          name: "Emerson Sabbag",
          address: "96 Barkers Point Rd, Port Washington, NY 11050",
          lat: 40.83,
          lng: -73.69,
          pickupTime: "7:07 AM",
          passengers: 1,
          camperNames: ["Emerson Sabbag"],
        },
      ],
    };
    const snapped = backfillRouteStopCoordinates(coreStops)[1]?.[0];
    expect(snapped?.lat).toBeGreaterThan(40.84);
    expect(snapped?.lng).toBeLessThan(-73.72);

    const board = repinTransportBoardCoordinates({
      coreStops,
      unplottedCampers: [
        {
          id: 9,
          name: "Jacob Bruno",
          address: "121 Soundview Drive, Port Washington, NY 11050",
          lat: 40.83,
          lng: -73.69,
          age: 3,
          session: "Full 8 Weeks",
        },
      ],
    });
    expect(board.movedCount).toBeGreaterThanOrEqual(2);
    expect(board.unplottedCampers[0]?.lat).toBeGreaterThan(40.846);
  });
});
