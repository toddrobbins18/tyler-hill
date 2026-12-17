import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useParentCompany } from "@/hooks/useParentCompany";
import { ParentPortalShell } from "@/components/parentPortal/ParentPortalShell";
import {
  ParentAbsencesView,
  ParentAuthorizedView,
  ParentCampersView,
  ParentHomeView,
  ParentPickupsView,
  ParentSwimView,
} from "@/components/parentPortal/ParentPortalViews";
import { ParentMessagesView } from "@/components/parentPortal/ParentMessagesView";
import { useParentPortalTheme } from "@/components/parentPortal/useParentPortalTheme";
import {
  type Absence,
  type AuthorizedPickup,
  campersForCurrentSeason,
  camperFromPortalChild,
  type Camper,
  type ParentPortalView,
  type PickupChange,
  type SwimLesson,
  userIsCampStaff,
} from "@/lib/parentPortalConstants";
import { linkFamilyChildrenByGuardianEmail } from "@/lib/parentFamilyLink";
import { fetchLatestParentPortalHomeBulletin } from "@/lib/parentPortalAnnouncements";
import { resolveParentPortalHeroImageUrl } from "@/lib/parentPortalTheme";
import type { CampAnnouncementContent } from "@/components/parentPortal/CampAnnouncement";
import { ParentPortalSandboxStaffPreview } from "@/components/parentPortal/ParentPortalSandboxStaffPreview";
import { isNestSandboxParentTraining } from "@/lib/nestSandboxParentDemo";

function ParentPortalSkeleton({
  rootRef,
}: {
  rootRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={rootRef} className="parent-portal min-h-screen pp-page-bg">
      <div className="flex min-h-screen animate-pulse">
        <aside className="pp-sidebar hidden w-[17.5rem] shrink-0 border-r lg:block">
          <div className="space-y-6 px-5 py-6">
            <div className="flex gap-3">
              <div className="h-11 w-11 rounded-xl bg-[hsl(var(--pp-brand-muted))]" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-4 w-32 rounded bg-[hsl(var(--pp-brand-muted))]" />
                <div className="h-3 w-24 rounded bg-[hsl(var(--pp-brand-soft))]" />
              </div>
            </div>
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 rounded-xl bg-[hsl(var(--pp-brand-soft))]" />
              ))}
            </div>
          </div>
        </aside>
        <div className="flex-1 px-4 py-8 md:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="h-36 rounded-2xl bg-[hsl(var(--pp-brand-muted))]" />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-48 rounded-2xl bg-[hsl(var(--pp-brand-soft))]" />
              <div className="h-48 rounded-2xl bg-[hsl(var(--pp-brand-soft))]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ParentPortal() {
  const { user, userRoles } = useAuth();
  const { companyId, companySlug, companyName, themeColor } = useParentCompany();
  const themeRootRef = useParentPortalTheme(themeColor, companySlug);
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<ParentPortalView>("home");
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [familyName, setFamilyName] = useState<string>("");
  const [contactName, setContactName] = useState<string | null>(null);
  const [campers, setCampers] = useState<Camper[]>([]);
  const [pickups, setPickups] = useState<PickupChange[]>([]);
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [authPickups, setAuthPickups] = useState<AuthorizedPickup[]>([]);
  const [swimLessons, setSwimLessons] = useState<SwimLesson[]>([]);
  const [campUpdate, setCampUpdate] = useState<CampAnnouncementContent | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    if (!user || !companyId) return;
    const { data: fam } = await supabase
      .from("families")
      .select("id, family_name, primary_contact_name")
      .eq("user_id", user.id)
      .eq("company_id", companyId)
      .maybeSingle();
    if (!fam) {
      setLoading(false);
      return;
    }
    setFamilyId(fam.id);
    setFamilyName(fam.family_name);
    setContactName(fam.primary_contact_name);

    try {
      await linkFamilyChildrenByGuardianEmail(supabase, fam.id);
    } catch (err) {
      console.warn("[ParentPortal] auto-link by guardian email failed:", err);
    }

    const { data: fc } = await supabase
      .from("family_children")
      .select(
        "child_id, children:child_id(id, name, grade, photo_url, status, season, person_id, divisions(name))",
      )
      .eq("family_id", fam.id);

    const linkedCampers: Camper[] = (fc ?? [])
      .map((row: { children: Parameters<typeof camperFromPortalChild>[0] }) =>
        camperFromPortalChild(row.children),
      )
      .filter((c): c is Camper => !!c)
      .sort((a, b) => a.name.localeCompare(b.name));
    const visibleCampers = campersForCurrentSeason(linkedCampers);
    const visibleIdByPerson = new Map(
      visibleCampers.map((camper) => [camper.person_id?.trim() || camper.name.trim().toLowerCase(), camper.id]),
    );
    const lessonCamperId = (id: string) => {
      const source = linkedCampers.find((camper) => camper.id === id);
      if (!source) return id;
      const key = source.person_id?.trim() || source.name.trim().toLowerCase();
      return visibleIdByPerson.get(key) ?? id;
    };

    const swimQuery = supabase
      .from("swim_lessons")
      .select("*")
      .order("scheduled_at", { ascending: true });

    const [{ data: p }, { data: a }, { data: ap }, { data: sl }, publishedUpdate] = await Promise.all([
      supabase
        .from("pickup_changes")
        .select("*")
        .eq("family_id", fam.id)
        .order("change_date", { ascending: false }),
      supabase
        .from("absences")
        .select("*")
        .eq("family_id", fam.id)
        .order("absence_date", { ascending: false }),
      supabase.from("authorized_pickups").select("*").eq("family_id", fam.id).order("full_name"),
      swimQuery,
      fetchLatestParentPortalHomeBulletin(supabase, companyId).catch(() => null),
    ]);

    setCampers(visibleCampers);
    setPickups(p ?? []);
    setAbsences(a ?? []);
    setAuthPickups(ap ?? []);
    setSwimLessons(
      ((sl ?? []) as SwimLesson[])
        .map((lesson) => ({
          ...lesson,
          camper_id: lessonCamperId(lesson.camper_id),
        }))
        .filter((lesson) => visibleCampers.some((camper) => camper.id === lesson.camper_id)),
    );
    setCampUpdate(
      publishedUpdate?.body?.trim()
        ? {
            title: publishedUpdate.title,
            body: publishedUpdate.body,
            publishedAt: publishedUpdate.published_at,
          }
        : null,
    );
    setLoading(false);
  };

  useEffect(() => {
    if (companyId) void loadAll();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [user, companyId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeView]);

  const handleSignOut = async () => {
    const isCampStaff = userIsCampStaff(userRoles);

    if (isCampStaff) {
      navigate("/");
      return;
    }

    await supabase.auth.signOut();
    const q = companySlug ? `?company=${encodeURIComponent(companySlug)}` : "";
    navigate(`/parents${q}`);
  };

  const sandboxTraining = isNestSandboxParentTraining(companySlug);
  const isCampStaff = userIsCampStaff(userRoles);

  if (sandboxTraining && isCampStaff && companyId && companySlug) {
    return (
      <ParentPortalSandboxStaffPreview
        companyId={companyId}
        companySlug={companySlug}
        companyName={companyName}
        themeColor={themeColor}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  if (loading) {
    return <ParentPortalSkeleton rootRef={themeRootRef} />;
  }

  if (!familyId || !companyId) {
    const linkAccount = async () => {
      const defaultName =
        (user?.user_metadata as { full_name?: string })?.full_name?.split(" ").slice(-1)[0] ||
        user?.email?.split("@")[0] ||
        "My";
      if (!companyId) {
        toast.error("Missing camp context");
        return;
      }
      const { error } = await supabase.rpc("register_parent_account", {
        _company_id: companyId,
        _family_name: defaultName,
        _primary_contact_name: (user?.user_metadata as Record<string, unknown>)?.full_name ?? null,
        _phone: null,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Family account created");
      setLoading(true);
      await loadAll();
    };

    return (
      <div
        ref={themeRootRef}
        className="parent-portal flex min-h-screen items-center justify-center pp-page-bg p-4"
      >
        <Card className="max-w-md rounded-3xl border-[hsl(var(--pp-border))] shadow-lg">
          <CardHeader>
            <CardTitle>Welcome to {companyName}</CardTitle>
            <CardDescription>
              Your account isn&apos;t linked to a family yet. Create your family profile to get started.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button
              onClick={linkAccount}
              className="pp-btn-primary rounded-xl"
            >
              Create family & continue
            </Button>
            <Button variant="outline" className="rounded-xl" onClick={handleSignOut}>
              Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const camperName = (id: string) => campers.find((x) => x.id === id)?.name ?? "—";

  const heroImageUrl = resolveParentPortalHeroImageUrl(companySlug);

  const sharedProps = {
    campName: companyName,
    contactName,
    companyId,
    familyId,
    campers,
    pickups,
    absences,
    authPickups,
    swimLessons,
    campUpdate,
    heroImageUrl,
    onSaved: loadAll,
    onNavigate: setActiveView,
    camperName,
  };

  return (
    <ParentPortalShell
      campName={companyName}
      familyName={familyName}
      contactName={contactName}
      themeColor={themeColor}
      companySlug={companySlug}
      activeView={activeView}
      onNavigate={setActiveView}
      onSignOut={handleSignOut}
      mainBackdropImageUrl={activeView === "home" ? heroImageUrl : null}
      mainBackdropTone="hero"
      flushMain={activeView === "messages"}
    >
      {activeView === "home" && <ParentHomeView {...sharedProps} />}
      {activeView === "campers" && <ParentCampersView {...sharedProps} />}
      {activeView === "messages" && (
        <ParentMessagesView companyId={companyId} companySlug={companySlug} />
      )}
      {activeView === "pickups" && <ParentPickupsView {...sharedProps} />}
      {activeView === "absences" && <ParentAbsencesView {...sharedProps} />}
      {activeView === "authorized" && <ParentAuthorizedView {...sharedProps} />}
      {activeView === "swim" && <ParentSwimView {...sharedProps} />}
    </ParentPortalShell>
  );
}
