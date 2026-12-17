import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useParentCompany } from "@/hooks/useParentCompany";
import { useParentPortalTheme } from "@/components/parentPortal/useParentPortalTheme";
import { userIsCampStaff } from "@/lib/parentPortalConstants";
import {
  parentPortalMainBackdropStyle,
  PP_AERIAL_GLASS_SURFACE,
  resolveParentPortalHeroImageUrl,
} from "@/lib/parentPortalTheme";
import { cn } from "@/lib/utils";
import { NestAppDownloadBadges } from "@/components/parentPortal/AppStoreDownloadBadge";
import { LoginAudienceToggle } from "@/components/parentPortal/LoginAudienceToggle";
import { NestSandboxParentFlowGuide } from "@/components/parentPortal/NestSandboxParentFlowGuide";
import { isNestSandboxParentTraining } from "@/lib/nestSandboxParentDemo";
import {
  ensureParentAccount,
  lookupParentCampByEmail,
  PARENT_EMAIL_CONFIRM_URL,
  parentEmailIsConfirmed,
} from "@/lib/parentFamilyLink";

export default function ParentAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userRoles, loading: authLoading } = useAuth();
  const { companyId, companySlug, companyName, themeColor, loading: companyLoading } =
    useParentCompany();
  const rootRef = useParentPortalTheme(themeColor, companySlug);

  const setCampSlug = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("company", slug);
    if (location.pathname === "/auth") next.set("role", "parent");
    else next.delete("role");
    setSearchParams(next, { replace: true });
  };

  const [loading, setLoading] = useState(false);

  const resolveCamp = async (raw: string) => {
    const match = await lookupParentCampByEmail(supabase, raw);
    if (match?.slug) setCampSlug(match.slug);
    return match;
  };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [suEmail, setSuEmail] = useState("");
  const [suPassword, setSuPassword] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (authLoading) return;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session && !parentEmailIsConfirmed(session.user)) {
        await supabase.auth.signOut();
        return;
      }
      if (!session) return;
      // Staff already signed into The Nest should preview login/signup, not skip to portal.
      if (userIsCampStaff(userRoles)) return;
      let slug = companySlug;
      let campId = companyId;
      if (!slug || !campId) {
        const { data } = await supabase.rpc("parent_camp_for_my_email");
        const row = (Array.isArray(data) ? data[0] : null) as { slug?: string; company_id?: string } | null;
        slug = row?.slug ?? slug;
        campId = row?.company_id ?? campId;
      }
      if (campId) {
        try {
          await ensureParentAccount(supabase, campId);
        } catch (err) {
          console.warn("[ParentAuth] family setup failed:", err);
        }
      }
      const q = slug ? `?company=${encodeURIComponent(slug)}` : "";
      navigate(`/parents/portal${q}`, { replace: true });
    });
  }, [navigate, companySlug, userRoles, authLoading]);

  const portalPath = companySlug
    ? `/parents/portal?company=${encodeURIComponent(companySlug)}`
    : "/parents/portal";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const match = await resolveCamp(email);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const needsConfirm = /confirm/i.test(error.message);
      toast.error(
        needsConfirm
          ? "Confirm your email first. Open the verification link, then sign in."
          : error.message,
      );
      setLoading(false);
      return;
    }
    if (!parentEmailIsConfirmed(data.user)) {
      await supabase.auth.signOut();
      toast.error("Confirm your email first. Open the verification link, then sign in.");
      setLoading(false);
      return;
    }
    const campId = match?.company_id ?? companyId;
    if (!campId) {
      await supabase.auth.signOut();
      toast.error("This email isn't on a camper yet.");
      setLoading(false);
      return;
    }
    try {
      await ensureParentAccount(supabase, campId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open the family portal.");
      setLoading(false);
      return;
    }
    const slug = match?.slug ?? companySlug;
    navigate(slug ? `/parents/portal?company=${encodeURIComponent(slug)}` : "/parents/portal");
    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const match = await resolveCamp(suEmail);
    if (!match) {
      toast.error("Use the email already on your camper. That email chooses the camp.");
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: suEmail.trim(),
      password: suPassword,
      options: {
        data: { full_name: contactName, family_name: familyName, phone },
        emailRedirectTo: PARENT_EMAIL_CONFIRM_URL,
      },
    });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    if (!data.session || !parentEmailIsConfirmed(data.user)) {
      if (data.session) await supabase.auth.signOut();
      toast.success("Check your email and open the verification link, then sign in.");
      setLoading(false);
      return;
    }
    const { error: rpcErr } = await supabase.rpc("register_parent_account", {
      _company_id: match.company_id,
      _family_name: familyName,
      _primary_contact_name: contactName,
      _phone: phone,
    });
    if (rpcErr) {
      toast.error(rpcErr.message);
      setLoading(false);
      return;
    }
    toast.success("Welcome! Your parent account is ready.");
    navigate(`/parents/portal?company=${encodeURIComponent(match.slug)}`);
    setLoading(false);
  };

  const handleForgotPassword = async () => {
    if (!email) return toast.error("Enter your email first");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/update-password`,
    });
    if (error) toast.error(error.message);
    else toast.success("Password reset email sent");
  };

  if (companyLoading || authLoading) {
    return (
      <div className="parent-portal flex min-h-screen items-center justify-center pp-page-bg pp-text-muted">
        Loading…
      </div>
    );
  }

  const isStaffPreview = userIsCampStaff(userRoles);
  const sandboxTraining = isNestSandboxParentTraining(companySlug);
  const heroImageUrl = resolveParentPortalHeroImageUrl(companySlug);
  const hasPhotoBg = Boolean(heroImageUrl?.trim());

  return (
    <div
      ref={rootRef}
      className={cn("parent-portal relative min-h-screen overflow-hidden", !hasPhotoBg && "pp-page-bg")}
    >
      {hasPhotoBg ? (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0"
          style={parentPortalMainBackdropStyle(heroImageUrl!)}
        />
      ) : null}
      <div className="relative z-30 flex justify-center px-4 pt-5">
        <LoginAudienceToggle
          audience="parent"
          onAudienceChange={(next) => {
            if (next === "staff") navigate("/auth");
          }}
        />
      </div>
      {isStaffPreview && (
        <div className="relative z-20 border-b border-[hsl(var(--pp-brand)/0.15)] bg-white/95 px-4 py-3 shadow-sm backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm pp-text-muted">
              <span className="font-medium text-foreground">Staff preview</span> — this is the login and
              signup page parents see.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => navigate("/")}
              >
                Back to The Nest
              </Button>
              <Button
                type="button"
                size="sm"
                className="pp-btn-primary rounded-full"
                onClick={() => navigate(portalPath)}
              >
                Open family portal
              </Button>
            </div>
          </div>
        </div>
      )}
      {!hasPhotoBg ? (
        <div className="pointer-events-none absolute inset-0">
          <div className="pp-accent-blur-a absolute -right-20 top-0 h-72 w-72 rounded-full blur-3xl" />
          <div className="pp-accent-blur-b absolute bottom-0 left-0 h-64 w-64 rounded-full blur-3xl" />
        </div>
      ) : null}

      {sandboxTraining && companyId && companySlug ? (
        <div className="relative z-20 mx-auto max-w-6xl px-4 pt-6 lg:px-8">
          <NestSandboxParentFlowGuide
            companyId={companyId}
            companySlug={companySlug}
            staffSignedIn={isStaffPreview}
          />
        </div>
      ) : null}

      <div className="relative z-10 mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        <section className={cn("hidden lg:block", hasPhotoBg && "text-white drop-shadow-md")}>
          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium shadow-sm",
              hasPhotoBg
                ? "border border-white/25 bg-white/15 text-white/95 backdrop-blur-sm"
                : "bg-white/80 pp-text-muted",
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Family portal
          </div>
          <h1
            className={cn(
              "mt-6 text-4xl font-semibold tracking-tight xl:text-5xl",
              hasPhotoBg && "drop-shadow-lg",
            )}
          >
            {companyId ? `Your family's home at ${companyName}` : "Family portal"}
          </h1>
          <p
            className={cn(
              "mt-4 max-w-lg text-base leading-relaxed",
              hasPhotoBg ? "text-white/90" : "pp-text-muted",
            )}
          >
            Manage pickups, report absences, update authorized adults, and confirm swim lessons — all in one
            thoughtfully designed place built for camp families.
          </p>
          <ul className={cn("mt-8 space-y-3 text-sm", hasPhotoBg ? "text-white/90" : "pp-text-muted")}>
            <li className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-xl",
                  hasPhotoBg
                    ? "border border-white/30 bg-white/20 text-white"
                    : "bg-[hsl(var(--pp-brand-soft))] text-[hsl(var(--pp-brand))]",
                )}
              >
                ✓
              </span>
              See today&apos;s schedule at a glance
            </li>
            <li className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-xl",
                  hasPhotoBg
                    ? "border border-white/30 bg-white/20 text-white"
                    : "bg-[hsl(var(--pp-brand-soft))] text-[hsl(var(--pp-brand))]",
                )}
              >
                ✓
              </span>
              Submit pickup and absence requests
            </li>
            <li className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-xl",
                  hasPhotoBg
                    ? "border border-white/30 bg-white/20 text-white"
                    : "bg-[hsl(var(--pp-brand-muted))] text-[hsl(var(--pp-brand-dark))]",
                )}
              >
                ✓
              </span>
              Keep authorized pickup contacts up to date
            </li>
          </ul>
          <div
            className={cn(
              "mt-10 border-t pt-8",
              hasPhotoBg ? "border-white/25" : "border-[hsl(var(--pp-border))]",
            )}
          >
            <p className={cn("text-sm font-medium", hasPhotoBg ? "text-white" : "text-slate-700")}>
              Get The Nest on your phone
            </p>
            <p className={cn("mt-1 max-w-sm text-sm", hasPhotoBg ? "text-white/85" : "pp-text-muted")}>
              Download the app for iPhone or Android for pickups, absences, and camp updates on the go.
            </p>
            <NestAppDownloadBadges className="mt-4" />
          </div>
        </section>

        <section className={cn("lg:hidden", hasPhotoBg && "text-white drop-shadow-md")}>
          {hasPhotoBg ? (
            <div className="mb-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white/95 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Family portal
              </div>
              <h1 className="mt-4 text-2xl font-bold leading-tight tracking-tight drop-shadow-lg">
                {companyId ? `Your family's home at ${companyName}` : "Family portal"}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/90">
                Pickups, absences, authorized adults, and swim lessons — all in one place.
              </p>
            </div>
          ) : (
            <div className="pp-hero mb-6 rounded-[1.75rem] px-6 py-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
                <Sparkles className="h-3.5 w-3.5" />
                Family portal
              </div>
              <h1 className="mt-4 text-2xl font-bold leading-tight tracking-tight">
                {companyId ? `Your family's home at ${companyName}` : "Family portal"}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                Pickups, absences, authorized adults, and swim lessons — all in one place.
              </p>
            </div>
          )}
        </section>

        <section
          className={cn(
            "mx-auto w-full max-w-md rounded-[1.75rem] p-6 shadow-xl md:p-8",
            hasPhotoBg ? PP_AERIAL_GLASS_SURFACE : "pp-glass",
          )}
        >
          <div className="mb-6 flex items-center gap-3">
            <div className="pp-brand-bg flex h-12 w-12 items-center justify-center rounded-2xl">
              <Shield className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{companyId ? companyName : "Family portal"}</p>
              <p className="pp-text-muted text-xs">
                {companyId
                  ? "Parent sign in"
                  : "Use the email on your camper. That email opens the right camp."}
              </p>
            </div>
          </div>

          <Tabs defaultValue="login">
            <TabsList className="grid w-full grid-cols-2 rounded-xl bg-[hsl(var(--pp-brand-subtle))]">
              <TabsTrigger value="login" className="rounded-lg">
                Log in
              </TabsTrigger>
              <TabsTrigger value="signup" className="rounded-lg">
                Sign up
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="pl-email">Email</Label>
                  <Input
                    id="pl-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => {
                      void resolveCamp(email);
                    }}
                    required
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pl-password">Password</Label>
                  <Input
                    id="pl-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="rounded-xl"
                  />
                </div>
                <Button
                  type="submit"
                  className="pp-btn-primary w-full rounded-xl"
                  disabled={loading}
                >
                  {loading ? "Signing in..." : "Sign in"}
                </Button>
                <Button
                  type="button"
                  variant="link"
                  className="w-full text-xs"
                  onClick={handleForgotPassword}
                >
                  Forgot password?
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="mt-5 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="ps-family">Family last name</Label>
                  <Input
                    id="ps-family"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    required
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ps-contact">Your full name</Label>
                  <Input
                    id="ps-contact"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    required
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ps-phone">Phone</Label>
                  <Input
                    id="ps-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ps-email">Email</Label>
                  <Input
                    id="ps-email"
                    type="email"
                    value={suEmail}
                    onChange={(e) => setSuEmail(e.target.value)}
                    onBlur={() => {
                      void resolveCamp(suEmail);
                    }}
                    required
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ps-password">Password</Label>
                  <Input
                    id="ps-password"
                    type="password"
                    value={suPassword}
                    onChange={(e) => setSuPassword(e.target.value)}
                    minLength={6}
                    required
                    className="rounded-xl"
                  />
                </div>
                <Button
                  type="submit"
                  className="pp-btn-primary w-full rounded-xl"
                  disabled={loading}
                >
                  {loading ? "Creating account..." : "Create parent account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="mt-8 border-t border-[hsl(var(--pp-border))] pt-6 text-center">
            <p className="text-sm font-medium text-slate-700">Prefer the app?</p>
            <p className="mt-1 text-xs pp-text-muted">Download The Nest for iPhone or Android</p>
            <NestAppDownloadBadges className="mt-3 justify-center" />
          </div>
        </section>
      </div>
    </div>
  );
}
