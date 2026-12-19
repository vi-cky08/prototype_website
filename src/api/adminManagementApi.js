import { profileToUser, supabase, throwSupabaseError } from "../lib/supabase";

export const createAdmin = async (data) => {
  const { data: result, error } = await supabase.functions.invoke("create-admin", {
    body: data,
  });
  throwSupabaseError(error);
  return result;
};

export const getAdmins = async () => {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("role", "admin")
    .order("created_at", { ascending: false });
  throwSupabaseError(error);
  return { admins: data.map(profileToUser) };
};

export const deactivateAdmin = async (id) => {
  const { data, error } = await supabase
    .from("profiles")
    .update({ status: "suspended", is_active: false })
    .eq("user_id", id)
    .eq("role", "admin")
    .select("user_id")
    .maybeSingle();
  throwSupabaseError(error);
  if (!data) throw new Error("Admin not found or cannot be deactivated.");
  return { success: true, message: "Admin deactivated successfully." };
};
