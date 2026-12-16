import { describe, expect, it } from "vitest";
import {
  CAMP_LOCATION,
  routeStopListLines,
  isBlankOpenRouteStop,
  countBlankOpenStopsOnRoute,
  BLANK_OPEN_STOP_SUBTITLE,
  filterRoutesForMapDisplay,
} from "@/lib/transportStopTimes";

describe("routeStopListLines", () => {
  it("labels a staff passenger instead of a camper", () => {
    const lines = routeStopListLines(
      {
        name: "Rebecca Reichenback",
        address: "10 Shore Rd, Port Washington, NY",
        camperNames: ["Rebecca Reichenback"],
        passengers: 1,
        stopRole: "guest",
      },
      { isCamp: false },
    );
    expect(lines.title).toBe("Rebecca Reichenback");
    expect(lines.subtitle).toContain("staff passenger");
    expect(lines.camperNames).toEqual([]);
  });

  it("shows camper names with street address", () => {
    const lines = routeStopListLines(
      {
        name: "2 Cambridge Ave",
        address: "2 Cambridge Ave, Port Washington, NY",
        camperNames: ["Alex Smith", "Jamie Smith"],
        passengers: 2,
      },
      { isCamp: false },
    );
    expect(lines.title).toBe("Alex & Jamie Smith");
    expect(lines.subtitle).toBe("2 Cambridge Ave");
    expect(lines.isOpenStop).toBe(false);
  });

  it("shortens hyphenated siblings at one stop", () => {
    const lines = routeStopListLines(
      {
        name: "Caleb Wissner-Goldman +1",
        address: "127 Village Rd, Locust Valley, NY",
        camperNames: ["Caleb Wissner-Goldman", "Julian Wissner-Goldman"],
        passengers: 2,
      },
      { isCamp: false },
    );
    expect(lines.title).toBe("Caleb & Julian Wissner-Goldman");
    expect(lines.subtitle).toBe("127 Village Rd");
  });

  it("shows assigned campers even when others are pending at the same address", () => {
    const lines = routeStopListLines(
      {
        name: "Andi Robbins",
        address: "123 Main St, Glen Cove, NY",
        camperNames: ["Andi Robbins"],
        passengers: 1,
      },
      {
        isCamp: false,
        pendingNames: ["Alex Kottler", "Alina Haynes", "Andi Robbins"],
      },
    );
    expect(lines.title).toBe("Andi Robbins");
    expect(lines.subtitle).toContain("2 more unassigned");
    expect(lines.isOpenStop).toBe(false);
  });

  it("shows open stop hint when no campers assigned", () => {
    const lines = routeStopListLines(
      {
        name: "50 Ashwood Rd",
        address: "50 Ashwood Rd, Port Washington, NY",
        passengers: 0,
      },
      { isCamp: false },
    );
    expect(lines.title).toBe("50 Ashwood Rd");
    expect(lines.subtitle).toContain("Open stop");
    expect(lines.isOpenStop).toBe(true);
    expect(lines.subtitle).toBe(BLANK_OPEN_STOP_SUBTITLE);
    expect(isBlankOpenRouteStop(lines)).toBe(true);
  });

  it("hides any empty open stop even if the subtitle wording differs", () => {
    expect(
      isBlankOpenRouteStop({
        title: "Maple Ave",
        subtitle: "Open stop",
        isOpenStop: true,
        camperNames: [],
      }),
    ).toBe(true);
  });

  it("does not treat open stops with pending campers as blank", () => {
    const lines = routeStopListLines(
      {
        name: "50 Ashwood Rd",
        address: "50 Ashwood Rd, Port Washington, NY",
        passengers: 0,
      },
      { isCamp: false, pendingNames: ["Alex Kottler"] },
    );
    expect(isBlankOpenRouteStop(lines)).toBe(false);
  });

  it("hides blank open stops on the map when toggle is off", () => {
    const routes = filterRoutesForMapDisplay(
      [
        {
          id: 1,
          stops: [
            { name: "Kid", address: "1 Main St, NY", camperNames: ["Kid"], passengers: 1, lat: 0, lng: 0, pickupTime: "" },
            { name: "Open", address: "2 Cedar Ln, NY", passengers: 0, lat: 0, lng: 0, pickupTime: "" },
          ],
        },
      ],
      { campAddress: CAMP_LOCATION.address, showBlankOpenStops: false },
    );
    expect(routes[0]?.stops).toHaveLength(1);
    expect(routes[0]?.stops[0]?.name).toBe("Kid");
  });

  it("counts blank open stops on a route", () => {
    const count = countBlankOpenStopsOnRoute([
      { name: "A", address: "1 Main St, NY", camperNames: ["Kid"] },
      { name: "B", address: "2 Cedar Ln, NY", passengers: 0 },
      { name: "C", address: "85 Crescent Beach Road, Glen Cove, NY 11542" },
    ]);
    expect(count).toBe(1);
  });
});
