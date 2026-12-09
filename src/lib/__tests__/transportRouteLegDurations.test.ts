import { describe, expect, it } from "vitest";
import { fetchRouteLegDurationsSec } from "@/lib/transportRouteLegDurations";

const farApart: [number, number][] = [
  [-73.7, 40.8],
  [-73.55, 40.95],
];

describe("fetchRouteLegDurationsSec", () => {
  it("keeps real OpenRouteService seconds", async () => {
    const sec = await fetchRouteLegDurationsSec(
      async () => ({ data: { legDurationsSec: [120] }, error: null }),
      farApart,
    );
    expect(sec).toEqual([120]);
  });

  it("converts the driving estimate to seconds when road times are empty", async () => {
    const sec = await fetchRouteLegDurationsSec(
      async () => ({ data: { legDurationsSec: [] }, error: null }),
      farApart,
    );
    expect(sec[0]).toBeGreaterThan(60);
  });
});
