import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Bus, CheckCircle2, Clock, HeartPulse, Plus, Waves, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/contexts/CompanyContext";
import { useSeasonContext } from "@/contexts/SeasonContext";
import { useCampOperationalDate } from "@/hooks/useCampOperationalDate";
import { campDateTimeToIso } from "@/lib/campTime";
import {
  ABSENCE_TYPE_LABELS,
  approveDismissalAbsence,
  approveDismissalNurse,
  approveDismissalPickup,
  approveDismissalSwim,
  rejectDismissalAbsence,
  rejectDismissalNurse,
  rejectDismissalPickup,
  rejectDismissalSwim,
  DISMISSAL_REALTIME_TABLES,
  fetchDismissalDashboard,
  PICKUP_CHANGE_LABELS,
  type DismissalDashboardData,
} from "@/lib/dismissalDashboard";
import {
  fetchTransportExceptionsForReport,
  type TransportException,
} from "@/lib/transportDailyOverrides";
import { submitNurseSentHomeTransportException } from "@/lib/nurseTransportException";
import { useTransportFamilySiblings } from "@/hooks/useTransportFamilySiblings";
import SearchableChildSelect from "@/components/SearchableChildSelect";
import { NotePresetButtons } from "@/components/NotePresetButtons";
import {
  TRANSPORT_ABSENCE_REASON_PRESETS,
  TRANSPORT_NURSE_REASON_PRESETS,
  TRANSPORT_PICKUP_NOTE_PRESETS,
} from "@/lib/transportNotePresets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { FrontOfficeBackLink } from "@/components/daycamp/FrontOfficeBackLink";
import { AmPmTimeInput } from "@/components/ui/AmPmTimeInput";
import { formatTime12Hour } from "@/lib/utils";

type Camper = { id: string; name: string; group_name: string | null };

const PICKUP_TYPES = [
  { v: "early_pickup", l: "Early Pickup" },
  { v: "late_stay", l: "Late Stay" },
  { v: "bus_change", l: "Bus / Transport Change" },
  { v: "alternate_guardian", l: "Alternate Guardian" },
  { v: "other", l: "Parent Note" },
];

const ABSENCE_TYPES = [
  { v: "absent", l: "Absent" },
  { v: "late_arrival", l: "Late Arrival" },
  { v: "leaving_early", l: "Leaving Early" },
];

function ExceptionBadge({ ex }: { ex: TransportException }) {
  if (ex.appliedToRoutes) {
    return <Badge className="bg-emerald-600">On bus exception list</Badge>;
  }
  if (ex.workflowStatus === "awaiting parent confirm") {
    return <Badge variant="outline">Awaiting parent</Badge>;
  }
  return <Badge variant="outline" className="border-amber-400 text-amber-800">Pending approval</Badge>;
}

export default function TransportAdminPortal() {
  const { currentCompany } = useCompany();
  const { currentSeason } = useSeasonContext();
  const { operationalDateString } = useCampOperationalDate();
  const [selectedDate, setSelectedDate] = useState(operationalDateString);

  useEffect(() => {
    setSelectedDate(operationalDateString);
  }, [operationalDateString]);
  const [dashboard, setDashboard] = useState<DismissalDashboardData | null>(null);
  const [exceptions, setExceptions] = useState<TransportException[]>([]);
  const [campers, setCampers] = useState<Camper[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentCompany?.id || !currentSeason) return;
    setLoading(true);
    try {
      const [dash, exs, childRes] = await Promise.all([
        fetchDismissalDashboard(supabase, currentCompany.id, currentSeason, selectedDate),
        fetchTransportExceptionsForReport(supabase, currentCompany.id, selectedDate),
        supabase
          .from("children")
          .select("id, name, group_name")
          .eq("company_id", currentCompany.id)
          .eq("season", currentSeason)
          .neq("status", "inactive")
          .order("name"),
      ]);
      setDashboard(dash);
      setExceptions(exs);
      setCampers((childRes.data ?? []) as Camper[]);
    } catch (err) {
      console.error("[TransportAdmin]", err);
      toast.error("Failed to load transport admin data");
    } finally {
      setLoading(false);
    }
  }, [currentCompany?.id, currentSeason, selectedDate]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!currentCompany?.id) return;
    const channel = supabase.channel(`transport-admin-${currentCompany.id}`);
    for (const table of DISMISSAL_REALTIME_TABLES) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: `company_id=eq.${currentCompany.id}` },
        () => void load(),
      );
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentCompany?.id, load]);

  const officePending = useMemo(
    () => exceptions.filter((e) => e.source === "office_change" && e.appliedToRoutes === false),
    [exceptions],
  );

  const pendingCount = useMemo(() => {
    if (!dashboard) return officePending.length;
    return (
      dashboard.pendingPickups.length +
      dashboard.pendingAbsences.length +
      dashboard.pendingNurse.length +
      dashboard.pendingSwim.length +
      officePending.length
    );
  }, [dashboard, officePending.length]);

  const onRoutesCount = useMemo(
    () => exceptions.filter((e) => e.appliedToRoutes).length,
    [exceptions],
  );

  const approvePickup = async (id: string) => {
    const { error } = await approveDismissalPickup(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Approved — will update routes & change sheets when applicable");
      void load();
    }
  };

  const approveAbsence = async (id: string) => {
    const { error } = await approveDismissalAbsence(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Approved");
      void load();
    }
  };

  const approveNurse = async (id: string) => {
    const { error } = await approveDismissalNurse(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Nurse sent-home approved — camper off bus");
      void load();
    }
  };

  const approveSwim = async (id: string) => {
    const { error } = await approveDismissalSwim(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Swim lesson approved — camper off bus for that run");
      void load();
    }
  };

  const approveOffice = async (id: string | undefined, name: string) => {
    if (!id) return;
    const { error } = await supabase.from("office_transport_changes").update({ done: true }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(`${name} approved — will show on the bus list`);
      void load();
    }
  };

  const rejectPickup = async (id: string) => {
    const { error } = await rejectDismissalPickup(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Pickup change rejected");
      void load();
    }
  };

  const rejectAbsence = async (id: string) => {
    const { error } = await rejectDismissalAbsence(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Absence rejected");
      void load();
    }
  };

  const rejectNurse = async (id: string) => {
    const { error } = await rejectDismissalNurse(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Sent-home request rejected");
      void load();
    }
  };

  const rejectSwim = async (id: string) => {
    const { error } = await rejectDismissalSwim(supabase, id);
    if (error) toast.error(error.message);
    else {
      toast.success("Swim lesson rejected for transport");
      void load();
    }
  };

  const rejectOffice = async (id: string | undefined, name: string) => {
    if (!id) return;
    const { error } = await supabase.from("office_transport_changes").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(`${name} rejected`);
      void load();
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-6xl">
      <FrontOfficeBackLink />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
            <Bus className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Transport Admin</h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              Staff backend for bus exceptions — log pickup/absence/swim/nurse changes, approve them,
              then they appear on routes and change sheets (same flow as parent portal submissions).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link to="/day-camp/bus-counselor-access">Bus counselor access</Link>
          </Button>
          <Label htmlFor="admin-date" className="sr-only">Date</Label>
          <Input
            id="admin-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-auto"
          />
          <Button variant="outline" size="sm" onClick={() => setSelectedDate(operationalDateString)}>
            Today
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Pending staff approval</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{onRoutesCount}</div>
            <p className="text-xs text-muted-foreground">Active bus exceptions ({selectedDate})</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{format(new Date(`${selectedDate}T12:00:00`), "MMM d")}</div>
            <p className="text-xs text-muted-foreground">Selected date</p>
          </CardContent>
        </Card>
      </div>

      {loading && !dashboard ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
        </div>
      ) : (
        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending">
              Pending approval{pendingCount ? ` (${pendingCount})` : ""}
            </TabsTrigger>
            <TabsTrigger value="exceptions">Bus exceptions</TabsTrigger>
            <TabsTrigger value="log">Log change (staff)</TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="mt-4 space-y-3">
            {pendingCount === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No pending changes for {selectedDate}. Use Log change to add one from the office.
                </CardContent>
              </Card>
            ) : null}
            {dashboard?.pendingPickups.map((p) => (
              <PendingCard
                key={p.id}
                title={p.camperName}
                subtitle={`Pickup · ${PICKUP_CHANGE_LABELS[p.change_type] ?? p.change_type}`}
                detail={[p.familyName, formatTime12Hour(p.pickup_time), p.notes].filter(Boolean).join(" · ")}
                onApprove={() => void approvePickup(p.id)}
                onReject={() => void rejectPickup(p.id)}
              />
            ))}
            {dashboard?.pendingAbsences.map((a) => (
              <PendingCard
                key={a.id}
                title={a.camperName}
                subtitle={`Absence · ${ABSENCE_TYPE_LABELS[a.absence_type] ?? a.absence_type}`}
                detail={[a.familyName, formatTime12Hour(a.arrival_time), a.reason].filter(Boolean).join(" · ")}
                onApprove={() => void approveAbsence(a.id)}
                onReject={() => void rejectAbsence(a.id)}
              />
            ))}
            {dashboard?.pendingNurse.map((n) => (
              <PendingCard
                key={n.id}
                title={n.camper_name}
                subtitle="Nurse · Sent home"
                detail={n.reason ?? undefined}
                onApprove={() => void approveNurse(n.id)}
                onReject={() => void rejectNurse(n.id)}
              />
            ))}
            {dashboard?.pendingSwim.map((s) => (
              <PendingCard
                key={s.id}
                title={s.camperName}
                subtitle="Swim lesson · Parent confirmed"
                detail={s.instructor ?? undefined}
                onApprove={() => void approveSwim(s.id)}
                onReject={() => void rejectSwim(s.id)}
              />
            ))}
            {officePending.map((o) => (
              <PendingCard
                key={o.recordId ?? o.camperName}
                title={o.camperName}
                subtitle="Office phone change"
                detail={o.detail}
                onApprove={() => void approveOffice(o.recordId, o.camperName)}
                onReject={() => void rejectOffice(o.recordId, o.camperName)}
              />
            ))}
          </TabsContent>

          <TabsContent value="exceptions" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">All transport changes for {selectedDate}</CardTitle>
                <CardDescription>
                  &quot;On bus exception list&quot; = camper removed from AM/PM bus on the route map and change sheets.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {exceptions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No transport changes for this date.</p>
                ) : (
                  exceptions.map((ex, i) => (
                    <div key={`${ex.source}-${ex.camperName}-${i}`} className="rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{ex.camperName}</span>
                        <ExceptionBadge ex={ex} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{ex.label}</p>
                      {ex.detail ? <p className="text-sm mt-1">{ex.detail}</p> : null}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="log" className="mt-4 grid gap-4 lg:grid-cols-2">
            <StaffPickupForm companyId={currentCompany!.id} campers={campers} date={selectedDate} onSaved={load} />
            <StaffAbsenceForm companyId={currentCompany!.id} campers={campers} date={selectedDate} onSaved={load} />
            <StaffSwimForm companyId={currentCompany!.id} campers={campers} date={selectedDate} onSaved={load} />
            <StaffNurseForm companyId={currentCompany!.id} campers={campers} date={selectedDate} onSaved={load} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function TransportLogFamilyField({
  familyId,
  familyName,
  siblings,
  camperId,
  applyToSiblings,
  onApplyToSiblingsChange,
  loading,
  requireFamily,
}: {
  familyId: string | null;
  familyName: string | null;
  siblings: Camper[];
  camperId: string;
  applyToSiblings: boolean;
  onApplyToSiblingsChange: (checked: boolean) => void;
  loading: boolean;
  requireFamily?: boolean;
}) {
  if (!camperId) return null;

  const others = siblings.filter((s) => s.id !== camperId);

  if (loading) {
    return <p className="text-xs text-muted-foreground">Loading family…</p>;
  }

  if (!familyId) {
    if (requireFamily) {
      return (
        <p className="text-xs text-amber-700">
          No family link — link this camper in Portal Dashboard before logging.
        </p>
      );
    }
    return (
      <p className="text-xs text-muted-foreground">
        No family link — sibling apply unavailable.
      </p>
    );
  }

  return (
    <div className="rounded-md border bg-muted/30 p-3 space-y-2 text-sm">
      <div>
        <span className="text-muted-foreground">Family ID: </span>
        <code className="text-xs break-all">{familyId}</code>
        {familyName ? (
          <p className="text-xs text-muted-foreground mt-0.5">{familyName}</p>
        ) : null}
      </div>
      {others.length > 0 ? (
        <label className="flex items-start gap-2 cursor-pointer">
          <Checkbox
            className="mt-0.5"
            checked={applyToSiblings}
            onCheckedChange={(c) => onApplyToSiblingsChange(!!c)}
          />
          <span>
            Apply to all enrolled siblings ({siblings.length} campers)
            <span className="block text-xs text-muted-foreground mt-0.5">
              {siblings.map((s) => s.name).join(", ")}
            </span>
          </span>
        </label>
      ) : (
        <p className="text-xs text-muted-foreground">No other enrolled siblings in this family.</p>
      )}
    </div>
  );
}

function PendingCard({
  title,
  subtitle,
  detail,
  onApprove,
  onReject,
}: {
  title: string;
  subtitle: string;
  detail?: string;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <Card className="border-amber-200 bg-amber-50/40">
      <CardContent className="py-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-amber-800">{subtitle}</p>
          {detail ? <p className="text-sm text-muted-foreground mt-1">{detail}</p> : null}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onReject}>
            <XCircle className="mr-1 h-4 w-4" />
            Reject
          </Button>
          <Button size="sm" onClick={onApprove}>
            <CheckCircle2 className="mr-1 h-4 w-4" />
            Approve
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function StaffPickupForm({
  companyId,
  campers,
  date,
  onSaved,
}: {
  companyId: string;
  campers: Camper[];
  date: string;
  onSaved: () => void;
}) {
  const [camperId, setCamperId] = useState("");
  const [changeDate, setChangeDate] = useState(date);
  const [changeType, setChangeType] = useState("early_pickup");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const family = useTransportFamilySiblings(companyId, camperId, campers);

  useEffect(() => setChangeDate(date), [date]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!camperId) return toast.error("Select a camper");
    if (!family.familyId) {
      toast.error("Camper is not linked to a family — link them in Portal Dashboard first");
      return;
    }
    setSaving(true);
    try {
      const targets = family.logTargets;
      const { error } = await supabase.from("pickup_changes").insert(
        targets.map((t) => ({
          company_id: companyId,
          family_id: family.familyId,
          camper_id: t.id,
          change_date: changeDate,
          change_type: changeType,
          notes: notes || null,
          status: "submitted",
        })),
      );
      if (error) throw error;
      toast.success(
        targets.length > 1
          ? `Pickup logged for ${targets.length} campers — approve in Pending tab`
          : "Pickup logged — approve in Pending tab to update routes",
      );
      setCamperId("");
      setNotes("");
      onSaved();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Plus className="h-4 w-4" /> Log pickup change
        </CardTitle>
        <CardDescription>Same as parent portal — requires approval before bus/routes update.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <SearchableChildSelect children={campers} value={camperId} onValueChange={setCamperId} placeholder="Camper" />
          <TransportLogFamilyField
            familyId={family.familyId}
            familyName={family.familyName}
            siblings={family.siblings}
            camperId={camperId}
            applyToSiblings={family.applyToSiblings}
            onApplyToSiblingsChange={family.setApplyToSiblings}
            loading={family.loading}
            requireFamily
          />
          <Input type="date" value={changeDate} onChange={(e) => setChangeDate(e.target.value)} required />
          <Select value={changeType} onValueChange={setChangeType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {PICKUP_TYPES.map((t) => (
                <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" rows={2} />
          <NotePresetButtons
            presets={TRANSPORT_PICKUP_NOTE_PRESETS}
            currentValue={notes}
            append
            onSelect={setNotes}
          />
          <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Submit for approval"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function StaffAbsenceForm({
  companyId,
  campers,
  date,
  onSaved,
}: {
  companyId: string;
  campers: Camper[];
  date: string;
  onSaved: () => void;
}) {
  const [camperId, setCamperId] = useState("");
  const [absenceDate, setAbsenceDate] = useState(date);
  const [absenceType, setAbsenceType] = useState("absent");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const family = useTransportFamilySiblings(companyId, camperId, campers);

  useEffect(() => setAbsenceDate(date), [date]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!camperId) return toast.error("Select a camper");
    if (!family.familyId) {
      toast.error("Camper is not linked to a family");
      return;
    }
    setSaving(true);
    try {
      const targets = family.logTargets;
      const { error } = await supabase.from("absences").insert(
        targets.map((t) => ({
          company_id: companyId,
          family_id: family.familyId,
          camper_id: t.id,
          absence_date: absenceDate,
          absence_type: absenceType,
          reason: reason || null,
          status: "submitted",
        })),
      );
      if (error) throw error;
      toast.success(
        targets.length > 1
          ? `Absence logged for ${targets.length} campers — approve to update routes`
          : "Absence logged — approve to update routes",
      );
      setCamperId("");
      setReason("");
      onSaved();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-4 w-4" /> Log absence
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <SearchableChildSelect children={campers} value={camperId} onValueChange={setCamperId} placeholder="Camper" />
          <TransportLogFamilyField
            familyId={family.familyId}
            familyName={family.familyName}
            siblings={family.siblings}
            camperId={camperId}
            applyToSiblings={family.applyToSiblings}
            onApplyToSiblingsChange={family.setApplyToSiblings}
            loading={family.loading}
            requireFamily
          />
          <Input type="date" value={absenceDate} onChange={(e) => setAbsenceDate(e.target.value)} required />
          <Select value={absenceType} onValueChange={setAbsenceType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {ABSENCE_TYPES.map((t) => (
                <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
          <NotePresetButtons
            presets={TRANSPORT_ABSENCE_REASON_PRESETS}
            currentValue={reason}
            onSelect={setReason}
          />
          <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Submit for approval"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function StaffSwimForm({
  companyId,
  campers,
  date,
  onSaved,
}: {
  companyId: string;
  campers: Camper[];
  date: string;
  onSaved: () => void;
}) {
  const [camperId, setCamperId] = useState("");
  const [lessonDate, setLessonDate] = useState(date);
  const [time, setTime] = useState("10:00");
  const [staffConfirmed, setStaffConfirmed] = useState(true);
  const [instructor, setInstructor] = useState("");
  const [saving, setSaving] = useState(false);
  const family = useTransportFamilySiblings(companyId, camperId, campers);

  useEffect(() => setLessonDate(date), [date]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!camperId) return toast.error("Select a camper");
    setSaving(true);
    try {
      const scheduled_at = campDateTimeToIso(lessonDate, time);
      const targets = family.logTargets;
      const { error } = await supabase.from("swim_lessons").insert(
        targets.map((t) => ({
          company_id: companyId,
          camper_id: t.id,
          scheduled_at,
          duration_minutes: 30,
          instructor: instructor || null,
          status: "booked",
          parent_confirmed: staffConfirmed,
          parent_confirmed_at: staffConfirmed ? new Date().toISOString() : null,
          transport_status: staffConfirmed ? "submitted" : null,
        })),
      );
      if (error) throw error;
      const countNote = targets.length > 1 ? ` for ${targets.length} campers` : "";
      toast.success(
        staffConfirmed
          ? `Swim lesson logged${countNote} — approve to remove from PM bus`
          : `Swim lesson scheduled${countNote} — parent must confirm, then staff approves`,
      );
      setCamperId("");
      setInstructor("");
      onSaved();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Waves className="h-4 w-4" /> Log swim lesson (bus exception)
        </CardTitle>
        <CardDescription>
          Camper is already at camp in the AM — removes from PM bus only when approved.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <SearchableChildSelect children={campers} value={camperId} onValueChange={setCamperId} placeholder="Camper" />
          <TransportLogFamilyField
            familyId={family.familyId}
            familyName={family.familyName}
            siblings={family.siblings}
            camperId={camperId}
            applyToSiblings={family.applyToSiblings}
            onApplyToSiblingsChange={family.setApplyToSiblings}
            loading={family.loading}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={lessonDate} onChange={(e) => setLessonDate(e.target.value)} required />
            <AmPmTimeInput value={time} onChange={setTime} />
          </div>
          <Input value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="Instructor (optional)" />
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={staffConfirmed} onCheckedChange={(c) => setStaffConfirmed(!!c)} />
            Staff confirmed (skip parent confirm — still needs transport approval)
          </label>
          <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Schedule lesson"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function StaffNurseForm({
  companyId,
  campers,
  date,
  onSaved,
}: {
  companyId: string;
  campers: Camper[];
  date: string;
  onSaved: () => void;
}) {
  const [camperId, setCamperId] = useState("");
  const [recordDate, setRecordDate] = useState(date);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const family = useTransportFamilySiblings(companyId, camperId, campers);

  useEffect(() => setRecordDate(date), [date]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!camperId) return toast.error("Select a camper");
    setSaving(true);
    try {
      const targets = family.logTargets;
      for (const target of targets) {
        await submitNurseSentHomeTransportException(supabase, {
          companyId,
          date: recordDate,
          camperName: target.name,
          groupName: target.group_name,
          reason: reason || null,
        });
      }
      toast.success(
        targets.length > 1
          ? `Sent home logged for ${targets.length} campers — approve to remove from PM bus`
          : "Sent home logged — approve to remove camper from PM bus",
      );
      setCamperId("");
      setReason("");
      onSaved();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <HeartPulse className="h-4 w-4" /> Nurse sent home (bus exception)
        </CardTitle>
        <CardDescription>
          Camper is already at camp in the AM — removes from PM bus only when approved.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <SearchableChildSelect children={campers} value={camperId} onValueChange={setCamperId} placeholder="Camper" />
          <TransportLogFamilyField
            familyId={family.familyId}
            familyName={family.familyName}
            siblings={family.siblings}
            camperId={camperId}
            applyToSiblings={family.applyToSiblings}
            onApplyToSiblingsChange={family.setApplyToSiblings}
            loading={family.loading}
          />
          <Input type="date" value={recordDate} onChange={(e) => setRecordDate(e.target.value)} required />
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" />
          <NotePresetButtons
            presets={TRANSPORT_NURSE_REASON_PRESETS}
            currentValue={reason}
            onSelect={setReason}
          />
          <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Log sent home"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
