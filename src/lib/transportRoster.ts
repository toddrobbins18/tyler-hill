import type { SupabaseClient } from "@supabase/supabase-js";
import { resolvePersonAge } from "@/lib/birthdayCalendar";
import {
  DEFAULT_TRANSPORT_BOARD_SETTINGS,
  normalizeTransportBoardSettings,
  type TransportBoardSettings,
} from "@/lib/transportBoardSettings";
import { CAMP_LOCATION, isValidRouteCoordinate } from "@/lib/transportStopTimes";
import {
  filterUnplottedExcludingParentTransport,
  stripParentTransportFromCoreStops,
  type ParentTransportCamper,
} from "@/lib/transportParentTransport";
import {
  getBundledMappointAddressesCsv2026,
  getBundledMappointRoutesCsv2026,
  parseMappointAddressesCsv,
  parseMappointRoutesCsv,
  resolveBundledGeocodeResult,
  snapToBundledGeocode,
  type ParsedMappointRoute,
} from "@/lib/mappointTransportImport";
import {
  buildAddressHintsFromPriors,
  expandMappointCamperNames,
  loadCamperRoutingPriors,
  loadRouteReferenceImport,
  normCamperNameKey,
  rosterNameLookupKeys,
} from "@/lib/routeReferenceWarehouse";
import { fetchCompanySlug, isSandboxTransportSlug } from "@/lib/nestSandboxTransport";
import { getCampLocation, usesNorthShoreMappoint } from "@/lib/camps";
import { TRANSPORT_ADDRESS_OVERRIDE_BY_PERSON_ID } from "@/lib/northShoreTransportAddressOverrides";
import {
  isMalformedTransportGeocodeAddress,
  isSuspiciousStreetSuffixAddress,
  sanitizeTransportGeocodeAddress,
} from "@/lib/transportAddressNormalize";
import {
  consolidateRouteStopsByAddress,
  riderNamesFromStop,
} from "@/lib/transportRouteStops";
import { isCounselorPickupStop, isStaffPassengerStop, type BusCounselorPickup } from "@/lib/transportCounselorPickup";

export type TransportEnrolledCamper = {
  id: string;
  personId: string | null;
  name: string;
  age: number | null;
  session: string | null;
  grade: string | null;
  groupName: string | null;
  homeAddress: string | null;
};

export type TransportUnplottedCamper = {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  age: number;
  session: string;
};

export type TransportRouteStop = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  pickupTime: string;
  passengers: number;
  camperNames?: string[];
  /** Counselor pickup, or a staff passenger riding the bus (guest). */
  stopRole?: "counselor" | "guest";
};

export type TransportRouteMeta = {
  id: number;
  name: string;
  bus: string;
  departure: string;
  status: string;
  color: string;
  capacity: number;
  /** Bus counselor home — routed, not counted as a camper. */
  counselorPickup?: BusCounselorPickup | null;
};

export type TransportRoutesSource = "mappoint2026" | "manual";

export type TransportBoardPayload = {
  coreStops: Record<number, TransportRouteStop[]>;
  routeMeta: TransportRouteMeta[];
  unplottedCampers: TransportUnplottedCamper[];
  /** Parent drop-off / pick-up — assigned to a bus for reporting, no map address. */
  parentTransportCampers?: ParentTransportCamper[];
  /** Global pickup-time setting for stop clock estimates (AM & PM). */
  settings?: TransportBoardSettings;
  /** True after explicit MapPoint apply or manual routing for this season. */
  routesConfigured?: boolean;
  routesSeason?: string;
  routesSource?: TransportRoutesSource;
  /** 2027+ sandbox — test moves without treating board as final. */
  routesDraftMode?: boolean;
  /** User confirmed routes are ready (exits draft). */
  routesConfirmed?: boolean;
};

export { DEFAULT_TRANSPORT_BOARD_SETTINGS, normalizeTransportBoardSettings, type TransportBoardSettings };

const normName = (name: string) => name.trim().toLowerCase();

export const countTransportBoardStops = (stops: Record<number, TransportRouteStop[]>) =>
  Object.values(stops).reduce((sum, arr) => sum + (arr?.length || 0), 0);

/** Drop auto-created empty route shells (e.g. legacy 38-bus placeholder boards). */
export function stripEmptyRouteShell(payload: TransportBoardPayload): TransportBoardPayload {
  if (countTransportBoardStops(payload.coreStops) > 0) return payload;
  if (payload.routeMeta.length === 0) return payload;
  return { ...payload, coreStops: {}, routeMeta: [] };
}

/** Ensure unplotted campers match enrolled roster for the active season. */
export async function normalizeTransportBoardForSeason(
  supabase: SupabaseClient,
  companyId: string,
  season: string,
  payload: TransportBoardPayload,
): Promise<TransportBoardPayload> {
  let board: TransportBoardPayload = { ...payload };
  const slug = await fetchCompanySlug(supabase, companyId);

  // North Shore MapPoint templates must never stay on another camp's board.
  if (!usesNorthShoreMappoint(slug) && board.routesSource === "mappoint2026") {
    board = {
      ...board,
      coreStops: {},
      routeMeta: [],
      routesConfigured: undefined,
      routesSeason: undefined,
      routesSource: undefined,
    };
  }

  // 2027+ default: no routes until explicitly configured (MapPoint apply or manual routing).
  const routesAllowed =
    season === "2026"
    || (board.routesConfigured === true && board.routesSeason === season);

  if (!routesAllowed) {
    board = {
      ...board,
      coreStops: {},
      routeMeta: [],
      unplottedCampers: board.unplottedCampers ?? [],
      routesConfigured: undefined,
      routesSeason: undefined,
      routesSource: undefined,
    };
  }

  board = stripEmptyRouteShell(board);

  const enrolled = await loadEnrolledCampersForTransport(supabase, companyId, season);
  const useBundledMappoint = usesNorthShoreMappoint(slug);
  // MapPoint 2026 priors fill gaps when CampMinder sync has no household address yet (North Shore only).
  const hints = await loadHistoricalAddressHints(supabase, companyId, "2026");
  const parentTransportCampers = board.parentTransportCampers ?? [];
  const enrolledNames = new Set(enrolled.map((c) => normName(c.name)));
  const prunedStops = stripParentTransportFromCoreStops(
    pruneEmptyPassengerStops(
      pruneCoreStopsToSeasonRoster(board.coreStops, enrolledNames),
      getCampLocation(slug).address,
    ),
    parentTransportCampers,
  );

  let unplottedCampers = filterUnplottedExcludingParentTransport(
    buildUnplottedFromEnrollment({
      enrolled,
      coreStops: prunedStops,
      existingUnplotted: board.unplottedCampers,
      addressHints: hints,
      useBundledMappoint,
    }),
    parentTransportCampers,
  );

  const addressFixed = fixBoardAddressesFromEnrollment({
    enrolled,
    coreStops: prunedStops,
    unplottedCampers,
    addressHints: hints,
    useBundledMappoint,
  });

  const rewritten = sanitizeTransportBoardPins({
    coreStops: addressFixed.coreStops,
    unplottedCampers: addressFixed.unplottedCampers,
    useBundledMappoint,
  });

  const repinned = repinTransportBoardCoordinates({
    coreStops: rewritten.coreStops,
    unplottedCampers: rewritten.unplottedCampers,
    useBundledMappoint,
  });

  return {
    ...board,
    coreStops: repinned.coreStops,
    parentTransportCampers,
    unplottedCampers: repinned.unplottedCampers,
  };
}

/** True when season normalize changed stored stops or unplotted (ghost riders removed). */
export function transportBoardSeasonSyncChanged(
  before: TransportBoardPayload,
  after: TransportBoardPayload,
): boolean {
  if (JSON.stringify(before.coreStops) !== JSON.stringify(after.coreStops)) return true;
  const unplottedKey = (p: TransportBoardPayload) =>
    p.unplottedCampers
      .map((c) =>
        [
          c.name.trim().toLowerCase(),
          (c.address || "").trim().toLowerCase(),
          Number(c.lat).toFixed(5),
          Number(c.lng).toFixed(5),
        ].join("\t"),
      )
      .sort()
      .join("\0");
  return unplottedKey(before) !== unplottedKey(after);
}

/** Remove leftover empty stops after some campers are assigned. Keep a fresh template intact. */
export function pruneEmptyPassengerStops(
  coreStops: Record<number, TransportRouteStop[]>,
  campAddress: string = CAMP_LOCATION.address,
): Record<number, TransportRouteStop[]> {
  const hasAssignedRiders = Object.values(coreStops).some((stops) =>
    (stops ?? []).some((stop) => riderNamesFromStop(stop).length > 0),
  );
  if (!hasAssignedRiders) return coreStops;

  const normCamp = campAddress.trim().toLowerCase();
  const out: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(coreStops)) {
    out[Number(routeId)] = (stops ?? []).filter((stop) => {
      if (stop.address.trim().toLowerCase() === normCamp) return true;
      if (isCounselorPickupStop(stop) || isStaffPassengerStop(stop)) return true;
      return riderNamesFromStop(stop).length > 0;
    });
  }
  return out;
}

/** Strip prior-season / MapPoint ghost riders; keep open stops (no names). */
export function pruneCoreStopsToSeasonRoster(
  coreStops: Record<number, TransportRouteStop[]>,
  enrolledNames: Set<string>,
): Record<number, TransportRouteStop[]> {
  const out: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(coreStops)) {
    out[Number(routeId)] = (stops ?? []).map((stop) => {
      if (isCounselorPickupStop(stop) || isStaffPassengerStop(stop)) return stop;
      const riders = riderNamesFromStop(stop).filter((name) => enrolledNames.has(normName(name)));
      if (riders.length === 0) {
        return {
          ...stop,
          camperNames: [],
          passengers: 0,
          name: stop.address.split(",")[0]?.trim() || stop.name,
        };
      }
      return {
        ...stop,
        camperNames: riders,
        passengers: riders.length,
        name: riders[0] ?? stop.name,
      };
    });
  }
  return out;
}

/** Strip unconfigured routes before persisting (2027+ safety). */
export function prepareBoardForPersist(
  payload: TransportBoardPayload,
  season: string,
): TransportBoardPayload {
  const hasStops = countTransportBoardStops(payload.coreStops) > 0 && payload.routeMeta.length > 0;
  const hasConfiguredRoutes = payload.routesConfigured === true && payload.routeMeta.length > 0;
  const hasRoutes = hasStops || hasConfiguredRoutes;

  if (!hasRoutes) {
    return {
      ...payload,
      routesConfigured: undefined,
      routesSeason: undefined,
      routesSource: undefined,
    };
  }

  if (season !== "2026" && !payload.routesConfigured) {
    return {
      ...payload,
      coreStops: {},
      routeMeta: [],
      routesConfigured: undefined,
      routesSeason: undefined,
      routesSource: undefined,
    };
  }

  return {
    ...payload,
    routesSeason: payload.routesConfigured ? season : payload.routesSeason,
  };
}

/** @deprecated Use prepareBoardForPersist */
export const markBoardRoutesForSeason = prepareBoardForPersist;

export function stableUnplottedId(seed: string, fallback: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h << 5) - h + seed.charCodeAt(i);
    h |= 0;
  }
  const n = Math.abs(h);
  return n > 0 ? n : fallback;
}

const TRANSPORT_ROSTER_PAGE_SIZE = 1000;

export async function loadEnrolledCampersForTransport(
  supabase: SupabaseClient,
  companyId: string,
  season: string,
): Promise<TransportEnrolledCamper[]> {
  const rows: Record<string, unknown>[] = [];
  let from = 0;

  for (;;) {
    const to = from + TRANSPORT_ROSTER_PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from("children")
      .select("id, person_id, name, age, date_of_birth, session, grade, group_name, home_address")
      .eq("company_id", companyId)
      .eq("season", season)
      .neq("status", "inactive")
      .order("name")
      .range(from, to);

    if (error) {
      console.error("[Transport] Load enrolled campers failed:", error.message);
      return [];
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < TRANSPORT_ROSTER_PAGE_SIZE) break;
    from += TRANSPORT_ROSTER_PAGE_SIZE;
  }

  const enrolled = rows.map((row) => ({
    id: row.id as string,
    personId: (row.person_id as string | null) ?? null,
    name: (row.name as string)?.trim() ?? "",
    age: resolvePersonAge(row.date_of_birth, row.age),
    session: row.session as string | null,
    grade: row.grade as string | null,
    groupName: row.group_name as string | null,
    homeAddress: (row.home_address as string | null)?.trim() || null,
  })).filter((c) => c.name);

  return enrichEnrolledHomeAddresses(supabase, companyId, season, enrolled);
}

/** Fill blank home_address from prior seasons (same person_id). */
async function enrichEnrolledHomeAddresses(
  supabase: SupabaseClient,
  companyId: string,
  season: string,
  enrolled: TransportEnrolledCamper[],
): Promise<TransportEnrolledCamper[]> {
  const missingPersonIds = [
    ...new Set(
      enrolled
        .filter((c) => !c.homeAddress && c.personId)
        .map((c) => c.personId as string),
    ),
  ];
  if (missingPersonIds.length === 0) return enrolled;

  const { data: historical } = await supabase
    .from("children")
    .select("person_id, home_address, season")
    .eq("company_id", companyId)
    .in("person_id", missingPersonIds)
    .neq("season", season)
    .order("season", { ascending: false });

  const addressByPerson = new Map<string, string>();
  for (const row of historical ?? []) {
    const personId = row.person_id as string | null;
    const address = (row.home_address as string | null)?.trim();
    if (personId && address && !addressByPerson.has(personId)) {
      addressByPerson.set(personId, address);
    }
  }

  let enriched = enrolled.map((camper) => {
    if (camper.homeAddress || !camper.personId) return camper;
    const fallback = addressByPerson.get(camper.personId);
    return fallback ? { ...camper, homeAddress: fallback } : camper;
  });

  if (enriched.some((c) => !c.homeAddress)) {
    enriched = await enrichHomeAddressesFromOtherSeasonsByName(
      supabase,
      companyId,
      season,
      enriched,
    );
  }

  return enriched;
}

/** When person_id is missing, use the newest other-season row with the same camper name. */
async function enrichHomeAddressesFromOtherSeasonsByName(
  supabase: SupabaseClient,
  companyId: string,
  season: string,
  enrolled: TransportEnrolledCamper[],
): Promise<TransportEnrolledCamper[]> {
  const needsName = enrolled.filter((c) => !c.homeAddress);
  if (needsName.length === 0) return enrolled;

  const { data: historical, error } = await supabase
    .from("children")
    .select("name, home_address, season")
    .eq("company_id", companyId)
    .neq("season", season)
    .not("home_address", "is", null)
    .order("season", { ascending: false });

  if (error) {
    console.warn("[Transport] Name-based address enrich failed:", error.message);
    return enrolled;
  }

  const addressByNormName = new Map<string, string>();
  for (const row of historical ?? []) {
    const name = (row.name as string)?.trim();
    const address = (row.home_address as string | null)?.trim();
    if (!name || !address) continue;
    const key = normName(name);
    if (!addressByNormName.has(key)) addressByNormName.set(key, address);
  }

  if (addressByNormName.size === 0) return enrolled;

  return enrolled.map((camper) => {
    if (camper.homeAddress) return camper;
    const fallback = addressByNormName.get(normName(camper.name));
    return fallback ? { ...camper, homeAddress: fallback } : camper;
  });
}

function lookupAddressHint(
  hints: Map<string, { address: string; lat: number; lng: number }> | undefined,
  camperName: string,
): { address: string; lat: number; lng: number } | undefined {
  if (!hints?.size) return undefined;
  for (const key of rosterNameLookupKeys(camperName)) {
    const hit = hints.get(normCamperNameKey(key));
    if (hit?.address?.trim()) return hit;
  }
  return hints.get(normCamperNameKey(camperName));
}

/** MapPoint / route-reference hint vs CampMinder — use hint when they disagree (stale CM household). */
function resolveTransportHomeAddress(
  camperName: string,
  homeAddress: string | null | undefined,
  addressHints?: Map<string, { address: string; lat: number; lng: number }>,
  personId?: string | null,
  useNorthShoreOverrides = false,
): string {
  const personKey = personId?.trim();
  if (useNorthShoreOverrides && personKey && TRANSPORT_ADDRESS_OVERRIDE_BY_PERSON_ID[personKey]) {
    return TRANSPORT_ADDRESS_OVERRIDE_BY_PERSON_ID[personKey];
  }

  const fromRow = homeAddress?.trim() || "";
  const hint = lookupAddressHint(addressHints, camperName);
  const hintAddress = hint?.address?.trim() || "";
  if (hintAddress && fromRow && normAddressCompareKey(hintAddress) !== normAddressCompareKey(fromRow)) {
    return sanitizeTransportGeocodeAddress(hintAddress) || hintAddress;
  }
  const chosen = fromRow || hintAddress;
  return sanitizeTransportGeocodeAddress(chosen) || chosen;
}

/** Warehouse geocode can drift. The MapPoint street coordinate wins whenever both exist. */
export function mergeAddressHintsPreferringBundledMappoint(
  warehouse: Map<string, AddressHint>,
  bundled: Map<string, AddressHint>,
): Map<string, AddressHint> {
  const merged = new Map<string, AddressHint>(warehouse);
  for (const [key, bundledValue] of bundled) {
    const pin = resolveBundledGeocodeResult(bundledValue.address);
    merged.set(key, {
      address: bundledValue.address,
      lat: pin?.lat ?? bundledValue.lat,
      lng: pin?.lng ?? bundledValue.lng,
    });
  }
  for (const [key, existing] of merged) {
    if (bundled.has(key)) continue;
    const pin = resolveBundledGeocodeResult(existing.address);
    if (!pin) continue;
    merged.set(key, { ...existing, lat: pin.lat, lng: pin.lng });
  }
  return merged;
}

function buildAddressByNameForBoardFix(
  enrolled: TransportEnrolledCamper[],
  addressHints?: Map<string, { address: string; lat: number; lng: number }>,
  useNorthShoreOverrides = false,
): Map<string, string> {
  const addressByName = new Map<string, string>();
  for (const camper of enrolled) {
    const resolved = resolveTransportHomeAddress(
      camper.name,
      camper.homeAddress,
      addressHints,
      camper.personId,
      useNorthShoreOverrides,
    );
    if (resolved) addressByName.set(normName(camper.name), resolved);
  }
  return addressByName;
}

const normAddressKey = (address: string) => address.trim().toLowerCase();

function addressForGeocode(address: string): string {
  return sanitizeTransportGeocodeAddress(address) || address.trim();
}

function pinNeedsGeocode(address: string, lat: number, lng: number): boolean {
  if (!address.trim()) return false;
  if (!isValidRouteCoordinate(lat, lng) || isMalformedTransportGeocodeAddress(address)) return true;
  return isSuspiciousStreetSuffixAddress(address) && !resolveBundledGeocodeResult(address);
}

function geocodeResultForAddress(
  resultsByAddress: Map<string, { lat: number; lng: number; address?: string }>,
  address: string,
): { lat: number; lng: number; address?: string } | undefined {
  const raw = resultsByAddress.get(normAddressKey(address));
  if (raw) return raw;
  const clean = addressForGeocode(address);
  if (normAddressKey(clean) === normAddressKey(address)) return undefined;
  return resultsByAddress.get(normAddressKey(clean));
}

/** Unique addresses on the board that still need lat/lng before map plotting. */
export function collectTransportAddressesNeedingGeocode(
  unplotted: TransportUnplottedCamper[],
  coreStops: Record<number, TransportRouteStop[]>,
  campAddress: string,
): string[] {
  const addresses = new Set<string>();

  for (const camper of unplotted) {
    const address = camper.address?.trim();
    if (address && pinNeedsGeocode(address, camper.lat, camper.lng)) {
      addresses.add(addressForGeocode(address));
    }
  }

  for (const stops of Object.values(coreStops)) {
    for (const stop of stops ?? []) {
      const address = stop.address?.trim();
      if (
        address
        && address !== campAddress
        && pinNeedsGeocode(address, stop.lat, stop.lng)
      ) {
        addresses.add(addressForGeocode(address));
      }
    }
  }

  return [...addresses];
}

export function applyGeocodeResultsToTransportBoard(
  unplotted: TransportUnplottedCamper[],
  coreStops: Record<number, TransportRouteStop[]>,
  resultsByAddress: Map<string, { lat: number; lng: number; address?: string }>,
  campAddress: string,
): {
  unplotted: TransportUnplottedCamper[];
  coreStops: Record<number, TransportRouteStop[]>;
  updatedCount: number;
} {
  let updatedCount = 0;

  const nextUnplotted = unplotted.map((camper) => {
    const geo = geocodeResultForAddress(resultsByAddress, camper.address);
    if (!geo) return camper;
    const nextAddress = geo.address || addressForGeocode(camper.address);
    const addressChanged = normAddressKey(nextAddress) !== normAddressKey(camper.address);
    const coordsChanged =
      Math.abs(geo.lat - camper.lat) > 0.0002 || Math.abs(geo.lng - camper.lng) > 0.0002;
    const malformed = isMalformedTransportGeocodeAddress(camper.address);
    if (!addressChanged && !coordsChanged && !malformed) return camper;
    updatedCount += 1;
    return {
      ...camper,
      address: nextAddress,
      lat: geo.lat,
      lng: geo.lng,
    };
  });

  const nextCoreStops: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(coreStops)) {
    nextCoreStops[Number(routeId)] = (stops ?? []).map((stop) => {
      const geo = geocodeResultForAddress(resultsByAddress, stop.address);
      if (!geo || stop.address === campAddress) return stop;
      const nextAddress = geo.address || addressForGeocode(stop.address);
      const addressChanged = normAddressKey(nextAddress) !== normAddressKey(stop.address);
      const coordsChanged =
        Math.abs(geo.lat - stop.lat) > 0.0002 || Math.abs(geo.lng - stop.lng) > 0.0002;
      const malformed = isMalformedTransportGeocodeAddress(stop.address);
      if (!addressChanged && !coordsChanged && !malformed) return stop;
      updatedCount += 1;
      return {
        ...stop,
        address: nextAddress,
        lat: geo.lat,
        lng: geo.lng,
      };
    });
  }

  return {
    unplotted: nextUnplotted,
    coreStops: nextCoreStops,
    updatedCount,
  };
}

const normAddressCompareKey = (address: string) =>
  address.trim().toLowerCase().replace(/\s+/g, " ");

function stopLabelForRiders(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  return `${names[0]} +${names.length - 1}`;
}

function buildRouteStopForRiders(
  template: TransportRouteStop,
  names: string[],
  address: string,
): TransportRouteStop {
  const addressChanged =
    normAddressCompareKey(address) !== normAddressCompareKey(template.address || "");
  const bundled = resolveBundledGeocodeResult(address);
  let lat = template.lat;
  let lng = template.lng;
  if (bundled) {
    lat = bundled.lat;
    lng = bundled.lng;
  } else if (addressChanged && !isValidRouteCoordinate(lat, lng)) {
    lat = 0;
    lng = 0;
  }

  if (names.length === 0) {
    return {
      ...template,
      address,
      lat,
      lng,
    };
  }

  return {
    ...template,
    address,
    lat,
    lng,
    camperNames: names,
    passengers: names.length,
    name: stopLabelForRiders(names),
  };
}

/** Split shared stops when riders have different CampMinder home addresses. */
function fixRouteStopAddressesFromEnrollment(
  stop: TransportRouteStop,
  addressByName: Map<string, string>,
): { stops: TransportRouteStop[]; fixedStopCount: number; splitFromOne: boolean } {
  if (isStaffPassengerStop(stop) || isCounselorPickupStop(stop)) {
    return { stops: [stop], fixedStopCount: 0, splitFromOne: false };
  }
  const names = riderNamesFromStop(stop);
  if (names.length === 0) {
    return { stops: [stop], fixedStopCount: 0, splitFromOne: false };
  }

  const stopKey = normAddressCompareKey(stop.address || "");
  const byAddress = new Map<string, { address: string; names: string[] }>();
  const noEnrollment: string[] = [];

  for (const rawName of names) {
    const correct = addressByName.get(normName(rawName));
    if (!correct) {
      noEnrollment.push(rawName);
      continue;
    }
    const key = normAddressCompareKey(correct);
    const bucket = byAddress.get(key);
    if (bucket) bucket.names.push(rawName);
    else byAddress.set(key, { address: correct, names: [rawName] });
  }

  if (byAddress.size === 0) {
    return { stops: [stop], fixedStopCount: 0, splitFromOne: false };
  }

  if (byAddress.size === 1 && noEnrollment.length === 0 && names.length === 1) {
    const only = [...byAddress.values()][0];
    if (normAddressCompareKey(only.address) === stopKey) {
      return { stops: [stop], fixedStopCount: 0, splitFromOne: false };
    }
    return {
      stops: [buildRouteStopForRiders(stop, only.names, only.address)],
      fixedStopCount: 1,
      splitFromOne: false,
    };
  }

  const out: TransportRouteStop[] = [];
  let fixedStopCount = 0;
  for (const { address, names: groupNames } of byAddress.values()) {
    if (normAddressCompareKey(address) !== stopKey) fixedStopCount += groupNames.length;
    out.push(buildRouteStopForRiders(stop, groupNames, address));
  }
  const splitFromOne = out.length > 1;
  if (splitFromOne && fixedStopCount === 0) {
    fixedStopCount = names.filter((n) => {
      const correct = addressByName.get(normName(n));
      return correct && normAddressCompareKey(correct) !== stopKey;
    }).length;
  }

  return { stops: out, fixedStopCount, splitFromOne };
}

/** Replace stale route/unplotted addresses with children.home_address (CampMinder). */
export function fixBoardAddressesFromEnrollment(options: {
  enrolled: TransportEnrolledCamper[];
  coreStops: Record<number, TransportRouteStop[]>;
  unplottedCampers: TransportUnplottedCamper[];
  addressHints?: Map<string, { address: string; lat: number; lng: number }>;
  useBundledMappoint?: boolean;
}): {
  coreStops: Record<number, TransportRouteStop[]>;
  unplottedCampers: TransportUnplottedCamper[];
  fixedStopCount: number;
  fixedUnplottedCount: number;
  splitStopCount: number;
} {
  const useBundledMappoint = options.useBundledMappoint !== false;
  const addressByName = buildAddressByNameForBoardFix(
    options.enrolled,
    options.addressHints,
    useBundledMappoint,
  );

  let fixedStopCount = 0;
  let splitStopCount = 0;
  const coreStops: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(options.coreStops)) {
    const expanded: TransportRouteStop[] = [];
    for (const stop of stops ?? []) {
      const fixed = fixRouteStopAddressesFromEnrollment(stop, addressByName);
      fixedStopCount += fixed.fixedStopCount;
      if (fixed.splitFromOne) splitStopCount += 1;
      expanded.push(...fixed.stops);
    }
    coreStops[Number(routeId)] = consolidateRouteStopsByAddress(expanded);
  }

  let fixedUnplottedCount = 0;
  const unplottedCampers = options.unplottedCampers.map((camper) => {
    const correct = addressByName.get(normName(camper.name));
    if (!correct || normAddressCompareKey(correct) === normAddressCompareKey(camper.address || "")) {
      return camper;
    }
    fixedUnplottedCount += 1;
    const bundled = useBundledMappoint ? resolveBundledGeocodeResult(correct) : null;
    return {
      ...camper,
      address: correct,
      lat: bundled?.lat ?? 0,
      lng: bundled?.lng ?? 0,
    };
  });

  const coreWithCoords = backfillRouteStopCoordinates(coreStops);
  const unplottedWithCoords = unplottedCampers.map((camper) => backfillUnplottedCoordinates(camper));

  return {
    coreStops: coreWithCoords,
    unplottedCampers: unplottedWithCoords,
    fixedStopCount,
    fixedUnplottedCount,
    splitStopCount,
  };
}

function rewriteBoardPoint<T extends { address?: string; lat: number; lng: number }>(
  point: T,
  useBundledMappoint: boolean,
): { point: T; rewritten: boolean } {
  const raw = point.address?.trim() || "";
  if (!raw) return { point, rewritten: false };
  const address = sanitizeTransportGeocodeAddress(raw) || raw;
  const malformed = isMalformedTransportGeocodeAddress(raw);
  const addressChanged = normAddressCompareKey(address) !== normAddressCompareKey(raw);
  if (!addressChanged && !malformed) {
    return address === point.address ? { point, rewritten: false } : { point: { ...point, address }, rewritten: false };
  }
  const bundled = useBundledMappoint ? resolveBundledGeocodeResult(address) : null;
  return {
    point: {
      ...point,
      address,
      lat: bundled?.lat ?? (malformed ? 0 : point.lat),
      lng: bundled?.lng ?? (malformed ? 0 : point.lng),
    },
    rewritten: true,
  };
}

/** Clean ZIP-in-city CampMinder addresses and drop pins that were geocoded from the broken string. */
export function sanitizeTransportBoardPins(options: {
  coreStops: Record<number, TransportRouteStop[]>;
  unplottedCampers: TransportUnplottedCamper[];
  useBundledMappoint?: boolean;
}): {
  coreStops: Record<number, TransportRouteStop[]>;
  unplottedCampers: TransportUnplottedCamper[];
  rewrittenCount: number;
} {
  const useBundledMappoint = options.useBundledMappoint !== false;
  let rewrittenCount = 0;
  const coreStops: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(options.coreStops)) {
    coreStops[Number(routeId)] = (stops ?? []).map((stop) => {
      const next = rewriteBoardPoint(stop, useBundledMappoint);
      if (next.rewritten) rewrittenCount += 1;
      return next.point;
    });
  }
  const unplottedCampers = options.unplottedCampers.map((camper) => {
    const next = rewriteBoardPoint(camper, useBundledMappoint);
    if (next.rewritten) rewrittenCount += 1;
    return next.point;
  });
  return { coreStops, unplottedCampers, rewrittenCount };
}

function backfillUnplottedCoordinates(
  camper: TransportUnplottedCamper,
  useBundledMappoint = true,
): TransportUnplottedCamper {
  if (!useBundledMappoint) return camper;
  const snapped = snapToBundledGeocode(camper.address || "", camper.lat, camper.lng);
  if (snapped.lat === camper.lat && snapped.lng === camper.lng) return camper;
  return { ...camper, lat: snapped.lat, lng: snapped.lng };
}

/** Re-pin every stop/unplotted camper from its street address (MapPoint first). */
export function repinTransportBoardCoordinates(options: {
  coreStops: Record<number, TransportRouteStop[]>;
  unplottedCampers: TransportUnplottedCamper[];
  useBundledMappoint?: boolean;
}): {
  coreStops: Record<number, TransportRouteStop[]>;
  unplottedCampers: TransportUnplottedCamper[];
  movedCount: number;
} {
  const useBundledMappoint = options.useBundledMappoint !== false;
  let movedCount = 0;
  const coreStops: Record<number, TransportRouteStop[]> = {};
  for (const [routeId, stops] of Object.entries(options.coreStops)) {
    coreStops[Number(routeId)] = (stops ?? []).map((stop) => {
      if (!useBundledMappoint || isStaffPassengerStop(stop) || isCounselorPickupStop(stop)) return stop;
      const snapped = snapToBundledGeocode(stop.address || "", stop.lat, stop.lng);
      if (snapped.lat === stop.lat && snapped.lng === stop.lng) return stop;
      movedCount += 1;
      return { ...stop, lat: snapped.lat, lng: snapped.lng };
    });
  }
  const unplottedCampers = options.unplottedCampers.map((camper) => {
    const next = backfillUnplottedCoordinates(camper, useBundledMappoint);
    if (next.lat !== camper.lat || next.lng !== camper.lng) movedCount += 1;
    return next;
  });
  return { coreStops, unplottedCampers, movedCount };
}

/** Snap route-stop pins to bundled MapPoint geocodes, including saved-but-wrong coords. */
export function backfillRouteStopCoordinates(
  coreStops: Record<number, TransportRouteStop[]>,
): Record<number, TransportRouteStop[]> {
  return repinTransportBoardCoordinates({ coreStops, unplottedCampers: [] }).coreStops;
}

/** Names currently assigned to any route stop. */
export function camperNamesOnBoard(coreStops: Record<number, TransportRouteStop[]>): Set<string> {
  const names = new Set<string>();
  for (const stops of Object.values(coreStops)) {
    for (const stop of stops ?? []) {
      if (isCounselorPickupStop(stop) || isStaffPassengerStop(stop)) continue;
      for (const n of stop.camperNames?.length ? stop.camperNames : [stop.name]) {
        if (n.trim()) names.add(normName(n));
      }
    }
  }
  return names;
}

type AddressHint = { address: string; lat: number; lng: number };

function registerMappointAddressHint(
  hints: Map<string, AddressHint>,
  rawName: string,
  address: string,
) {
  const trimmedAddress = address.trim();
  if (!trimmedAddress) return;
  const geo = resolveBundledGeocodeResult(trimmedAddress);
  for (const expanded of expandMappointCamperNames(rawName)) {
    const key = normCamperNameKey(expanded);
    if (!key || hints.has(key)) continue;
    hints.set(key, {
      address: trimmedAddress,
      lat: geo?.lat ?? 0,
      lng: geo?.lng ?? 0,
    });
  }
}

/** Load camper→address hints from warehouse (falls back to bundled 2026 CSV). */
export async function loadHistoricalAddressHints(
  supabase: SupabaseClient,
  companyId: string,
  referenceSeason = "2026",
): Promise<Map<string, AddressHint>> {
  const slug = await fetchCompanySlug(supabase, companyId);
  if (isSandboxTransportSlug(slug) || !usesNorthShoreMappoint(slug)) {
    if (!usesNorthShoreMappoint(slug) && !isSandboxTransportSlug(slug)) {
      const importRecord = await loadRouteReferenceImport(supabase, companyId, referenceSeason);
      if (!importRecord) return new Map();
      const priors = await loadCamperRoutingPriors(supabase, companyId, {
        referenceSeason,
        direction: "AM",
      });
      if (!priors.length) return new Map();
      const warehouse = new Map<string, AddressHint>();
      for (const [key, value] of buildAddressHintsFromPriors(priors)) {
        warehouse.set(key, { address: value.address, lat: value.lat, lng: value.lng });
      }
      return warehouse;
    }
    return new Map();
  }

  const bundled = buildMappoint2026AddressHints();
  const importRecord = await loadRouteReferenceImport(supabase, companyId, referenceSeason);
  if (!importRecord) return bundled;

  const priors = await loadCamperRoutingPriors(supabase, companyId, {
    referenceSeason,
    direction: "AM",
  });
  if (!priors.length) return bundled;

  const warehouse = new Map<string, AddressHint>();
  for (const [key, value] of buildAddressHintsFromPriors(priors)) {
    warehouse.set(key, { address: value.address, lat: value.lat, lng: value.lng });
  }
  return mergeAddressHintsPreferringBundledMappoint(warehouse, bundled);
}

/** Build address hints from 2026 MapPoint routes + addresses CSV (historical learning). */
export function buildMappoint2026AddressHints(): Map<string, AddressHint> {
  const hints = new Map<string, AddressHint>();

  const routes = parseMappointRoutesCsv(getBundledMappointRoutesCsv2026(), { direction: "AM" });
  for (const route of routes) {
    for (const stop of route.stops) {
      for (const camperName of stop.camperNames) {
        registerMappointAddressHint(hints, camperName, stop.address);
      }
    }
  }

  for (const row of parseMappointAddressesCsv(getBundledMappointAddressesCsv2026())) {
    registerMappointAddressHint(hints, row.name, row.address);
  }

  return hints;
}

export function buildUnplottedFromEnrollment(options: {
  enrolled: TransportEnrolledCamper[];
  coreStops: Record<number, TransportRouteStop[]>;
  existingUnplotted?: TransportUnplottedCamper[];
  addressHints?: Map<string, { address: string; lat: number; lng: number }>;
  useBundledMappoint?: boolean;
}): TransportUnplottedCamper[] {
  const { enrolled, coreStops, existingUnplotted = [], addressHints } = options;
  const useBundledMappoint = options.useBundledMappoint !== false;
  const onBoard = camperNamesOnBoard(coreStops);
  const existingByName = new Map(existingUnplotted.map((c) => [normName(c.name), c]));

  const out: TransportUnplottedCamper[] = [];
  enrolled.forEach((child, index) => {
    const key = normName(child.name);
    if (onBoard.has(key)) return;

    const resolvedAge = child.age ?? null;
    const kept = existingByName.get(key);
    const hint = lookupAddressHint(addressHints, child.name);
    const syncedAddress = resolveTransportHomeAddress(
      child.name,
      child.homeAddress,
      addressHints,
      child.personId,
      useBundledMappoint,
    );
    if (kept) {
      const rawAddress = syncedAddress || kept.address?.trim() || hint?.address || "";
      const address = sanitizeTransportGeocodeAddress(rawAddress) || rawAddress;
      const addressChanged =
        normAddressCompareKey(address) !== normAddressCompareKey(kept.address || "");
      const malformed = isMalformedTransportGeocodeAddress(kept.address || "")
        || isMalformedTransportGeocodeAddress(rawAddress);
      const bundled = address && useBundledMappoint ? resolveBundledGeocodeResult(address) : null;
      let lat = kept.lat;
      let lng = kept.lng;
      if (bundled) {
        lat = bundled.lat;
        lng = bundled.lng;
      } else if (addressChanged || malformed) {
        lat = 0;
        lng = 0;
      } else if (useBundledMappoint) {
        const snapped = snapToBundledGeocode(address, lat, lng);
        lat = snapped.lat;
        lng = snapped.lng;
      }
      out.push({
        ...kept,
        address,
        lat,
        lng,
        age: resolvedAge ?? kept.age,
        session: child.session ?? child.grade ?? kept.session,
      });
      return;
    }

    const address =
      sanitizeTransportGeocodeAddress(syncedAddress || hint?.address?.trim() || "")
      || syncedAddress
      || hint?.address?.trim()
      || "";
    const bundled = address && useBundledMappoint ? resolveBundledGeocodeResult(address) : null;
    out.push({
      id: stableUnplottedId(child.id, index + 1),
      name: child.name,
      address,
      lat: bundled?.lat ?? hint?.lat ?? 0,
      lng: bundled?.lng ?? hint?.lng ?? 0,
      age: resolvedAge ?? 10,
      session: child.session ?? child.grade ?? "",
    });
  });

  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Stops-only route template from 2026 MapPoint — no camper names on routes. */
export function build2026MappointRouteTemplate(routeColors: string[]): {
  coreStops: Record<number, TransportRouteStop[]>;
  routeMeta: TransportRouteMeta[];
} {
  const routes = parseMappointRoutesCsv(getBundledMappointRoutesCsv2026(), { direction: "AM" });
  return buildRouteTemplateFromParsedRoutes(routes, routeColors);
}

export function buildRouteTemplateFromParsedRoutes(
  routes: ParsedMappointRoute[],
  routeColors: string[],
): {
  coreStops: Record<number, TransportRouteStop[]>;
  routeMeta: TransportRouteMeta[];
} {
  const coreStops: Record<number, TransportRouteStop[]> = {};
  const routeMeta: TransportRouteMeta[] = [];

  for (const route of routes) {
    const stops: TransportRouteStop[] = [];
    for (const stop of route.stops) {
      const geo = resolveBundledGeocodeResult(stop.address);
      if (!geo) continue;
      stops.push({
        name: stop.label,
        address: stop.address,
        lat: geo.lat,
        lng: geo.lng,
        pickupTime: "",
        passengers: 0,
        camperNames: [],
      });
    }
    if (!stops.length) continue;

    coreStops[route.busNumber] = stops;
    routeMeta.push({
      id: route.busNumber,
      name: `${route.routeName} · Bus ${route.busNumber}`,
      bus: route.busCounselor
        ? `Bus ${route.busNumber} (${route.busCounselor})`
        : `Bus ${route.busNumber}`,
      departure: "7:00 AM",
      status: "Confirmed",
      color: routeColors[(route.busNumber - 1) % routeColors.length],
      capacity: 22,
    });
  }

  return { coreStops, routeMeta };
}

/** Load a prior season board and strip camper assignments (stops-only template). */
export async function loadStopsOnlyTemplateFromSeason(
  supabase: SupabaseClient,
  companyId: string,
  fromSeason: string,
  routeColors: string[],
): Promise<{ coreStops: Record<number, TransportRouteStop[]>; routeMeta: TransportRouteMeta[] } | null> {
  const { data, error } = await supabase
    .from("transport_boards")
    .select("data")
    .eq("company_id", companyId)
    .eq("season", fromSeason)
    .maybeSingle();

  if (error || !data?.data || typeof data.data !== "object") return null;

  const saved = data.data as {
    coreStops?: Record<number, TransportRouteStop[]>;
    routeMeta?: TransportRouteMeta[];
  };

  if (!saved.coreStops || !saved.routeMeta?.length) return null;

  const coreStops: Record<number, TransportRouteStop[]> = {};
  for (const [k, stops] of Object.entries(saved.coreStops)) {
    coreStops[Number(k)] = (stops as TransportRouteStop[]).map((s) => ({
      ...s,
      name: s.address.split(",")[0]?.trim() || s.name,
      passengers: 0,
      camperNames: [],
    }));
  }

  const routeMeta = saved.routeMeta.map((r, i) => ({
    ...r,
    id: Number(r.id),
    color: r.color || routeColors[i % routeColors.length],
  }));

  return { coreStops, routeMeta };
}
