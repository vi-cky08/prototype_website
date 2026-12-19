
import { profileToUser, supabase, throwSupabaseError } from "../lib/supabase";

export const getSuperAdminDashboard = async () => {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  throwSupabaseError(error);
  const users = data || [];
  return {
    stats: {
      totalUsers: users.filter((user) => ["client", "engineer"].includes(user.role)).length,
      totalAdmins: users.filter((user) => user.role === "admin").length,
      totalClients: users.filter((user) => user.role === "client").length,
      totalEngineers: users.filter((user) => user.role === "engineer").length,
      pendingUsers: users.filter((user) => user.status === "pending").length,
      activeUsers: users.filter((user) => user.is_active).length,
      inactiveUsers: users.filter((user) => !user.is_active).length,
    },
    recentUsers: users.slice(0, 10).map(profileToUser),
  };
};

export const getAdminDashboard = async () => {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  throwSupabaseError(error);
  const users = data || [];
  return {
    stats: {
      totalClients: users.filter((user) => user.role === "client").length,
      totalEngineers: users.filter((user) => user.role === "engineer").length,
      pendingUsers: users.filter((user) => user.status === "pending").length,
      activeUsers: users.filter((user) => ["client", "engineer"].includes(user.role) && user.status === "approved" && user.is_active).length,
      inactiveUsers: users.filter((user) => ["client", "engineer"].includes(user.role) && !user.is_active).length,
    },
    recentUsers: users
      .filter((user) => ["client", "engineer"].includes(user.role))
      .slice(0, 10)
      .map(profileToUser),
  };
};
