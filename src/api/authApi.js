
import { profileToUser, supabase, throwSupabaseError } from "../lib/supabase";

export const signupUser = async ({ fullName, email, mobile, password }) => {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
      data: {
        full_name: fullName.trim(),
        mobile: mobile?.trim() || "",
      },
    },
  });
  throwSupabaseError(error);
  return data;
};

export const loginUser = async ({ email, password }) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  throwSupabaseError(error);

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", data.user.id)
    .single();
  throwSupabaseError(profileError);

  if (profile.status === "rejected") {
    await supabase.auth.signOut();
    throw new Error(profile.rejection_reason || "Your registration was rejected.");
  }
  if (profile.status === "suspended" || !profile.is_active) {
    await supabase.auth.signOut();
    throw new Error("Your account is suspended.");
  }
  return { user: profileToUser(profile) };
};

export const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { user: null };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (profileError || !profile) return { user: null };
  return { user: profileToUser(profile) };
};

export const logoutUser = async () => {
  const { error } = await supabase.auth.signOut();
  throwSupabaseError(error);
  return { success: true };
};
