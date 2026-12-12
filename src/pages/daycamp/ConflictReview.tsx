import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCompany } from "@/contexts/CompanyContext";
import { useSeason } from "@/contexts/SeasonContext";
import { useCampOperationalDate } from "@/hooks/useCampOperationalDate";
import { useToast } from "@/hooks/use-toast";
import { FrontOfficeBackLink } from "@/components/daycamp/FrontOfficeBackLink";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  findPaperSheetLabelsInText,
  formatPaperScanChecklist,
  formatUsAttendanceDate,
  reviewPaperAttendance,
  weekdayBubbleIndex,
  type PaperAbsentCamper,
  type PaperAttendanceListKind,
} from "@/lib/paperAttendance";
import { loadPaperScanInputFromBrowserFiles } from "@/lib/paperAttendanceImage";
import { ocrPaperCamperNames, ocrPaperScanPages } from "@/lib/paperAttendanceOcr";
import { orientPaperScanPage, processPaperAttendancePages } from "@/lib/paperAttendanceScan";
import {
  clearPaperAttendanceForDate,
  clearPaperAttendanceForKind,
  loadPaperAttendance,
  savePaperAttendanceSheet,
} from "@/lib/paperAttendanceStore";
import {
  campersOnRoute,
  loadBusAttendance,
  type BusAttendanceMap,
} from "@/lib/transportBusAttendance";
import {
  buildCamperBusStatus,
  findAttendanceConflicts,
  loadGroupAttendance,
  loadGroupRoster,
  type AttendanceConflict,
  type GroupAttendanceMap,
  type GroupRosterCamper,
} from "@/lib/transportGroupAttendance";
import { PARENT_TRANSPORT_CHANGE_SHEET_BUS } from "@/lib/transportParentTransport";
import {
  normalizeTransportBoardForSeason,
  type TransportRouteMeta,
  type TransportRouteStop,
} from "@/lib/transportRoster";
import { ROUTE_COLORS } from "@/lib/transportRunBoard";

type RosterMark = { id: string; name: string; absent: boolean };

export default function ConflictReview() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { currentCompany } = useCompany();
  const { currentSeason } = useSeason();
  const companyId = currentCompany?.id;
  const { operationalDateString } = useCampOperationalDate();

  const [sheetDate, setSheetDate] = useState(() => {
    try {
      return sessionStorage.getItem("nest-paper-scan-date") || operationalDateString;
    } catch {
      return operationalDateString;
    }
  });
  const [listKind, setListKind] = useState<PaperAttendanceListKind>("bus");
  const [sheetLabel, setSheetLabel] = useState("");
  const [routeMeta, setRouteMeta] = useState<TransportRouteMeta[]>([]);
  const [coreStops, setCoreStops] = useState<Record<number, TransportRouteStop[]>>({});
  const [parentTransportCampers, setParentTransportCampers] = useState<{ routeId: number | null; name: string }[]>(
    [],
  );
  const [groupRoster, setGroupRoster] = useState<GroupRosterCamper[]>([]);
  const [marks, setMarks] = useState<RosterMark[]>([]);
  const [scanWarning, setScanWarning] = useState<string | null>(null);
  const [scanChecklist, setScanChecklist] = useState<{
    scannedLabels: string[];
    missingLabels: string[];
    unreadPages: Array<{ sourceName: string; reason: string }>;
  } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [busAbsents, setBusAbsents] = useState<PaperAbsentCamper[]>([]);
  const [groupAbsents, setGroupAbsents] = useState<PaperAbsentCamper[]>([]);
  const [groupAttendance, setGroupAttendance] = useState<GroupAttendanceMap>({});
  const [busAttendanceByRun, setBusAttendanceByRun] = useState<{ am: BusAttendanceMap; pm: BusAttendanceMap }>({
    am: {},
    pm: {},
  });
  const pendingScanAbsents = useRef<Set<string> | null>(null);
  const scanInFlight = useRef(false);

  useEffect(() => {
    try {
      sessionStorage.setItem("nest-paper-scan-date", sheetDate);
    } catch {
      /* private browsing */
    }
  }, [sheetDate]);

  const weekdayIndex = weekdayBubbleIndex(sheetDate);
  const review = useMemo(
    () => reviewPaperAttendance(busAbsents, groupAbsents),
    [busAbsents, groupAbsents],
  );

  const paperlessConflicts = useMemo(() => {
    const rows: (AttendanceConflict & { run: "AM" | "PM" })[] = [];
    for (const run of ["am", "pm"] as const) {
      const roster = routeMeta.flatMap((route) => campersOnRoute(route.id, coreStops[route.id] ?? []));
      const busStatus = buildCamperBusStatus(roster, busAttendanceByRun[run]);
      for (const conflict of findAttendanceConflicts(busStatus, groupRoster, groupAttendance)) {
        rows.push({ ...conflict, run: run === "am" ? "AM" : "PM" });
      }
    }
    return rows;
  }, [busAttendanceByRun, coreStops, groupAttendance, groupRoster, routeMeta]);

  const busOptions = useMemo(() => {
    const buses = routeMeta.map((r) => r.bus);
    if (parentTransportCampers.length) buses.push(PARENT_TRANSPORT_CHANGE_SHEET_BUS);
    return [...new Set(buses)];
  }, [parentTransportCampers.length, routeMeta]);

  const groupOptions = useMemo(() => {
    return [...new Set(groupRoster.map((c) => c.groupName))].sort((a, b) => a.localeCompare(b));
  }, [groupRoster]);

  const sheetOptions = listKind === "bus" ? busOptions : groupOptions;

  const loadBoard = useCallback(async () => {
    if (!companyId) return;
    const { data } = await supabase
      .from("transport_boards")
      .select("data")
      .eq("company_id", companyId)
      .eq("season", currentSeason)
      .maybeSingle();
    if (!data?.data || typeof data.data !== "object") {
      setRouteMeta([]);
      setCoreStops({});
      setParentTransportCampers([]);
      return;
    }
    const normalized = await normalizeTransportBoardForSeason(
      supabase,
      companyId,
      currentSeason,
      data.data as never,
    );
    setRouteMeta(
      (normalized.routeMeta ?? []).map((r, i) => ({
        ...r,
        id: Number(r.id),
        color: r.color || ROUTE_COLORS[i % ROUTE_COLORS.length],
      })),
    );
    const stops: Record<number, TransportRouteStop[]> = {};
    for (const [k, v] of Object.entries(normalized.coreStops ?? {})) {
      stops[Number(k)] = v as TransportRouteStop[];
    }
    setCoreStops(stops);
    setParentTransportCampers(
      (normalized.parentTransportCampers ?? []).map((c) => ({
        routeId: c.routeId ?? null,
        name: c.name,
      })),
    );
  }, [companyId, currentSeason]);

  const loadLists = useCallback(async () => {
    if (!companyId) return;
    const [paper, groupAtt, busAm, busPm] = await Promise.all([
      loadPaperAttendance(supabase, companyId, currentSeason, sheetDate),
      loadGroupAttendance(supabase, companyId, currentSeason, sheetDate),
      loadBusAttendance(supabase, companyId, currentSeason, sheetDate, "am"),
      loadBusAttendance(supabase, companyId, currentSeason, sheetDate, "pm"),
    ]);
    setBusAbsents(paper.bus);
    setGroupAbsents(paper.group);
    setGroupAttendance(groupAtt.records);
    setBusAttendanceByRun({ am: busAm.records, pm: busPm.records });
  }, [companyId, currentSeason, sheetDate]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (!companyId) return;
    void loadGroupRoster(supabase, companyId, currentSeason).then(setGroupRoster);
  }, [companyId, currentSeason]);

  useEffect(() => {
    void loadLists();
  }, [loadLists]);

  useEffect(() => {
    if (!sheetOptions.length) {
      setSheetLabel("");
      return;
    }
    if (!sheetOptions.includes(sheetLabel)) setSheetLabel(sheetOptions[0]);
  }, [sheetLabel, sheetOptions]);

  const rosterForLabel = useCallback(
    (label: string): RosterMark[] => {
      if (!label) return [];
      if (listKind === "group") {
        return groupRoster
          .filter((c) => c.groupName === label)
          .map((c) => ({ id: c.id, name: c.name, absent: false }));
      }
      if (label === PARENT_TRANSPORT_CHANGE_SHEET_BUS) {
        return parentTransportCampers.map((c, i) => ({
          id: `pt-${i}-${c.name}`,
          name: c.name,
          absent: false,
        }));
      }
      const route = routeMeta.find((r) => r.bus === label);
      if (!route) return [];
      return campersOnRoute(route.id, coreStops[route.id] ?? []).map((c) => ({
        id: c.key,
        name: c.name,
        absent: false,
      }));
    },
    [coreStops, groupRoster, listKind, parentTransportCampers, routeMeta],
  );

  const rosterForSheet = useCallback((): RosterMark[] => rosterForLabel(sheetLabel), [rosterForLabel, sheetLabel]);

  useEffect(() => {
    const base = rosterForSheet();
    const pending = pendingScanAbsents.current;
    pendingScanAbsents.current = null;
    const saved = new Set(
      (listKind === "bus" ? busAbsents : groupAbsents)
        .filter((row) => row.sheetLabel === sheetLabel)
        .map((row) => row.camperName),
    );
    const selected = pending ?? saved;
    setMarks(base.map((row) => ({ ...row, absent: selected.has(row.name) })));
  }, [busAbsents, groupAbsents, listKind, rosterForSheet, sheetLabel]);

  const handleScan = async (files: FileList | File[] | undefined) => {
    const list = files ? [...files] : [];
    if (!list.length) return;
    if (!sheetOptions.length) {
      toast({
        title: `No ${listKind} sheets`,
        description: listKind === "bus" ? "Open Transportation so buses are on the board." : "No groups in this season.",
        variant: "destructive",
      });
      return;
    }
    if (scanInFlight.current) return;
    scanInFlight.current = true;
    setScanning(true);
    try {
      const input = await loadPaperScanInputFromBrowserFiles(list);
      input.pages = input.pages.map(orientPaperScanPage);
      let foundInPdf = findPaperSheetLabelsInText(input.documentText, sheetOptions, listKind);
      if (foundInPdf.length < sheetOptions.length) {
        const ocrText = await ocrPaperScanPages(input.pages, sheetOptions, listKind);
        foundInPdf = findPaperSheetLabelsInText(
          [input.documentText, ocrText, ...input.pages.map((page) => page.pageText ?? "")].join("\n"),
          sheetOptions,
          listKind,
        );
      }
      await ocrPaperCamperNames(input.pages);
      if (!input.pages.length && !foundInPdf.length) {
        toast({
          title: "Could not read that PDF",
          description: "Use the Nest bus/group PDF, or a copier scan of those pages.",
          variant: "destructive",
        });
        return;
      }
      const batch = processPaperAttendancePages(input.pages, {
        kind: listKind,
        weekdayIndex,
        expectedLabels: sheetOptions,
        rosterForLabel,
        fallbackLabel: input.pages.length === 1 ? sheetLabel : null,
        extraFoundLabels: foundInPdf,
      });
      if (!companyId) {
        toast({ title: "Not signed in to a camp", variant: "destructive" });
        return;
      }
      await clearPaperAttendanceForKind(
        supabase,
        companyId,
        currentSeason,
        sheetDate,
        listKind,
      );
      for (const sheet of batch.sheets) {
        const ok = await savePaperAttendanceSheet(supabase, {
          companyId,
          season: currentSeason,
          attendanceDate: sheetDate,
          listKind,
          sheetLabel: sheet.label,
          absents: sheet.absents,
          userId: user?.id ?? null,
        });
        if (!ok) {
          toast({ title: `Could not save ${sheet.label}`, variant: "destructive" });
        }
      }
      setScanChecklist({
        scannedLabels: batch.scannedLabels,
        missingLabels: batch.missingLabels,
        unreadPages: batch.unreadPages,
      });
      setScanWarning(batch.sheets.find((sheet) => sheet.warning)?.warning ?? null);
      const withAbsents = batch.sheets.filter((sheet) => sheet.absents.length);
      const focus =
        batch.sheets.find((sheet) => sheet.label === sheetLabel)
        ?? withAbsents[0]
        ?? batch.sheets[0];
      if (listKind === "bus") setBusAbsents(batch.sheets.flatMap((sheet) => sheet.absents));
      else setGroupAbsents(batch.sheets.flatMap((sheet) => sheet.absents));
      if (focus) {
        const absents = new Set(focus.absents.map((row) => row.camperName));
        if (focus.label === sheetLabel) {
          setMarks(rosterForLabel(focus.label).map((row) => ({ ...row, absent: absents.has(row.name) })));
        } else {
          pendingScanAbsents.current = absents;
          setSheetLabel(focus.label);
        }
      }
      await loadLists();
      const absentLine = withAbsents
        .flatMap((sheet) => sheet.absents.map((row) => `${row.camperName} (${sheet.label})`))
        .join(", ");
      const dayName = weekdayIndex == null
        ? "the weekend"
        : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][weekdayIndex];
      const dayWarning = batch.sheets.find((sheet) => sheet.warning)?.warning;
      const checklist = formatPaperScanChecklist({
        kind: listKind,
        scannedLabels: batch.scannedLabels,
        missingLabels: batch.missingLabels,
        unreadPages: batch.unreadPages,
      });
      toast({
        title: batch.missingLabels.length ? "Scan finished — sheets missing" : "Scan saved",
        description: [
          `Read ${dayName}.`,
          absentLine ? `Absent: ${absentLine}.` : `No ${dayName} marks.`,
          dayWarning,
          checklist,
        ].filter(Boolean).join(" "),
        variant: batch.sheets.length ? "default" : "destructive",
      });
    } catch (err) {
      toast({
        title: "Could not read that file",
        description: err instanceof Error ? err.message : "Use one bus-roster PDF, one group-list PDF, or photos of the pages.",
        variant: "destructive",
      });
    } finally {
      scanInFlight.current = false;
      setScanning(false);
    }
  };

  const saveSheet = async () => {
    if (!companyId || !sheetLabel) return;
    setSaving(true);
    try {
      const absents = marks
        .filter((row) => row.absent)
        .map((row) => ({ camperId: row.id, camperName: row.name, sheetLabel }));
      const ok = await savePaperAttendanceSheet(supabase, {
        companyId,
        season: currentSeason,
        attendanceDate: sheetDate,
        listKind,
        sheetLabel,
        absents,
        userId: user?.id ?? null,
      });
      if (!ok) {
        toast({ title: "Save failed", variant: "destructive" });
        return;
      }
      toast({ title: `Saved ${listKind === "bus" ? "bus" : "group"} list` });
      await loadLists();
    } finally {
      setSaving(false);
    }
  };

  const clearDay = async () => {
    if (!companyId) return;
    const okToClear = window.confirm(
      `Clear all scanned bus and group absents for ${sheetDate}? You can scan the PDF again after.`,
    );
    if (!okToClear) return;
    setClearing(true);
    try {
      const ok = await clearPaperAttendanceForDate(supabase, companyId, currentSeason, sheetDate);
      if (!ok) {
        toast({ title: "Could not clear this day", variant: "destructive" });
        return;
      }
      setBusAbsents([]);
      setGroupAbsents([]);
      setScanChecklist(null);
      setScanWarning(null);
      setMarks((rows) => rows.map((row) => ({ ...row, absent: false })));
      toast({ title: `Cleared ${sheetDate}` });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <FrontOfficeBackLink />
      <div>
        <h1 className="page-header flex items-center gap-2">
          <ScanLine className="h-6 w-6" /> Conflict Review
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload <strong>one PDF for all buses</strong>, or <strong>one PDF for all groups</strong>. Nest
          searches that file for each bus or group on this camp and lists anything missing. Filled bubbles on that date
          mark those campers absent.{" "}
          <Link to="/day-camp/change-sheets" className="text-primary underline-offset-2 hover:underline">
            Master Change Sheet
          </Link>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="conflict-review-date" className="text-xs text-muted-foreground">
          Date
        </Label>
        <Input
          id="conflict-review-date"
          type="date"
          value={sheetDate}
          onChange={(e) => setSheetDate(e.target.value || operationalDateString)}
          className="h-8 w-[140px] text-xs"
        />
        <span className="text-xs text-muted-foreground">{formatUsAttendanceDate(sheetDate)}</span>
        {weekdayIndex == null ? (
          <Badge variant="outline" className="text-[10px]">
            Weekend — no bubbles
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px]">
            Reads {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][weekdayIndex]} only
          </Badge>
        )}
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          disabled={clearing || (!busAbsents.length && !groupAbsents.length)}
          onClick={() => void clearDay()}
        >
          {clearing ? "Clearing…" : "Clear this day"}
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Change sheet absents</CardTitle>
          <CardDescription>
            Master Change Sheet uses Bus Attendance marks and paper bus scans together.
            A name marked absent on the paper bus roster goes on the change sheet even if the group sheet was not scanned.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Missing-sheet checklist</CardTitle>
          <CardDescription>
            Season {currentSeason}: {sheetOptions.length} {listKind === "bus" ? "buses" : "groups"} on this camp.
            Upload one PDF for all {listKind === "bus" ? "buses" : "groups"} and Nest lists any that are missing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={listKind === "bus" ? "default" : "outline"}
              onClick={() => {
                setListKind("bus");
                setScanChecklist(null);
              }}
            >
              Bus roster
            </Button>
            <Button
              size="sm"
              variant={listKind === "group" ? "default" : "outline"}
              onClick={() => {
                setListKind("group");
                setScanChecklist(null);
              }}
            >
              Group report
            </Button>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              {listKind === "bus"
                ? "One PDF for all buses"
                : "One PDF for all groups"}
            </Label>
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              className="h-8 max-w-[320px] text-xs"
              disabled={scanning || !sheetOptions.length}
              onChange={(e) => {
                const files = e.target.files ? [...e.target.files] : [];
                e.target.value = "";
                void handleScan(files);
              }}
            />
            {scanning ? <p className="text-xs text-muted-foreground">Reading the PDF…</p> : null}
          </div>
          {scanWarning ? <p className="text-xs text-amber-700">{scanWarning}</p> : null}
          <div className="rounded-md border p-3 space-y-2 text-sm bg-amber-50/40">
            <p className="font-medium">
              {scanChecklist
                ? `Read ${scanChecklist.scannedLabels.length} of ${sheetOptions.length} ${listKind === "bus" ? "buses" : "groups"}.`
                : `Waiting for one PDF · ${sheetOptions.length} ${listKind === "bus" ? "buses" : "groups"} to check`}
            </p>
            {scanChecklist ? (
              <>
                {scanChecklist.scannedLabels.length ? (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">In this PDF</p>
                    <div className="flex flex-wrap gap-1">
                      {scanChecklist.scannedLabels.map((label) => (
                        <Badge key={label} variant="secondary" className="text-[10px]">
                          {label}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
                {scanChecklist.missingLabels.length ? (
                  <div>
                    <p className="text-xs font-medium text-amber-800 mb-1">Missing from this PDF</p>
                    <div className="flex flex-wrap gap-1">
                      {scanChecklist.missingLabels.map((label) => (
                        <Badge key={label} variant="outline" className="text-[10px] border-amber-700 text-amber-900">
                          {label}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : scanChecklist.scannedLabels.length ? (
                  <p className="text-xs text-muted-foreground">
                    Every {listKind === "bus" ? "bus" : "group"} on this camp is in the file.
                  </p>
                ) : null}
                {scanChecklist.unreadPages.length ? (
                  <div className="text-xs text-amber-800 space-y-0.5">
                    {scanChecklist.unreadPages.map((page) => (
                      <p key={page.sourceName}>
                        {page.sourceName}: {page.reason}
                      </p>
                    ))}
                  </div>
                ) : null}
              </>
            ) : sheetOptions.length ? (
              <div>
                <p className="text-xs font-medium text-amber-800 mb-1">Not in a PDF yet</p>
                <div className="flex flex-wrap gap-1">
                  {sheetOptions.map((label) => (
                    <Badge key={label} variant="outline" className="text-[10px] border-amber-700 text-amber-900">
                      {label}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {listKind === "bus"
                  ? "No buses on this camp yet. Open Transportation to add them."
                  : "No groups on this camp yet."}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-2 pt-2">
            <div className="space-y-1">
              <Label className="text-xs">
                {listKind === "bus" ? "Camper list for this bus" : "Camper list for this group"}
              </Label>
              <Select value={sheetLabel} onValueChange={setSheetLabel}>
                <SelectTrigger className="h-8 w-[200px] text-xs">
                  <SelectValue placeholder="Select sheet" />
                </SelectTrigger>
                <SelectContent>
                  {sheetOptions.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" onClick={() => void saveSheet()} disabled={saving || !sheetLabel}>
              {saving ? "Saving…" : `Save ${listKind} list`}
            </Button>
          </div>
          <div className="max-h-[320px] overflow-auto rounded-md border divide-y">
            {marks.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">No campers on this sheet.</p>
            ) : (
              marks.map((row, index) => (
                <label key={`${row.id}-${index}`} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                  <Checkbox
                    checked={row.absent}
                    onCheckedChange={(v) =>
                      setMarks((prev) =>
                        prev.map((item, i) => (i === index ? { ...item, absent: v === true } : item)),
                      )
                    }
                  />
                  <span className={row.absent ? "font-medium" : ""}>{row.name}</span>
                  {row.absent ? (
                    <Badge variant="secondary" className="text-[10px]">
                      Absent
                    </Badge>
                  ) : null}
                </label>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Bus list</CardTitle>
            <CardDescription>{busAbsents.length} absent from scanned bus rosters</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {busAbsents.length === 0 ? (
              <p className="text-muted-foreground">None yet.</p>
            ) : (
              <div className="max-h-[240px] overflow-y-auto space-y-1 pr-1">
                {busAbsents.map((row) => (
                  <div key={`bus-${row.camperName}`} className="flex justify-between gap-2">
                    <span>{row.camperName}</span>
                    <span className="text-xs text-muted-foreground">{row.sheetLabel}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Group list</CardTitle>
            <CardDescription>{groupAbsents.length} absent from scanned group reports</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {groupAbsents.length === 0 ? (
              <p className="text-muted-foreground">None yet.</p>
            ) : (
              <div className="max-h-[240px] overflow-y-auto space-y-1 pr-1">
                {groupAbsents.map((row) => (
                  <div key={`group-${row.camperName}`} className="flex justify-between gap-2">
                    <span>{row.camperName}</span>
                    <span className="text-xs text-muted-foreground">{row.sheetLabel}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Confirmed absent</CardTitle>
            <CardDescription>On both lists. Bus-sheet absents also go on the Master Change Sheet.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {review.confirmed.length === 0 ? (
              <p className="text-muted-foreground">No matches yet.</p>
            ) : (
              <div className="max-h-[240px] overflow-y-auto space-y-1 pr-1">
                {review.confirmed.map((row) => (
                  <div key={`ok-${row.camperName}`}>{row.camperName}</div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Conflicts</CardTitle>
            <CardDescription>
              Paper scans that disagree, and paperless marks where the bus and the group do not match.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {review.busOnly.length === 0 && review.groupOnly.length === 0 && paperlessConflicts.length === 0 ? (
              <p className="text-muted-foreground">No conflicts.</p>
            ) : (
              <div className="max-h-[280px] overflow-y-auto space-y-1 pr-1">
                {paperlessConflicts.map((row) => (
                  <div key={`pl-${row.run}-${row.camperName}`} className="flex justify-between gap-2">
                    <span>
                      {row.camperName}
                      <span className="text-xs text-muted-foreground"> · {row.groupName}</span>
                    </span>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {row.run} bus {row.busStatus}, group {row.groupStatus}
                    </Badge>
                  </div>
                ))}
                {review.busOnly.map((row) => (
                  <div key={`bo-${row.camperName}`} className="flex justify-between gap-2">
                    <span>{row.camperName}</span>
                    <Badge variant="outline" className="text-[10px]">
                      Bus only
                    </Badge>
                  </div>
                ))}
                {review.groupOnly.map((row) => (
                  <div key={`go-${row.camperName}`} className="flex justify-between gap-2">
                    <span>{row.camperName}</span>
                    <Badge variant="outline" className="text-[10px]">
                      Group only
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
