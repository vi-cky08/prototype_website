
import { profileToUser, supabase, throwSupabaseError } from "../lib/supabase";

export const getPendingUsers = async () => {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("status", "pending")
    .is("role", null)
    .order("created_at", { ascending: false });
  throwSupabaseError(error);
  return { users: data.map(profileToUser) };
};

export const approveUser = async (userId, role) => {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  throwSupabaseError(authError);
  const { data, error } = await supabase
    .from("profiles")
    .update({
      role,
      status: "approved",
      is_active: true,
      approved_by: authData.user.id,
      approved_at: new Date().toISOString(),
      rejection_reason: "",
    })
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("user_id")
    .maybeSingle();
  throwSupabaseError(error);
  if (!data) throw new Error("Pending registration not found.");
  return { success: true, message: "User approved successfully." };
};

export const rejectUser = async (userId, reason) => {
  const { data, error } = await supabase
    .from("profiles")
    .update({
      status: "rejected",
      is_active: false,
      rejection_reason: reason?.trim() || "Registration not approved.",
    })
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("user_id")
    .maybeSingle();
  throwSupabaseError(error);
  if (!data) throw new Error("Pending user not found.");
  return { success: true, message: "Registration rejected successfully." };
};
