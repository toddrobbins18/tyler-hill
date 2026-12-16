import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Pencil, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchRoadGeometriesForRoutes,
  readCachedRoadPath,
  routeGeometryCacheKey,
  type LatLng,
} from "@/lib/transportRouteGeometry";
import { isValidRouteCoordinate } from "@/lib/transportStopTimes";
import { stopRiderNames } from "@/lib/transportWeekView";
import {
  BUS_COUNSELOR_STOP_LABEL,
  STAFF_PASSENGER_COLOR,
  STAFF_PASSENGER_STOP_LABEL,
  isCounselorPickupStop,
  isStaffPassengerStop,
  staffPassengerStopTitle,
} from "@/lib/transportCounselorPickup";
import { campersInsideLasso } from "@/lib/transportMapLasso";

interface RouteStop {
  name: string;
  address: string;
  lat: number;
  lng: number;
  pickupTime: string;
  passengers: number;
  camperNames?: string[];
  stopRole?: "counselor";
}

interface MapRoute {
  id: number;
  name: string;
  bus: string;
  color: string;
  stops: RouteStop[];
}

interface UnplottedCamper {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  age: number;
  session: string;
}

interface TransportRouteMapProps {
  routes: MapRoute[];
  allRoutes?: MapRoute[];
  unplottedCampers?: UnplottedCamper[];
  /** Camp address — excluded from stop numbering; shown as "C" marker. */
  campAddress?: string;
  /** When false, map container may be hidden behind a loading overlay — refresh size when true. */
  layoutReady?: boolean;
  onMoveStop?: (fromRouteId: number, stopIndex: number, toRouteId: number) => void;
  onRemoveStop?: (routeId: number, stopIndex: number) => void;
  onAssignCamper?: (camperId: number, routeId: number) => void;
  onAssignCampers?: (camperIds: number[], routeId: number) => void;
  onRequestNewRouteForCampers?: (camperIds: number[]) => void;
  /** Move the map to this pin. Change `key` to focus again. */
  focusPoint?: { lat: number; lng: number; key: string } | null;
}

declare global {
  interface Window {
    __transportMapMoveStop?: (fromRouteId: number, stopIndex: number, toRouteId: number) => void;
    __transportMapRemoveStop?: (routeId: number, stopIndex: number) => void;
    __transportMapAssignCamper?: (camperId: number, routeId: number) => void;
  }
}

const UNPLOTTED_COLOR = "#8b5cf6";
const FADED_COLOR = "#9ca3af";

const normAddr = (a: string) => a.toLowerCase().replace(/[.,#]/g, " ").replace(/\s+/g, " ").trim();

const isCampStop = (stop: RouteStop, campAddress?: string) =>
  !!campAddress && normAddr(stop.address) === normAddr(campAddress);

const routeCoordinates = (route: MapRoute, campAddress?: string) =>
  route.stops.reduce<[number, number][]>((coords, stop) => {
    if (!isValidRouteCoordinate(stop.lat, stop.lng)) return coords;
    if (isCampStop(stop, campAddress)) return coords;
    const next: [number, number] = [stop.lng, stop.lat];
    const prev = coords[coords.length - 1];
    if (!prev || Math.abs(prev[0] - next[0]) > 0.000001 || Math.abs(prev[1] - next[1]) > 0.000001) {
      coords.push(next);
    }
    return coords;
  }, []);

/** Numbered circle for route stops; C = camp, S = counselor. Empty stops use a ring style. */
const createStopIcon = (
  color: string,
  label: string,
  opacity = 1,
  empty = false,
) => {
  const size = label.length >= 2 ? 24 : 22;
  const fontSize = label.length >= 2 ? 9 : 10;
  const half = size / 2;
  const fill = empty ? "white" : color;
  const textColor = empty ? color : "white";
  const border = empty ? `2px dashed ${color}` : "2px solid white";
  return L.divIcon({
    html: `<div style="background:${fill};width:${size}px;height:${size}px;border-radius:9999px;border:${border};box-shadow:0 2px 6px rgba(0,0,0,0.35);opacity:${opacity};display:flex;align-items:center;justify-content:center;color:${textColor};font-size:${fontSize}px;font-weight:700;line-height:1;font-family:system-ui,sans-serif;">${label}</div>`,
    className: "",
    iconSize: [size, size],
    iconAnchor: [half, half],
    popupAnchor: [0, -half - 2],
  });
};

const isEmptyRouteStop = (stop: RouteStop) =>
  (stop.passengers ?? 0) === 0 && (!stop.camperNames || stop.camperNames.length === 0);

const createCamperIcon = () =>
  L.divIcon({
    html: `<div style="background:${UNPLOTTED_COLOR};width:16px;height:16px;border-radius:9999px;border:2px solid white;box-shadow:0 0 10px ${UNPLOTTED_COLOR}80,0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
    </div>`,
    className: "",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -12],
  });

interface StopMarkerRef {
  marker: L.Marker;
  label: string;
  empty: boolean;
}

interface RouteLayerRefs {
  polyline?: L.Polyline;
  markers: StopMarkerRef[];
  color: string;
  onRoad?: boolean;
}

export function TransportRouteMap({
  routes,
  allRoutes,
  unplottedCampers = [],
  campAddress,
  layoutReady = true,
  onMoveStop,
  onRemoveStop,
  onAssignCamper,
  onAssignCampers,
  onRequestNewRouteForCampers,
  focusPoint = null,
}: TransportRouteMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLayersRef = useRef<Map<number, RouteLayerRefs>>(new Map());
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [lassoMode, setLassoMode] = useState(false);
  const [lassoHint, setLassoHint] = useState<string | null>(null);
  const [lassoSelection, setLassoSelection] = useState<UnplottedCamper[] | null>(null);
  const [lassoRouteId, setLassoRouteId] = useState("");
  const lassoModeRef = useRef(false);
  const drawingRef = useRef(false);
  const lassoPathRef = useRef<L.LatLng[]>([]);
  const lassoLineRef = useRef<L.Polyline | null>(null);
  const lassoPolyRef = useRef<L.Polygon | null>(null);
  const unplottedCampersRef = useRef(unplottedCampers);
  unplottedCampersRef.current = unplottedCampers;
  lassoModeRef.current = lassoMode;
  /** undefined = loading, null = failed, LatLng[] = road path ready */
  const [roadPaths, setRoadPaths] = useState<Record<number, LatLng[] | null | undefined>>({});
  const roadPathsRef = useRef(roadPaths);
  roadPathsRef.current = roadPaths;
  const routesRef = useRef(routes);
  routesRef.current = routes;
  /** Per-route coord signature — avoids cancelling in-flight fetches when unrelated routes update. */
  const routeCoordSigRef = useRef<Map<number, string>>(new Map());
  const syncAllPolylinesRef = useRef<() => void>(() => {});
  const syncPolylinesScheduledRef = useRef(false);
  const visibleRoutesKey = useMemo(() => routes.map((r) => r.id).join(","), [routes]);
  /** Last routes key we auto-fit to — avoid fitBounds on reorder/optimize (same bus set, same pins). */
  const lastAutoFitRoutesKeyRef = useRef<string | null>(null);
  const lastFocusKeyRef = useRef<string | null>(null);

  const roadFetchSignature = useMemo(
    () =>
      routes
        .map((route) => {
          const coords = routeCoordinates(route, campAddress);
          return `${route.id}:${coords.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(";")}`;
        })
        .join("|"),
    [routes, campAddress],
  );

  const allPoints = useMemo(() => {
    const routePoints = routes.flatMap((r) =>
      r.stops
        .filter((s) => isValidRouteCoordinate(s.lat, s.lng))
        .map((s) => [s.lat, s.lng] as [number, number]),
    );
    const camperPoints = unplottedCampers
      .filter((c) => isValidRouteCoordinate(c.lat, c.lng))
      .map((c) => [c.lat, c.lng] as [number, number]);
    return [...routePoints, ...camperPoints];
  }, [routes, unplottedCampers]);

  const bounds = useMemo(() => allPoints.length > 0 ? L.latLngBounds(allPoints) : null, [allPoints]);

  const onMoveStopRef = useRef(onMoveStop);
  const onRemoveStopRef = useRef(onRemoveStop);
  const onAssignCamperRef = useRef(onAssignCamper);
  onMoveStopRef.current = onMoveStop;
  onRemoveStopRef.current = onRemoveStop;
  onAssignCamperRef.current = onAssignCamper;

  useEffect(() => {
    window.__transportMapMoveStop = (fromRouteId, stopIndex, toRouteId) => {
      onMoveStopRef.current?.(fromRouteId, stopIndex, toRouteId);
    };
    window.__transportMapRemoveStop = (routeId, stopIndex) => {
      onRemoveStopRef.current?.(routeId, stopIndex);
    };
    window.__transportMapAssignCamper = (camperId, routeId) => {
      onAssignCamperRef.current?.(camperId, routeId);
    };
    return () => {
      delete window.__transportMapMoveStop;
      delete window.__transportMapRemoveStop;
      delete window.__transportMapAssignCamper;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || leafletMapRef.current) return;
    const map = L.map(mapRef.current, { zoomControl: false, scrollWheelZoom: true, fadeAnimation: false });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    leafletMapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);
    map.on("click", () => {
      if (lassoModeRef.current) return;
      setSelectedRouteId(null);
    });
    return () => {
      layerGroupRef.current?.clearLayers();
      leafletMapRef.current?.remove();
      layerGroupRef.current = null;
      leafletMapRef.current = null;
      routeLayersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const currentRoutes = routesRef.current;
    if (!currentRoutes.length) {
      routeCoordSigRef.current.clear();
      setRoadPaths({});
      return;
    }

    const visibleIds = new Set(currentRoutes.map((route) => route.id));
    const pendingSigById = new Map<number, string>();
    const needsFetch: { id: number; coords: [number, number][] }[] = [];
    const pathUpdates: Record<number, LatLng[] | null | undefined> = {};

    for (const route of currentRoutes) {
      const coords = routeCoordinates(route, campAddress);
      if (coords.length < 2) {
        routeCoordSigRef.current.delete(route.id);
        continue;
      }

      const sig = coords.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(";");
      pendingSigById.set(route.id, sig);

      if (routeCoordSigRef.current.get(route.id) === sig) continue;

      routeCoordSigRef.current.set(route.id, sig);
      const cacheKey = routeGeometryCacheKey(coords);
      const cached = readCachedRoadPath(cacheKey);
      if (cached) pathUpdates[route.id] = cached;
      else {
        pathUpdates[route.id] = undefined;
        needsFetch.push({ id: route.id, coords });
      }
    }

    for (const id of [...routeCoordSigRef.current.keys()]) {
      if (!visibleIds.has(id)) routeCoordSigRef.current.delete(id);
    }

    if (Object.keys(pathUpdates).length > 0) {
      setRoadPaths((prev) => {
        const next = { ...prev };
        for (const id of Object.keys(next).map(Number)) {
          if (!visibleIds.has(id)) delete next[id];
        }
        for (const [id, path] of Object.entries(pathUpdates)) {
          next[Number(id)] = path;
        }
        return next;
      });
    } else {
      setRoadPaths((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const id of Object.keys(next).map(Number)) {
          if (!visibleIds.has(id)) {
            delete next[id];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }

    if (!needsFetch.length) {
      queueMicrotask(() => syncAllPolylinesRef.current());
      return;
    }

    void (async () => {
      await fetchRoadGeometriesForRoutes(supabase, needsFetch, {
        concurrency: 4,
        onRouteComplete: ({ id, path }) => {
          if (routeCoordSigRef.current.get(id) !== pendingSigById.get(id)) return;
          setRoadPaths((prev) => ({ ...prev, [id]: path }));
          queueMicrotask(() => syncAllPolylinesRef.current());
        },
      });
    })();
  }, [roadFetchSignature]);

  const availableRoutes = allRoutes || routes;

  const attachRoutePolyline = useCallback((
    route: MapRoute,
    path: LatLng[],
    layerGroup: L.LayerGroup,
  ) => {
    const layerRefs = routeLayersRef.current.get(route.id);
    if (!layerRefs || path.length < 2) return;

    const polylineOptions: L.PolylineOptions = {
      color: route.color,
      weight: 5,
      opacity: 0.85,
    };

    layerRefs.onRoad = true;

    if (layerRefs.polyline) {
      layerRefs.polyline.setLatLngs(path);
      layerRefs.polyline.setStyle(polylineOptions);
      return;
    }

    const polyline = L.polyline(path, polylineOptions).addTo(layerGroup);
    polyline.on("click", (e) => {
      L.DomEvent.stopPropagation(e);
      setSelectedRouteId((curr) => (curr === route.id ? null : route.id));
    });
    layerRefs.polyline = polyline;
  }, []);

  const syncAllPolylines = useCallback(() => {
    const layerGroup = layerGroupRef.current;
    if (!layerGroup) return;

    for (const route of routesRef.current) {
      const layerRefs = routeLayersRef.current.get(route.id);
      if (!layerRefs) continue;

      const roadPath = roadPathsRef.current[route.id];
      if (roadPath && roadPath.length > 1) {
        attachRoutePolyline(route, roadPath, layerGroup);
        continue;
      }

      if (layerRefs.polyline) {
        layerGroup.removeLayer(layerRefs.polyline);
        layerRefs.polyline = undefined;
        layerRefs.onRoad = false;
      }
    }
  }, [attachRoutePolyline]);

  syncAllPolylinesRef.current = syncAllPolylines;

  const scheduleSyncPolylines = useCallback(() => {
    if (syncPolylinesScheduledRef.current) return;
    syncPolylinesScheduledRef.current = true;
    requestAnimationFrame(() => {
      syncPolylinesScheduledRef.current = false;
      syncAllPolylinesRef.current();
    });
  }, []);

  // Build/rebuild layers ONLY when underlying data actually changes (NOT on selection change, NOT on parent re-render)
  const buildSignatureRef = useRef<string>("");
  useEffect(() => {
    const map = leafletMapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    // Build a stable signature of everything that affects layer geometry/content.
    const signature = JSON.stringify({
      r: routes.map(r => ({
        id: r.id, name: r.name, bus: r.bus, color: r.color,
        s: r.stops.map(s => [s.lat.toFixed(5), s.lng.toFixed(5), s.name, s.address, s.pickupTime, s.passengers, (s.camperNames || []).join(",")]),
      })),
      ar: (allRoutes || routes).map(r => ({ id: r.id, name: r.name, color: r.color })),
      u: unplottedCampers.map(c => [c.id, c.lat.toFixed(5), c.lng.toFixed(5), c.name, c.address, c.age, c.session]),
    });
    if (signature === buildSignatureRef.current) return;
    buildSignatureRef.current = signature;

    layerGroup.clearLayers();
    routeLayersRef.current.clear();

    const unplottedByAddress = new Map<string, UnplottedCamper[]>();
    unplottedCampers.forEach((camper) => {
      const key = normAddr(camper.address);
      if (!key) return;
      const list = unplottedByAddress.get(key) ?? [];
      list.push(camper);
      unplottedByAddress.set(key, list);
    });

    routes.forEach((route) => {
      const layerRefs: RouteLayerRefs = { markers: [], color: route.color };

      let routeStopNum = 0;
      route.stops.forEach((stop, stopIndex) => {
        if (!isValidRouteCoordinate(stop.lat, stop.lng)) return;
        const isCamp = isCampStop(stop, campAddress);
        const isCounselor = isCounselorPickupStop(stop);
        const isStaff = isStaffPassengerStop(stop);
        if (!isCamp && !isCounselor && !isStaff) routeStopNum += 1;
        const stopLabel = isCamp ? "C" : isCounselor ? BUS_COUNSELOR_STOP_LABEL : isStaff ? STAFF_PASSENGER_STOP_LABEL : String(routeStopNum);
        const otherRoutes = availableRoutes.filter(r => r.id !== route.id);
        const moveOptions = !isCamp && !isCounselor && onMoveStop && otherRoutes.length > 0
          ? `<div style="margin-top:8px;border-top:1px solid #e5e7eb;padding-top:8px;">
              <label style="font-size:11px;font-weight:600;display:block;margin:0 0 4px;color:#6b7280;">Move to route:</label>
              <select onchange="if(this.value){window.__transportMapMoveStop(${route.id},${stopIndex},Number(this.value));this.value='';}" style="width:100%;padding:5px 6px;border:1px solid #e5e7eb;border-radius:6px;background:white;font-size:11px;color:#1f2937;cursor:pointer;">
                <option value="">Select route…</option>
                ${otherRoutes.map(r => `<option value="${r.id}">${r.name}</option>`).join("")}
              </select>
            </div>` : "";
        const removeBtn = !isCamp && !isCounselor && onRemoveStop
          ? `<button onclick="window.__transportMapRemoveStop(${route.id},${stopIndex})" style="display:block;width:100%;margin-top:6px;padding:5px 8px;border:1px solid #fca5a5;border-radius:6px;background:#fef2f2;font-size:11px;cursor:pointer;color:#dc2626;font-weight:500;" onmouseover="this.style.background='#fee2e2'" onmouseout="this.style.background='#fef2f2'">✕ Unpin from route</button>` : "";
        const emptyStop = !isCounselor && !isStaff && isEmptyRouteStop(stop);
        const pendingAtStop = isStaff ? [] : (unplottedByAddress.get(normAddr(stop.address)) ?? []);
        const names = stopRiderNames(stop);
        const title = isCounselor
          ? (stop.name || "Bus counselor")
          : isStaff
          ? staffPassengerStopTitle(stop)
          : emptyStop
          ? (pendingAtStop.length > 0
            ? `Open stop · ${pendingAtStop.length} unassigned`
            : "Open stop · no campers")
          : names.length > 1
            ? `${names.length} kids at this stop`
            : names[0];
        const namesList = !emptyStop && names.length > 1
          ? `<ul style="margin:4px 0 6px 16px;padding:0;list-style:disc;">${names.map(n => `<li style="margin:1px 0;">${n}</li>`).join("")}</ul>`
          : "";
        const pendingList = pendingAtStop.length > 0
          ? `<div style="margin:6px 0 0;padding:6px 8px;border-radius:6px;background:#f5f3ff;border:1px solid #ddd6fe;">
              <p style="margin:0 0 4px;font-size:10px;font-weight:700;color:${UNPLOTTED_COLOR};text-transform:uppercase;">Unassigned at this stop</p>
              ${pendingAtStop.map((c) => `<p style="margin:0;font-size:12px;font-weight:600;">${c.name}</p>`).join("")}
            </div>`
          : "";
        const heading = isCamp ? "Camp" : isCounselor ? "Bus counselor" : isStaff ? "Staff passenger" : `Stop #${stopLabel}`;
        const markerColor = isCounselor ? "#0f766e" : isStaff ? STAFF_PASSENGER_COLOR : route.color;
        const marker = L.marker([stop.lat, stop.lng], {
          icon: createStopIcon(markerColor, stopLabel, 1, emptyStop),
          title: isStaff ? staffPassengerStopTitle(stop) : isCounselor ? (stop.name || "Bus counselor") : undefined,
        })
          .bindPopup(`
            <div style="min-width:240px;max-width:300px;font-family:system-ui,-apple-system,sans-serif;font-size:12px;color:#1f2937;line-height:1.45;">
              <div style="margin:-2px -2px 10px;padding:8px 10px;border-radius:8px;background:${route.color}14;border:1px solid ${route.color}33;">
                <p style="margin:0 0 2px;font-size:10px;font-weight:700;color:${route.color};text-transform:uppercase;letter-spacing:0.06em;">${heading}</p>
                <p style="font-weight:700;font-size:15px;margin:0;line-height:1.25;color:#111827;">${title}</p>
              </div>
              ${namesList}
              <div style="display:grid;gap:6px;margin-bottom:10px;">
                <p style="margin:0;display:flex;gap:6px;align-items:flex-start;"><span style="opacity:0.7;">📍</span><span>${stop.address}</span></p>
                <p style="margin:0;display:flex;gap:6px;align-items:center;"><span style="opacity:0.7;">🕐</span><span>${stop.pickupTime || "—"}</span></p>
                <p style="margin:0;display:flex;gap:6px;align-items:center;"><span style="opacity:0.7;">👥</span><span>${isCounselor ? "Crew — not a camper" : isStaff ? "Staff passenger — not a camper" : emptyStop ? "0 kids (open stop)" : `${names.length} ${names.length === 1 ? "kid" : "kids"}`}</span></p>
              </div>
              ${pendingList}
              <p style="margin:0 0 10px;padding:8px 10px;border-radius:8px;background:#f9fafb;font-size:11px;font-weight:600;color:${route.color};">🚌 ${route.name} · ${route.bus}</p>
              ${moveOptions}${removeBtn}
            </div>
          `, { maxWidth: 320, autoPan: true, autoPanPadding: [32, 32], autoClose: false, closeOnClick: false, className: "transport-stop-popup" })
          .on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            setSelectedRouteId(route.id);
          })
          .addTo(layerGroup);
        layerRefs.markers.push({ marker, label: stopLabel, empty: emptyStop });
      });

      routeLayersRef.current.set(route.id, layerRefs);
    });

    unplottedCampers.forEach((camper) => {
      if (!isValidRouteCoordinate(camper.lat, camper.lng)) return;

      const assignDropdown = availableRoutes.length > 0
        ? `<div style="margin-top:8px;border-top:1px solid #e5e7eb;padding-top:8px;">
            <label style="font-size:11px;font-weight:600;display:block;margin:0 0 4px;color:#6b7280;">Assign to route:</label>
            <select onchange="if(this.value){window.__transportMapAssignCamper(${camper.id},Number(this.value));this.value='';}" style="width:100%;padding:5px 6px;border:1px solid #e5e7eb;border-radius:6px;background:white;font-size:11px;color:#1f2937;cursor:pointer;">
              <option value="">Select route…</option>
              ${availableRoutes.map(r => `<option value="${r.id}">${r.name}</option>`).join("")}
            </select>
          </div>` : "";

      // Find siblings: other unplotted campers at the same address
      const siblings = unplottedCampers.filter(c => c.id !== camper.id && normAddr(c.address) === normAddr(camper.address));
      const allKids = [camper, ...siblings];
      const isHousehold = siblings.length > 0;

      // Header: name(s) — bold and large. If household, list every kid.
      const nameHeader = isHousehold
        ? `<div style="margin:0 0 8px;">
            <p style="margin:0 0 4px;font-size:10px;font-weight:700;color:${UNPLOTTED_COLOR};text-transform:uppercase;letter-spacing:0.5px;">👨‍👩‍👧 Household · ${allKids.length} kids</p>
            ${allKids.map(k => `<p style="margin:0;font-weight:700;font-size:15px;line-height:1.25;">${k.name} <span style="font-weight:500;font-size:12px;color:#6b7280;">· age ${k.age}</span></p>`).join("")}
          </div>`
        : `<p style="font-weight:700;font-size:15px;margin:0 0 6px;">${camper.name}</p>`;

      // Shared details below
      const sharedSession = allKids.every(k => k.session === camper.session) ? camper.session : `${camper.session} (+others)`;
      const detailsBlock = `
        <div style="margin-top:6px;padding-top:6px;border-top:1px solid #e5e7eb;color:#4b5563;font-size:12px;line-height:1.5;">
          <p style="margin:1px 0;">📍 ${camper.address}</p>
          ${!isHousehold ? `<p style="margin:1px 0;">🎂 Age ${camper.age}</p>` : ""}
          <p style="margin:1px 0;">📅 ${sharedSession}</p>
          ${isHousehold ? `<p style="margin:4px 0 0;font-size:10px;color:#6b7280;font-style:italic;">You'll choose which kids to assign — siblings are not added automatically.</p>` : ""}
        </div>`;

      L.marker([camper.lat, camper.lng], { icon: createCamperIcon() })
        .bindPopup(`
          <div style="min-width:240px;max-width:280px;font-size:12px;color:#1f2937;line-height:1.4;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
              <span style="background:${UNPLOTTED_COLOR};color:white;font-size:9px;font-weight:600;padding:2px 6px;border-radius:4px;">UNASSIGNED</span>
            </div>
            ${nameHeader}
            ${detailsBlock}
            ${assignDropdown}
          </div>
        `, { maxWidth: 320, autoPan: true, autoPanPadding: [24, 24], autoClose: false, closeOnClick: false, className: "transport-camper-popup" })
        .addTo(layerGroup);
    });

    syncAllPolylines();
    scheduleSyncPolylines();
  }, [routes, availableRoutes, unplottedCampers, bounds, campAddress, syncAllPolylines, scheduleSyncPolylines]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (lastAutoFitRoutesKeyRef.current === visibleRoutesKey) return;

    if (bounds) {
      map.fitBounds(bounds, { padding: [40, 40] });
      lastAutoFitRoutesKeyRef.current = visibleRoutesKey;
      return;
    }

    if (lastAutoFitRoutesKeyRef.current === null) {
      map.setView([40.82, -73.75], 10);
      lastAutoFitRoutesKeyRef.current = visibleRoutesKey;
    }
  }, [visibleRoutesKey, bounds]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || !focusPoint) return;
    if (lastFocusKeyRef.current === focusPoint.key) return;
    if (!isValidRouteCoordinate(focusPoint.lat, focusPoint.lng)) return;
    lastFocusKeyRef.current = focusPoint.key;
    map.setView([focusPoint.lat, focusPoint.lng], 16);
    lastAutoFitRoutesKeyRef.current = visibleRoutesKey;
  }, [focusPoint, visibleRoutesKey]);

  useEffect(() => {
    syncAllPolylines();
    scheduleSyncPolylines();
  }, [roadPaths, syncAllPolylines, scheduleSyncPolylines]);

  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      leafletMapRef.current?.invalidateSize({ animate: false });
      scheduleSyncPolylines();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [scheduleSyncPolylines]);

  useEffect(() => {
    if (!layoutReady) return;
    const map = leafletMapRef.current;
    if (!map) return;
    requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      scheduleSyncPolylines();
    });
  }, [layoutReady, scheduleSyncPolylines]);

  // Restyle existing layers when selection changes — no clearing/redraw
  useEffect(() => {
    routeLayersRef.current.forEach((layerRefs, routeId) => {
      const isFaded = selectedRouteId !== null && selectedRouteId !== routeId;
      const lineColor = isFaded ? FADED_COLOR : layerRefs.color;

      if (layerRefs.polyline) {
        layerRefs.polyline.setStyle({
          color: lineColor,
          weight: isFaded ? 3 : 5,
          opacity: isFaded ? 0.25 : 0.85,
        });
      }
      layerRefs.markers.forEach(({ marker, label, empty }) => {
        marker.setIcon(createStopIcon(lineColor, label, isFaded ? 0.4 : 1, empty));
      });
    });
  }, [selectedRouteId]);

  const clearLassoLayers = useCallback(() => {
    const map = leafletMapRef.current;
    if (lassoLineRef.current) {
      map?.removeLayer(lassoLineRef.current);
      lassoLineRef.current = null;
    }
    if (lassoPolyRef.current) {
      map?.removeLayer(lassoPolyRef.current);
      lassoPolyRef.current = null;
    }
    lassoPathRef.current = [];
  }, []);

  const resetLassoSelection = useCallback(() => {
    clearLassoLayers();
    setLassoSelection(null);
    setLassoRouteId("");
    setLassoHint(null);
  }, [clearLassoLayers]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;

    if (!lassoMode) {
      map.dragging.enable();
      map.boxZoom.enable();
      map.getContainer().style.cursor = "";
      map.getContainer().style.touchAction = "";
      return;
    }

    map.dragging.disable();
    map.boxZoom.disable();
    map.getContainer().style.cursor = "crosshair";
    map.getContainer().style.touchAction = "none";
    setLassoHint("Draw a loop around purple pins");
    setLassoSelection(null);
    setLassoRouteId("");
    clearLassoLayers();

    const container = map.getContainer();

    const toLatLng = (event: PointerEvent) => {
      const point = map.mouseEventToContainerPoint(event as unknown as MouseEvent);
      return map.containerPointToLatLng(point);
    };

    const onPointerDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest(".leaflet-control, .leaflet-popup, [data-lasso-ui]")) return;
      event.preventDefault();
      event.stopPropagation();
      drawingRef.current = true;
      const latlng = toLatLng(event);
      lassoPathRef.current = [latlng];
      if (lassoLineRef.current) map.removeLayer(lassoLineRef.current);
      if (lassoPolyRef.current) map.removeLayer(lassoPolyRef.current);
      lassoPolyRef.current = null;
      lassoLineRef.current = L.polyline([latlng], {
        color: UNPLOTTED_COLOR,
        weight: 3,
        dashArray: "6 4",
        opacity: 0.95,
        interactive: false,
      }).addTo(map);
      setLassoSelection(null);
      setLassoHint("Keep drawing — release to close the loop");
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drawingRef.current || !lassoLineRef.current) return;
      event.preventDefault();
      const latlng = toLatLng(event);
      lassoPathRef.current.push(latlng);
      lassoLineRef.current.setLatLngs(lassoPathRef.current);
    };

    const finishDraw = () => {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      const path = lassoPathRef.current;
      let pixelLength = 0;
      for (let i = 1; i < path.length; i++) {
        pixelLength += map.latLngToContainerPoint(path[i - 1]).distanceTo(map.latLngToContainerPoint(path[i]));
      }
      if (path.length < 6 || pixelLength < 40) {
        clearLassoLayers();
        setLassoHint("Loop was too small — draw around the addresses");
        return;
      }
      const ring = path.map((p) => ({ lat: p.lat, lng: p.lng }));
      const found = campersInsideLasso(
        unplottedCampersRef.current.filter((c) => isValidRouteCoordinate(c.lat, c.lng)),
        ring,
      );
      if (lassoLineRef.current) {
        map.removeLayer(lassoLineRef.current);
        lassoLineRef.current = null;
      }
      lassoPolyRef.current = L.polygon(path, {
        color: UNPLOTTED_COLOR,
        weight: 2,
        fillColor: UNPLOTTED_COLOR,
        fillOpacity: 0.18,
        interactive: false,
      }).addTo(map);
      if (found.length === 0) {
        setLassoSelection(null);
        setLassoHint("No unassigned campers inside that loop");
        return;
      }
      setLassoSelection(found);
      setLassoHint(null);
      setLassoMode(false);
    };

    const onPointerUp = () => finishDraw();

    container.addEventListener("pointerdown", onPointerDown, { capture: true });
    window.addEventListener("pointermove", onPointerMove, { capture: true });
    window.addEventListener("pointerup", onPointerUp, { capture: true });
    window.addEventListener("pointercancel", onPointerUp, { capture: true });

    return () => {
      drawingRef.current = false;
      container.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("pointermove", onPointerMove, { capture: true });
      window.removeEventListener("pointerup", onPointerUp, { capture: true });
      window.removeEventListener("pointercancel", onPointerUp, { capture: true });
      map.dragging.enable();
      map.boxZoom.enable();
      map.getContainer().style.cursor = "";
      map.getContainer().style.touchAction = "";
    };
  }, [lassoMode, clearLassoLayers]);

  useEffect(() => {
    if (!lassoSelection?.length) return;
    const remaining = lassoSelection.filter((picked) =>
      unplottedCampers.some((camper) => camper.id === picked.id),
    );
    if (remaining.length === 0) {
      resetLassoSelection();
      return;
    }
    if (remaining.length !== lassoSelection.length) setLassoSelection(remaining);
  }, [unplottedCampers, lassoSelection, resetLassoSelection]);

  const lassoAddressCount = useMemo(() => {
    if (!lassoSelection) return 0;
    return new Set(lassoSelection.map((c) => normAddr(c.address))).size;
  }, [lassoSelection]);

  const assignLassoToRoute = () => {
    if (!lassoSelection?.length || !lassoRouteId) return;
    const routeId = Number(lassoRouteId);
    const ids = lassoSelection.map((c) => c.id);
    if (onAssignCampers) onAssignCampers(ids, routeId);
    else ids.forEach((id) => onAssignCamper?.(id, routeId));
  };

  const assignLassoToNewRoute = () => {
    if (!lassoSelection?.length || !onRequestNewRouteForCampers) return;
    onRequestNewRouteForCampers(lassoSelection.map((c) => c.id));
  };

  return (
    <div className="relative h-full w-full">
      <div ref={mapRef} className="h-full w-full" />
      <div data-lasso-ui className="absolute left-3 top-3 z-[1100] flex flex-col items-start gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={() => {
            if (lassoMode) {
              setLassoMode(false);
              setLassoHint(null);
              return;
            }
            resetLassoSelection();
            setLassoMode(true);
          }}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium shadow-md backdrop-blur-sm ${
            lassoMode
              ? "border-violet-400 bg-violet-600 text-white"
              : "border-border/50 bg-background/95 text-foreground hover:bg-muted/80"
          }`}
          title="Circle unassigned addresses and add them to a bus"
        >
          <Pencil className="h-3.5 w-3.5" />
          {lassoMode ? "Drawing…" : "Circle to add"}
        </button>
        {lassoHint && (
          <div className="max-w-[16rem] rounded-lg border border-violet-200 bg-white/95 px-2.5 py-1.5 text-[11px] leading-snug text-violet-800 shadow-md">
            {lassoHint}
          </div>
        )}
      </div>
      {lassoSelection && lassoSelection.length > 0 && (
        <div
          data-lasso-ui
          className="absolute bottom-3 left-3 z-[1100] w-[min(calc(100%-1.5rem),20rem)] rounded-xl border border-border/60 bg-background/95 p-3 shadow-lg backdrop-blur-sm pointer-events-auto"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {lassoSelection.length} camper{lassoSelection.length === 1 ? "" : "s"} circled
              </p>
              <p className="text-[11px] text-muted-foreground">
                {lassoAddressCount} address{lassoAddressCount === 1 ? "" : "es"} · add to a bus
              </p>
            </div>
            <button
              type="button"
              onClick={resetLassoSelection}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted"
              aria-label="Clear circled addresses"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mb-2 max-h-16 overflow-y-auto text-[11px] leading-snug text-muted-foreground">
            {lassoSelection.map((c) => c.name).join(", ")}
          </p>
          <select
            value={lassoRouteId}
            onChange={(e) => setLassoRouteId(e.target.value)}
            className="mb-2 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">Select bus…</option>
            {availableRoutes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={!lassoRouteId}
              onClick={assignLassoToRoute}
              className="h-8 rounded-md bg-violet-600 px-2.5 text-xs font-medium text-white disabled:opacity-40"
            >
              Add to bus
            </button>
            {onRequestNewRouteForCampers && (
              <button
                type="button"
                onClick={assignLassoToNewRoute}
                className="h-8 rounded-md border border-border bg-background px-2.5 text-xs font-medium"
              >
                New bus
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                resetLassoSelection();
                setLassoMode(true);
              }}
              className="h-8 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Draw again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
