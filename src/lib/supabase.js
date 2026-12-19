import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://nxklojjyppnchummwkzg.supabase.co";
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_Q9Ss51czpUnYwm2pWHbAOQ_poQAX5vH";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export const profileToUser = (profile) => ({
  id: profile.user_id,
  _id: profile.user_id,
  fullName: profile.full_name,
  email: profile.email,
  mobile: profile.mobile,
  role: profile.role,
  status: profile.status,
  isActive: profile.is_active,
  createdAt: profile.created_at,
  rejectionReason: profile.rejection_reason,
});

export const throwSupabaseError = (error) => {
  if (!error) return;
  throw new Error(error.message || "The request could not be completed.");
};
