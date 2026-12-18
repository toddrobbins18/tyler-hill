import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const auth = req.headers.get("Authorization") ?? "";
    if (!serviceKey || auth !== `Bearer ${serviceKey}`) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const userIds = [...new Set(
      (Array.isArray(body.user_ids) ? body.user_ids : [])
        .map((id: unknown) => String(id ?? "").trim())
        .filter((id: string) => UUID_RE.test(id)),
    )].slice(0, 500);
    const title = String(body.title ?? "New message").slice(0, 120);
    const messageBody = String(body.body ?? "").slice(0, 240);
    const data = body.data && typeof body.data === "object" ? body.data : {};

    if (userIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0, reason: "no_users" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      serviceKey,
    );

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("expo_push_token")
      .in("id", userIds)
      .not("expo_push_token", "is", null);

    if (error) throw error;

    const tokens = [
      ...new Set(
        (profiles ?? [])
          .map((p) => p.expo_push_token as string | null)
          .filter((t): t is string => !!t && t.startsWith("ExponentPushToken")),
      ),
    ];

    if (tokens.length === 0) {
      return new Response(JSON.stringify({ sent: 0, reason: "no_tokens" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const messages = tokens.map((to) => ({
      to,
      title,
      body: messageBody || "You have a new notification.",
      data,
      sound: "default" as const,
      priority: "high" as const,
      channelId: "default",
    }));

    const tickets = [];
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const expoRes = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(chunk),
      });
      const expoJson = await expoRes.json().catch(() => ({}));
      tickets.push(expoJson);
    }

    return new Response(
      JSON.stringify({ sent: tokens.length, tickets }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("[send-user-expo-push]", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
