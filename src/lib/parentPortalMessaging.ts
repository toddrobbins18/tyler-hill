import type { SupabaseClient } from "@supabase/supabase-js";

export type ParentPortalThreadRow = {
  child_id: string;
  child_name: string;
  group_name: string | null;
  division_leader_user_id: string | null;
  division_leader_name: string | null;
  thread_root_id: string | null;
  latest_preview: string | null;
  latest_at: string | null;
};

/** Chat list title — the person you are messaging (division leader). */
export function parentPortalThreadListTitle(row: ParentPortalThreadRow): string {
  return row.division_leader_name?.trim() || row.child_name.trim() || "Division leader";
}

/** Chat list subtitle — which camper this thread is about. */
export function parentPortalThreadListSubtitle(row: ParentPortalThreadRow): string {
  const child = row.child_name.trim();
  if (!row.division_leader_user_id) return "Division leader not assigned yet";
  return child ? child : "Division leader";
}

export async function listParentPortalThreads(
  supabase: SupabaseClient,
  companyId: string,
): Promise<{ rows: ParentPortalThreadRow[]; error: string | null }> {
  const { data, error } = await supabase.rpc("list_parent_portal_message_threads", {
    _company_id: companyId,
  });
  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []) as ParentPortalThreadRow[], error: null };
}

export async function openParentDivisionLeaderThread(
  supabase: SupabaseClient,
  childId: string,
): Promise<{ threadRootId: string | null; error: string | null }> {
  const { data, error } = await supabase.rpc("get_or_create_parent_division_leader_thread", {
    _child_id: childId,
  });
  if (error) return { threadRootId: null, error: error.message };
  return { threadRootId: data as string, error: null };
}

export async function fetchMessageRootById(
  supabase: SupabaseClient,
  messageId: string,
): Promise<{ message: Record<string, unknown> | null; error: string | null }> {
  const { data, error } = await supabase.from("messages").select("*").eq("id", messageId).maybeSingle();
  if (error) return { message: null, error: error.message };
  return { message: data as Record<string, unknown> | null, error: null };
}

export type ParentPortalMediaRow = {
  message_id: string;
  thread_root_id: string;
  child_id: string | null;
  child_name: string | null;
  sender_id: string | null;
  message_kind: string | null;
  media_storage_path: string | null;
  media_mime: string | null;
  media_file_name: string | null;
  content: string | null;
  created_at: string;
};

export async function listParentPortalMedia(
  supabase: SupabaseClient,
  companyId: string,
): Promise<{ rows: ParentPortalMediaRow[]; error: string | null }> {
  const { data, error } = await supabase.rpc("list_parent_portal_media", {
    _company_id: companyId,
  });
  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []) as ParentPortalMediaRow[], error: null };
}

export type StaffParentPortalThreadRow = {
  thread_root_id: string;
  child_id: string | null;
  child_name: string | null;
  family_id: string | null;
  parent_user_id: string | null;
  parent_display_name: string | null;
  subject: string | null;
  latest_preview: string | null;
  latest_at: string | null;
  unread_for_staff: number;
};

export async function listStaffParentPortalInbox(
  supabase: SupabaseClient,
  companyId: string,
): Promise<{ rows: StaffParentPortalThreadRow[]; error: string | null }> {
  const { data, error } = await supabase.rpc("list_staff_parent_portal_inbox", {
    _company_id: companyId,
  });
  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []) as StaffParentPortalThreadRow[], error: null };
}

export const PARENT_DIVISION_LEADER_THREAD_KIND = "parent_division_leader";

export type ParentAudienceKind = "group" | "bus";

export type ParentAudienceChatRow = {
  audience_label: string;
  leader_user_id: string;
  leader_name: string | null;
  camper_names: string | null;
  thread_root_id: string | null;
  latest_preview: string | null;
  latest_at: string | null;
};

export type GroupLeaderPermissionRow = {
  user_id: string;
  group_name: string;
  can_access: boolean;
};

type LooseRpc = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
};

function looseRpc(supabase: SupabaseClient) {
  return (supabase as unknown as LooseRpc).rpc.bind(supabase);
}

export function isMissingPortalRpc(error: string | null): boolean {
  if (!error) return false;
  const text = error.toLowerCase();
  return text.includes("could not find the function") || text.includes("schema cache");
}

export function parentChatPreview(text: string | null | undefined, fallback = "No messages yet"): string {
  const value = (text ?? "").trim();
  if (
    !value ||
    value.startsWith("Group chat for ") ||
    value.startsWith("Bus chat for ") ||
    value.startsWith("Parent portal thread for ")
  ) {
    return fallback;
  }
  return value;
}

export async function listParentAudienceChats(
  supabase: SupabaseClient,
  companyId: string,
  kind: ParentAudienceKind,
): Promise<{ rows: ParentAudienceChatRow[]; error: string | null }> {
  const { data, error } = await looseRpc(supabase)("list_parent_portal_audience_chats", {
    _company_id: companyId,
    _kind: kind,
  });
  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []) as ParentAudienceChatRow[], error: null };
}

export async function openParentAudienceChat(
  supabase: SupabaseClient,
  companyId: string,
  kind: ParentAudienceKind,
  label: string,
): Promise<{ threadRootId: string | null; error: string | null }> {
  const { data, error } = await looseRpc(supabase)("get_or_create_parent_audience_chat", {
    _company_id: companyId,
    _kind: kind,
    _label: label,
  });
  if (error) return { threadRootId: null, error: error.message };
  return { threadRootId: data as string, error: null };
}

export async function listDayCampGroupNames(
  supabase: SupabaseClient,
  companyId: string,
): Promise<{ names: string[]; error: string | null }> {
  const { data, error } = await looseRpc(supabase)("list_day_camp_group_names", {
    _company_id: companyId,
  });
  if (error) return { names: [], error: error.message };
  return { names: ((data ?? []) as { group_name: string }[]).map((row) => row.group_name), error: null };
}

export async function listGroupLeaderPermissions(
  supabase: SupabaseClient,
  companyId: string,
): Promise<{ rows: GroupLeaderPermissionRow[]; error: string | null }> {
  const { data, error } = await looseRpc(supabase)("list_group_leader_permissions", {
    _company_id: companyId,
  });
  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []) as GroupLeaderPermissionRow[], error: null };
}

export async function setGroupLeaderPermission(
  supabase: SupabaseClient,
  input: { userId: string; companyId: string; groupName: string; canAccess: boolean },
): Promise<{ error: string | null }> {
  const { error } = await looseRpc(supabase)("set_group_leader_permission", {
    _user_id: input.userId,
    _company_id: input.companyId,
    _group_name: input.groupName,
    _can_access: input.canAccess,
  });
  return { error: error?.message ?? null };
}
