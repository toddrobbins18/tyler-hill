import { format, parseISO } from "date-fns";
import {
  camperScheduledForBusRun,
  getCamperBusRunMode,
  type CamperBusRunSchedules,
} from "@/lib/transportCamperBusRun";
import { camperEnrolledInWeekByLookup, type CamperEnrollmentInfo } from "@/lib/transportWeekView";
import { attendanceRecordKey, campersOnRoute } from "@/lib/transportBusAttendance";
import type { TransportRouteStop } from "@/lib/transportRoster";
import { riderNamesFromStop } from "@/lib/transportRouteStops";
import { stopRiderNames, type RouteLike } from "@/lib/transportWeekView";
import { CAMP_LOCATION } from "@/lib/transportStopTimes";
import { countCamperPassengers, isCounselorPickupStop, isStaffPassengerStop } from "@/lib/transportCounselorPickup";

export type ParentTransportWeekday = "mon" | "tue" | "wed" | "thu" | "fri";

export const PARENT_TRANSPORT_WEEKDAYS: ParentTransportWeekday[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
];

export const PARENT_TRANSPORT_STOP_LABEL = "Parent Transport (PT)";

/** Shown on Car Report when camper is parent transport only — not assigned to a bus. */
export const PARENT_TRANSPORT_NO_BUS_LABEL = "PT only (no bus)";

/** Master Change Sheet bus column / filter — PT appears alongside numbered buses. */
export const PARENT_TRANSPORT_CHANGE_SHEET_BUS = "Parent Transport (PT)";

export type ParentTransportCamper = {
  id: number;
  childId?: string | null;
  name: string;
  /** When null, camper is PT-only — listed on the Parent Transport roster PDF. */
  routeId: number | null;
  /** Parent drop-off — counts on AM bus roster when scheduled. */
  am: boolean;
  /** Parent pick-up — counts on PM bus roster when scheduled. */
  pm: boolean;
  /** Empty = every weekday the camper attends camp. */
  weekdays: ParentTransportWeekday[];
  notes?: string | null;
};

export type RouteRider = {
  key: string;
  name: string;
  stopName: string;
  isParentTransport: boolean;
};

const normName = (name: string) => name.trim().toLowerCase();

export function isParentTransportBusAssigned(
  camper: Pick<ParentTransportCamper, "routeId">,
): camper is ParentTransportCamper & { routeId: number } {
  return camper.routeId != null && Number.isFinite(camper.routeId);
}

export function parentTransportBusLabel(
  camper: Pick<ParentTransportCamper, "routeId">,
  routeMeta?: { id: number; bus: string }[],
): string {
  if (!isParentTransportBusAssigned(camper)) return PARENT_TRANSPORT_NO_BUS_LABEL;
  const meta = routeMeta?.find((r) => r.id === camper.routeId);
  return meta?.bus ?? `Bus ${camper.routeId}`;
}

export function stableParentTransportId(seed: string, fallback: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h << 5) - h + seed.charCodeAt(i);
    h |= 0;
  }
  const n = Math.abs(h);
  return n > 0 ? n : fallback;
}

export function weekdayFromRunDate(runDate: string): ParentTransportWeekday | null {
  try {
    const day = format(parseISO(runDate), "EEE").toLowerCase();
    if (PARENT_TRANSPORT_WEEKDAYS.includes(day as ParentTransportWeekday)) {
      return day as ParentTransportWeekday;
    }
  } catch {
    // ignore invalid dates
  }
  return null;
}

export function isParentTransportScheduledForRun(
  camper: Pick<ParentTransportCamper, "am" | "pm" | "weekdays">,
  runDate: string,
  runPeriod: "am" | "pm",
): boolean {
  if (runPeriod === "am" && !camper.am) return false;
  if (runPeriod === "pm" && !camper.pm) return false;

  const weekdays = camper.weekdays ?? [];
  if (weekdays.length === 0) return true;

  const weekday = weekdayFromRunDate(runDate);
  return weekday != null && weekdays.includes(weekday);
}

export function parentTransportNamesSet(
  campers: ParentTransportCamper[],
): Set<string> {
  return new Set(campers.map((c) => normName(c.name)));
}

/** Remove PT campers from the unplotted pool — they belong on the PT tab. */
export function filterUnplottedExcludingParentTransport<T extends { name: string }>(
  unplotted: T[],
  parentTransport: ParentTransportCamper[],
): T[] {
  const ptNames = parentTransportNamesSet(parentTransport);
  if (ptNames.size === 0) return unplotted;
  return unplotted.filter((c) => !ptNames.has(normName(c.name)));
}

function stopAfterRiderList<T extends TransportRouteStop>(stop: T, riders: string[]): T {
  if (riders.length === 0) {
    return {
      ...stop,
      camperNames: [],
      passengers: 0,
      name: stop.address.split(",")[0]?.trim() || stop.name,
    };
  }
  if (riders.length === 1) {
    return {
      ...stop,
      camperNames: riders,
      passengers: 1,
      name: riders[0],
    };
  }
  return {
    ...stop,
    camperNames: riders,
    passengers: riders.length,
    name: `${riders[0]} +${riders.length - 1}`,
  };
}

/** PT campers must not appear on bus route stops (map / capacity) — Car Report + optional bus tie only. */
export function stripParentTransportFromCoreStops(
  coreStops: Record<number, TransportRouteStop[]>,
  parentTransport: ParentTransportCamper[],
): Record<number, TransportRouteStop[]> {
  const ptNames = parentTransportNamesSet(parentTransport);
  if (ptNames.size === 0) return coreStops;

  const out: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(coreStops)) {
    out[Number(routeId)] = (stops ?? []).map((stop) => {
      if (isCounselorPickupStop(stop) || isStaffPassengerStop(stop)) return stop;
      const riders = riderNamesFromStop(stop).filter((name) => !ptNames.has(normName(name)));
      return stopAfterRiderList(stop, riders);
    });
  }
  return out;
}

/** Live map/routes: hide PT names from built route stops before week filters. */
export function applyParentTransportExclusionToRoutes<T extends RouteLike>(
  routes: T[],
  parentTransport: ParentTransportCamper[],
  campAddress: string = CAMP_LOCATION.address,
): T[] {
  const ptNames = parentTransportNamesSet(parentTransport);
  if (ptNames.size === 0) return routes;

  return routes.map((route) => {
    const stops = route.stops.map((stop) => {
      if (stop.address === campAddress || isCounselorPickupStop(stop) || isStaffPassengerStop(stop)) return stop;
      const riders = stopRiderNames(stop).filter((name) => !ptNames.has(normName(name)));
      const primaryLabel =
        riders[0] ?? (stop.address.split(",")[0]?.trim() || stop.name || stop.address);
      return {
        ...stop,
        name: primaryLabel,
        camperNames: riders,
        passengers: riders.length,
      };
    });
    const campers = countCamperPassengers(stops, campAddress);
    return { ...route, stops, campers };
  });
}

export function parentTransportRidersForRoute(
  routeId: number,
  parentTransport: ParentTransportCamper[],
  options: {
    runDate: string;
    runPeriod: "am" | "pm";
    enrollmentWeek?: number | null;
    enrollmentLookup?: Map<string, CamperEnrollmentInfo>;
  },
): RouteRider[] {
  const { runDate, runPeriod, enrollmentWeek = null, enrollmentLookup } = options;

  return parentTransport
    .filter((c) => isParentTransportBusAssigned(c) && c.routeId === routeId)
    .filter((c) => isParentTransportScheduledForRun(c, runDate, runPeriod))
    .filter((c) => {
      if (enrollmentWeek == null || !enrollmentLookup) return true;
      return camperEnrolledInWeekByLookup(enrollmentLookup, c.name, enrollmentWeek);
    })
    .map((c) => ({
      key: attendanceRecordKey(routeId, c.name),
      name: c.name,
      stopName: PARENT_TRANSPORT_STOP_LABEL,
      isParentTransport: true,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Bus stop riders plus parent-transport riders assigned to the same route. */
export function ridersOnRoute(
  routeId: number,
  coreStops: TransportRouteStop[],
  parentTransport: ParentTransportCamper[],
  options: {
    runDate: string;
    runPeriod: "am" | "pm";
    enrollmentWeek?: number | null;
    enrollmentLookup?: Map<string, CamperEnrollmentInfo>;
    busRunSchedules?: CamperBusRunSchedules;
  },
): RouteRider[] {
  const busRiders = campersOnRoute(routeId, coreStops)
    .filter((r) =>
      camperScheduledForBusRun(
        getCamperBusRunMode(options.busRunSchedules, r.name),
        options.runPeriod,
      ),
    )
    .map((r) => ({
      ...r,
      isParentTransport: false,
    }));

  const ptRiders = parentTransportRidersForRoute(routeId, parentTransport, options);

  const seen = new Set(busRiders.map((r) => r.key));
  const merged = [...busRiders];
  for (const rider of ptRiders) {
    if (seen.has(rider.key)) continue;
    seen.add(rider.key);
    merged.push(rider);
  }

  return merged.sort((a, b) => a.name.localeCompare(b.name));
}

export function countParentTransportOnRoute(
  routeId: number,
  parentTransport: ParentTransportCamper[],
  options: {
    runDate: string;
    runPeriod: "am" | "pm";
    enrollmentWeek?: number | null;
    enrollmentLookup?: Map<string, CamperEnrollmentInfo>;
  },
): number {
  return parentTransportRidersForRoute(routeId, parentTransport, options).length;
}

export function formatParentTransportSchedule(
  camper: Pick<ParentTransportCamper, "am" | "pm" | "weekdays">,
): string {
  const runs = [
    camper.am ? "AM drop-off" : null,
    camper.pm ? "PM pick-up" : null,
  ].filter(Boolean);
  const runLabel = runs.length ? runs.join(" · ") : "No runs";

  const weekdays = camper.weekdays ?? [];
  const dayLabel =
    weekdays.length === 0
      ? "Every camp day"
      : weekdays.map((d) => d.slice(0, 3).toUpperCase()).join(", ");

  return `${runLabel} · ${dayLabel}`;
}
