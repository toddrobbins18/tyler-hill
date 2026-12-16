import type { TransportRouteStop } from "@/lib/transportRoster";

/** Map / list badge for a bus counselor pickup (camp uses "C"). */
export const BUS_COUNSELOR_STOP_LABEL = "S";
/** Map / list badge for a staff member riding as a passenger (not a camper, not the bus counselor). */
export const STAFF_PASSENGER_STOP_LABEL = "P";
export const STAFF_PASSENGER_COLOR = "#7c3aed";

export type BusCounselorPickup = {
  staffId?: string | null;
  name: string;
  address: string;
  lat: number;
  lng: number;
};

export function isCounselorPickupStop(
  stop: { stopRole?: string | null } | null | undefined,
): boolean {
  return stop?.stopRole === "counselor";
}

/** Staff riding the bus (saved as guest). Not a camper and not the bus counselor. */
export function isStaffPassengerStop(
  stop: { stopRole?: string | null } | null | undefined,
): boolean {
  const role = stop?.stopRole;
  return role === "guest" || role === "staff";
}

export function countCamperPassengers(
  stops: { address?: string; passengers?: number; stopRole?: string | null }[],
  campAddress?: string,
): number {
  return stops.reduce((sum, stop) => {
    if (campAddress && stop.address === campAddress) return sum;
    if (isCounselorPickupStop(stop) || isStaffPassengerStop(stop)) return sum;
    return sum + (stop.passengers || 0);
  }, 0);
}

/** Person name for a staff passenger, even if a camper cleanup rewrote the stop title to the street. */
export function staffPassengerStopTitle(stop: {
  name?: string | null;
  address?: string | null;
  camperNames?: string[] | null;
}): string {
  const street = (stop.address ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  const candidates = [...(stop.camperNames ?? []), stop.name ?? ""]
    .map((name) => name.trim())
    .filter(Boolean);
  const person = candidates.find((name) => name.toLowerCase() !== street && !/^open stop/i.test(name));
  return person || "Staff passenger";
}

export function routeSummaryStopFields(stop: {
  name: string;
  address?: string | null;
  passengers?: number;
  camperNames?: string[] | null;
  stopRole?: string | null;
}): { stopName: string; passengers: number } {
  if (isStaffPassengerStop(stop)) {
    return {
      stopName: `${staffPassengerStopTitle(stop)} (staff)`,
      passengers: Math.max(1, stop.passengers || 0),
    };
  }
  return { stopName: stop.name, passengers: stop.passengers ?? 0 };
}

export function isValidBusCounselorPickup(
  pickup: BusCounselorPickup | null | undefined,
): pickup is BusCounselorPickup {
  if (!pickup) return false;
  const name = pickup.name?.trim() ?? "";
  const address = pickup.address?.trim() ?? "";
  if (!name || !address) return false;
  if (!Number.isFinite(pickup.lat) || !Number.isFinite(pickup.lng)) return false;
  if (Math.abs(pickup.lat) < 0.0001 && Math.abs(pickup.lng) < 0.0001) return false;
  if (Math.abs(pickup.lat) > 90 || Math.abs(pickup.lng) > 180) return false;
  return true;
}

export function parseBusCounselorPickup(raw: unknown): BusCounselorPickup | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const pickup: BusCounselorPickup = {
    staffId: typeof o.staffId === "string" && o.staffId.trim() ? o.staffId.trim() : null,
    name: typeof o.name === "string" ? o.name.trim() : "",
    address: typeof o.address === "string" ? o.address.trim() : "",
    lat: typeof o.lat === "number" ? o.lat : Number(o.lat),
    lng: typeof o.lng === "number" ? o.lng : Number(o.lng),
  };
  return isValidBusCounselorPickup(pickup) ? pickup : null;
}

export function counselorPickupToStop(pickup: BusCounselorPickup): TransportRouteStop {
  const name = pickup.name.trim() || "Bus counselor";
  return {
    name,
    address: pickup.address.trim(),
    lat: pickup.lat,
    lng: pickup.lng,
    pickupTime: "",
    passengers: 0,
    camperNames: [],
    stopRole: "counselor",
  };
}

/** AM: counselor then kids. PM: kids then counselor. Camp is added by buildAMStops / buildPMStops. */
export function withCounselorPickupStops(
  camperStops: TransportRouteStop[],
  pickup: BusCounselorPickup | null | undefined,
  period: "am" | "pm",
): TransportRouteStop[] {
  if (!isValidBusCounselorPickup(pickup)) return camperStops;
  const stop = counselorPickupToStop(pickup);
  return period === "am" ? [stop, ...camperStops] : [...camperStops, stop];
}

/** Drop counselor pickups from the timed / turn-by-turn stop list. */
export function routeStopsForTiming<T extends { stopRole?: string | null }>(
  stops: T[],
  includeCounselor: boolean,
): T[] {
  return includeCounselor ? stops : stops.filter((stop) => !isCounselorPickupStop(stop));
}

/** Keep counselor visible on the bus without putting them on the clock. */
export function withUntimedCounselorDisplay(
  timedStops: TransportRouteStop[],
  pickup: BusCounselorPickup | null | undefined,
  period: "am" | "pm",
  includeCounselorInRouteTime: boolean,
): TransportRouteStop[] {
  if (includeCounselorInRouteTime || !isValidBusCounselorPickup(pickup)) return timedStops;
  const stop: TransportRouteStop = { ...counselorPickupToStop(pickup), pickupTime: "—" };
  return period === "am" ? [stop, ...timedStops] : [...timedStops, stop];
}

/** Map a displayed stop index (camp + counselor + kids) onto camper coreStops. Null for camp / counselor. */
export function coreIndexFromDisplayStops(
  stops: { address: string; stopRole?: string | null }[],
  displayIdx: number,
  campAddress: string,
): number | null {
  const stop = stops[displayIdx];
  if (!stop) return null;
  if (isCounselorPickupStop(stop)) return null;
  if (stop.address === campAddress) return null;
  let core = 0;
  for (let i = 0; i < displayIdx; i++) {
    const s = stops[i];
    if (!s) continue;
    if (isCounselorPickupStop(s)) continue;
    if (s.address === campAddress) continue;
    core += 1;
  }
  return core;
}

export function counselorNameFromPickup(
  pickup: BusCounselorPickup | null | undefined,
): string | null {
  const name = pickup?.name?.trim();
  return name || null;
}
