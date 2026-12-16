import type { TransportRouteStop } from "@/lib/transportRoster";
import {
  BUS_COUNSELOR_STOP_LABEL,
  STAFF_PASSENGER_STOP_LABEL,
  isCounselorPickupStop,
  isStaffPassengerStop,
  staffPassengerStopTitle,
} from "@/lib/transportCounselorPickup";
import { NORTH_SHORE_CAMP_LOCATION } from "@/lib/camps";

/** Default camp pin (North Shore). Use `getCampLocation(slug)` for the active camp. */
export const CAMP_LOCATION = NORTH_SHORE_CAMP_LOCATION;

/** Reject null island and other coordinates that break routing / map lines. */
export function isValidRouteCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return true;
}

export const haversineMiles = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/** Minutes the bus waits at each passenger pickup (not camp). */
export const DEFAULT_STOP_DWELL_MINUTES = 2;

/** Straight-line miles are scaled up for roads; Long Island AM traffic is slower than highway. */
const ROAD_DISTANCE_FACTOR = 1.4;
const SHORT_LEG_MPH = 18;
const LONG_LEG_MPH = 14;
const LONG_LEG_ROAD_MILES = 3;

/** Estimated driving minutes between two points (fractional — round only at display). */
export const estimateDrivingLegMinutes = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number => {
  if (!isValidRouteCoordinate(lat1, lng1) || !isValidRouteCoordinate(lat2, lng2)) return 0;
  const miles = haversineMiles(lat1, lng1, lat2, lng2) * ROAD_DISTANCE_FACTOR;
  if (miles <= 0.001) return 0;
  const mph = miles >= LONG_LEG_ROAD_MILES ? LONG_LEG_MPH : SHORT_LEG_MPH;
  return (miles / mph) * 60;
};

/** Haversine-based leg durations for an ordered stop list. */
export function computeHaversineLegMinutes(stops: TransportRouteStop[]): number[] {
  const legs: number[] = [];
  let lastValid = stops[0];
  for (let i = 1; i < stops.length; i++) {
    const next = stops[i];
    if (!next || !lastValid || !isValidRouteCoordinate(next.lat, next.lng)) {
      legs.push(0);
      continue;
    }
    legs.push(estimateDrivingLegMinutes(lastValid.lat, lastValid.lng, next.lat, next.lng));
    lastValid = next;
  }
  return legs;
}

const HAVERSINE_LEG_FLOOR_MINUTES = 6;
const HAVERSINE_LEG_FLOOR_RATIO = 0.4;

/** If road times collapse a long drive (especially last stop → camp), keep the haversine floor. */
export function coerceLegMinutesForStops(
  stops: TransportRouteStop[],
  legs: number[] | null | undefined,
): number[] {
  const haver = computeHaversineLegMinutes(stops);
  if (!legs || legs.length !== haver.length) return haver;
  return legs.map((ors, i) => {
    const h = haver[i] ?? 0;
    if (h >= HAVERSINE_LEG_FLOOR_MINUTES && ors < h * HAVERSINE_LEG_FLOOR_RATIO) return h;
    return Math.max(ors, 0);
  });
}

const isCampStopAddress = (address: string, campAddress: string) => address === campAddress;

/** Parse route departure (e.g. "7:00 AM") to minutes since midnight. */
export function parseDepartureToMinutes(departure: string | null | undefined): number | null {
  if (!departure) return null;
  const t = departure.trim();
  if (!t || t.toUpperCase() === "TBD") return null;

  const ampmMatch = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hour = parseInt(ampmMatch[1], 10);
    const min = parseInt(ampmMatch[2], 10);
    const ampm = ampmMatch[3].toUpperCase();
    if (ampm === "PM" && hour !== 12) hour += 12;
    if (ampm === "AM" && hour === 12) hour = 0;
    return hour * 60 + min;
  }

  const h24Match = t.match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const hour = parseInt(h24Match[1], 10);
    const min = parseInt(h24Match[2], 10);
    if (hour >= 0 && hour < 24 && min >= 0 && min < 60) {
      return hour * 60 + min;
    }
  }

  return null;
}

/** Format minutes since midnight as a pickup clock time (e.g. "8:02 AM"). */
export function formatMinutesAsPickupTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(normalized / 60);
  const min = normalized % 60;
  const ampm = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${String(min).padStart(2, "0")} ${ampm}`;
}

export function assignStopTimesFromLegMinutes(
  stops: TransportRouteStop[],
  departureTime: string | null | undefined,
  legMinutes: number[],
  options?: {
    dwellMinutesPerStop?: number;
    campAddress?: string;
  },
): TransportRouteStop[] {
  if (stops.length === 0) return stops;

  const dwell = options?.dwellMinutesPerStop ?? DEFAULT_STOP_DWELL_MINUTES;
  const campAddress = options?.campAddress ?? CAMP_LOCATION.address;
  const startMinutes = parseDepartureToMinutes(departureTime);
  const useClock = startMinutes != null;
  let cumulativeMin = 0;

  return stops.map((stop, i) => {
    if (i > 0) {
      cumulativeMin += legMinutes[i - 1] ?? 0;
      const prev = stops[i - 1];
      if (!isCampStopAddress(prev.address, campAddress) && !isCounselorPickupStop(prev)) {
        cumulativeMin += dwell;
      }
    }

    const displayMinutes = useClock
      ? Math.ceil(startMinutes! + cumulativeMin)
      : Math.ceil(cumulativeMin);

    if (i === 0) {
      return {
        ...stop,
        pickupTime: useClock ? formatMinutesAsPickupTime(startMinutes!) : "Start",
      };
    }

    return {
      ...stop,
      pickupTime: useClock
        ? formatMinutesAsPickupTime(displayMinutes)
        : `+${displayMinutes} min`,
    };
  });
}

export type BuildRouteStopsOptions = {
  legMinutes?: number[] | null;
  dwellMinutesPerStop?: number;
  campLocation?: typeof CAMP_LOCATION;
};

/** AM routes: stops → camp (camp is last stop). */
export const buildAMStops = (
  stops: TransportRouteStop[],
  departureTime?: string | null,
  options?: BuildRouteStopsOptions | number[] | null,
): TransportRouteStop[] => {
  const opts = Array.isArray(options) ? { legMinutes: options } : options;
  const camp = opts?.campLocation ?? CAMP_LOCATION;
  const withCamp = [...stops, { ...camp, pickupTime: "", passengers: 0 }];
  const rawLegs = opts?.legMinutes?.length === withCamp.length - 1
    ? opts.legMinutes
    : computeHaversineLegMinutes(withCamp);
  const legs = coerceLegMinutesForStops(withCamp, rawLegs);
  return assignStopTimesFromLegMinutes(withCamp, departureTime, legs, {
    dwellMinutesPerStop: opts?.dwellMinutesPerStop,
    campAddress: camp.address,
  });
};

/** PM routes: camp first, then same stop order as AM. */
export const buildPMStops = (
  stops: TransportRouteStop[],
  departureTime?: string | null,
  options?: BuildRouteStopsOptions | number[] | null,
): TransportRouteStop[] => {
  const opts = Array.isArray(options) ? { legMinutes: options } : options;
  const camp = opts?.campLocation ?? CAMP_LOCATION;
  const withCamp = [{ ...camp, pickupTime: "", passengers: 0 }, ...stops];
  const rawLegs = opts?.legMinutes?.length === withCamp.length - 1
    ? opts.legMinutes
    : computeHaversineLegMinutes(withCamp);
  const legs = coerceLegMinutesForStops(withCamp, rawLegs);
  return assignStopTimesFromLegMinutes(withCamp, departureTime, legs, {
    dwellMinutesPerStop: opts?.dwellMinutesPerStop,
    campAddress: camp.address,
  });
};

export const displayStopToCoreIndex = (displayIdx: number, isAM: boolean): number =>
  isAM ? displayIdx : displayIdx - 1;

export const coreStopsFromAM = (stops: TransportRouteStop[]): TransportRouteStop[] =>
  stops.filter((s) => s.address !== CAMP_LOCATION.address);

export const coreStopsFromPM = (stops: TransportRouteStop[]): TransportRouteStop[] =>
  stops.filter((s) => s.address !== CAMP_LOCATION.address);

const isCampAddress = (address: string, campAddress: string = CAMP_LOCATION.address) =>
  address === campAddress;

/** First line of a mailing address (street) for compact route lists. */
export function shortStopStreet(address: string): string {
  const first = address.split(",")[0]?.trim();
  return first || address.trim() || "—";
}

export type RouteStopListLines = {
  title: string;
  subtitle: string | null;
  isOpenStop: boolean;
  camperNames: string[];
};

/** Open stop placeholder with no riders and no pending unassigned at this address (Todd: hide in route lists by default). */
export const BLANK_OPEN_STOP_SUBTITLE = "Open stop · no campers assigned";

export function isBlankOpenRouteStop(lines: RouteStopListLines): boolean {
  return lines.isOpenStop && lines.camperNames.length === 0;
}

export function countBlankOpenStopsOnRoute(
  stops: { name: string; address: string; passengers?: number; camperNames?: string[]; stopRole?: string | null }[],
  campAddress: string = CAMP_LOCATION.address,
): number {
  let count = 0;
  for (const stop of stops) {
    if (isCounselorPickupStop(stop)) continue;
    const isCamp = isCampAddress(stop.address, campAddress);
    const lines = routeStopListLines(stop, { isCamp });
    if (isBlankOpenRouteStop(lines)) count += 1;
  }
  return count;
}

const normAddrForPending = (address: string) =>
  address.toLowerCase().replace(/[.,#]/g, " ").replace(/\s+/g, " ").trim();

/** Group unplotted camper names by normalized address (map + open-stop pending). */
export function buildPendingNamesByAddress(
  unplotted: { name: string; address: string }[],
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const camper of unplotted) {
    const key = normAddrForPending(camper.address);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(camper.name);
    map.set(key, list);
  }
  return map;
}

/** Hide blank MapPoint template stops on the map when sidebar toggle is off. */
export function filterRouteStopsForMapDisplay<T extends TransportRouteStop>(
  stops: T[],
  options: {
    campAddress: string;
    showBlankOpenStops: boolean;
    pendingNamesByAddress?: Map<string, string[]>;
  },
): T[] {
  if (options.showBlankOpenStops) return stops;
  return stops.filter((stop) => {
    if (isCampAddress(stop.address, options.campAddress) || isCounselorPickupStop(stop)) return true;
    const pending =
      options.pendingNamesByAddress?.get(normAddrForPending(stop.address)) ?? [];
    const lines = routeStopListLines(stop, { isCamp: false, pendingNames: pending });
    return !isBlankOpenRouteStop(lines);
  });
}

export function filterRoutesForMapDisplay<R extends { stops: TransportRouteStop[] }>(
  routes: R[],
  options: {
    campAddress: string;
    showBlankOpenStops: boolean;
    pendingNamesByAddress?: Map<string, string[]>;
  },
): R[] {
  return routes.map((route) => ({
    ...route,
    stops: filterRouteStopsForMapDisplay(route.stops, options),
  }));
}

function riderFirstToken(given: string): string {
  const t = given.trim().split(/\s+/).filter(Boolean);
  return t[0] ?? given.trim();
}

/** Split display name into given name(s) and family name (last token). */
export function parseRiderNameParts(full: string): { given: string; family: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { given: full.trim(), family: "" };
  return { given: parts.slice(0, -1).join(" "), family: parts[parts.length - 1]! };
}

/** Siblings / same last name — "Caleb & Julian Wissner-Goldman" instead of a long comma list. */
export function formatHouseholdStopTitle(names: string[]): string {
  const trimmed = names.map((n) => n.trim()).filter(Boolean);
  if (trimmed.length === 0) return "";
  if (trimmed.length === 1) return trimmed[0]!;

  const parts = trimmed.map(parseRiderNameParts);
  const familyKeys = [...new Set(parts.map((p) => p.family.toLowerCase()).filter(Boolean))];

  if (familyKeys.length === 1 && familyKeys[0]) {
    const family = parts.find((p) => p.family.toLowerCase() === familyKeys[0])!.family;
    const firsts = parts.map((p) => riderFirstToken(p.given || p.family));
    if (firsts.length === 2) return `${firsts[0]} & ${firsts[1]} ${family}`;
    if (firsts.length > 2) {
      return `${firsts[0]}, ${firsts[1]} +${firsts.length - 2} ${family}`;
    }
  }

  if (trimmed.length === 2) {
    const a = riderFirstToken(parts[0]!.given || trimmed[0]!);
    const b = riderFirstToken(parts[1]!.given || trimmed[1]!);
    return `${a} & ${b}`;
  }

  return `${riderFirstToken(parts[0]!.given || trimmed[0]!)} +${trimmed.length - 1}`;
}

/** Two-line route stop label: camper name(s) + street address. */
export function routeStopListLines(
  stop: { name: string; address: string; passengers?: number; camperNames?: string[]; stopRole?: string | null },
  options: { isCamp: boolean; pendingNames?: string[] },
): RouteStopListLines {
  if (options.isCamp) {
    return { title: stop.name, subtitle: null, isOpenStop: false, camperNames: [] };
  }
  if (isCounselorPickupStop(stop)) {
    const street = shortStopStreet(stop.address);
    return {
      title: stop.name?.trim() || "Bus counselor",
      subtitle: street ? `${street} · counselor pickup` : "Counselor pickup",
      isOpenStop: false,
      camperNames: [],
    };
  }
  if (isStaffPassengerStop(stop)) {
    const street = shortStopStreet(stop.address);
    return {
      title: staffPassengerStopTitle(stop),
      subtitle: street ? `${street} · staff passenger` : "Staff passenger",
      isOpenStop: false,
      camperNames: [],
    };
  }

  const street = shortStopStreet(stop.address);
  const storedNames = (stop.camperNames ?? []).map((n) => n.trim()).filter(Boolean);
  const fallbackName = stop.name?.trim() ?? "";
  const fallbackIsStreet =
    !fallbackName ||
    fallbackName === street ||
    fallbackName === stop.address.trim();
  const fallbackLooksLikePerson = fallbackName.includes(" ");
  const names =
    storedNames.length > 0
      ? storedNames
      : !fallbackIsStreet && fallbackLooksLikePerson
        ? [fallbackName]
        : [];
  const assignedKeys = new Set(names.map((n) => n.trim().toLowerCase()));
  const pending = (options.pendingNames ?? [])
    .filter(Boolean)
    .filter((n) => !assignedKeys.has(n.trim().toLowerCase()));

  if (names.length > 0) {
    return {
      title: formatHouseholdStopTitle(names),
      subtitle:
        pending.length > 0
          ? `${street} · ${pending.length} more unassigned at this address`
          : street,
      isOpenStop: false,
      camperNames: names,
    };
  }

  if (pending.length > 0) {
    return {
      title: pending.join(", "),
      subtitle: `${street} · not on route yet`,
      isOpenStop: true,
      camperNames: pending,
    };
  }

  return {
    title: street,
    subtitle: BLANK_OPEN_STOP_SUBTITLE,
    isOpenStop: true,
    camperNames: [],
  };
}

/** Stop label for route lists and map: 1, 2, 3… or C for camp. */
export function getRouteStopLabel(
  stops: Pick<TransportRouteStop, "address" | "stopRole">[],
  index: number,
  campAddress: string = CAMP_LOCATION.address,
): string {
  const stop = stops[index];
  if (isCampAddress(stop.address, campAddress)) return "C";
  if (isCounselorPickupStop(stop)) return BUS_COUNSELOR_STOP_LABEL;
  if (isStaffPassengerStop(stop)) return STAFF_PASSENGER_STOP_LABEL;
  let num = 0;
  for (let j = 0; j <= index; j++) {
    if (
      isCampAddress(stops[j].address, campAddress)
      || isCounselorPickupStop(stops[j])
      || isStaffPassengerStop(stops[j])
    ) continue;
    num++;
  }
  return String(num);
}
