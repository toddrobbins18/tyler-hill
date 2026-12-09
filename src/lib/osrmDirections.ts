export type OsrmTurnStep = {
  instruction: string;
  name: string;
  distanceMi: number;
  durationSec: number;
  type: number;
  segmentIndex: number;
};

export type OsrmTurnByTurn = {
  steps: OsrmTurnStep[];
  totalDistanceMi: number;
  totalDurationSec: number;
};

function stepInstruction(step: {
  maneuver?: { type?: string; modifier?: string };
  name?: string;
}): string {
  const maneuver = String(step.maneuver?.type || "").replace(/_/g, " ").trim();
  const modifier = String(step.maneuver?.modifier || "").replace(/_/g, " ").trim();
  const name = String(step.name || "").trim();
  const turn = [maneuver, modifier].filter(Boolean).join(" ");
  if (name && turn) return `${turn} onto ${name}`;
  return turn || name || "Continue";
}

/** Turn-by-turn fallback when OpenRouteService returns no steps. */
export async function fetchOsrmTurnByTurn(
  coordinates: [number, number][],
): Promise<OsrmTurnByTurn | null> {
  if (coordinates.length < 2) return null;
  const coordStr = coordinates.map(([lng, lat]) => `${lng},${lat}`).join(";");
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=false&steps=true`,
    );
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) return null;
    const legs = Array.isArray(route.legs) ? route.legs : [];
    const steps: OsrmTurnStep[] = [];
    legs.forEach((leg: { steps?: unknown[] }, segIdx: number) => {
      for (const raw of leg.steps ?? []) {
        const step = raw as {
          maneuver?: { type?: string; modifier?: string };
          name?: string;
          distance?: number;
          duration?: number;
        };
        const maneuver = String(step.maneuver?.type || "");
        if (maneuver === "arrive") continue;
        const meters = Number(step.distance) || 0;
        steps.push({
          instruction: stepInstruction(step),
          name: String(step.name || ""),
          distanceMi: meters / 1609.344,
          durationSec: Number(step.duration) || 0,
          type: 0,
          segmentIndex: segIdx,
        });
      }
    });
    if (steps.length === 0) return null;
    return {
      steps,
      totalDistanceMi: (Number(route.distance) || 0) / 1609.344,
      totalDurationSec: Number(route.duration) || 0,
    };
  } catch {
    return null;
  }
}
