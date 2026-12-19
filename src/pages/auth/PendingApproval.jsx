import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";

import {
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";

export default function PendingApproval() {
  const { user } = useAuth();

  const [status, setStatus] = useState(user?.status || "pending");

  const [message, setMessage] = useState(
    user?.status === "rejected"
      ? user.rejectionReason || "Your registration was rejected."
      : user?.status === "approved"
      ? "Your account has been approved. You can now log in."
      : "Your registration is waiting for admin approval."
  );

  useEffect(() => {
    setStatus(user?.status || "pending");
    if (user?.status === "rejected") {
      setMessage(user.rejectionReason || "Your registration was rejected.");
    } else if (user?.status === "approved") {
      setMessage(`Your account has been approved as ${user.role}. You can now log in.`);
    } else {
      setMessage("Your registration is waiting for admin approval.");
    }
  }, [user?.status, user?.role, user?.rejectionReason]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const channel = supabase
      .channel(`profile-status-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `user_id=eq.${user.id}`,
        },
        ({ new: profile }) => {
          setStatus(profile.status);
          setMessage(
            profile.status === "rejected"
              ? profile.rejection_reason || "Your registration was rejected."
              : profile.status === "approved"
              ? `Your account has been approved as ${profile.role}. You can now log in.`
              : "Your registration is waiting for admin approval."
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">

      <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-lg">

        {status === "pending" && (
          <Clock className="mx-auto mb-5 text-amber-500" size={55} />
        )}

        {status === "approved" && (
          <CheckCircle className="mx-auto mb-5 text-green-600" size={55} />
        )}

        {status === "rejected" && (
          <XCircle className="mx-auto mb-5 text-red-600" size={55} />
        )}

        <h1 className="text-2xl font-bold text-slate-900">

          {status === "pending"
            ? "Registration Under Review"
            : status === "approved"
            ? "Account Approved!"
            : "Registration Rejected"}

        </h1>

        <p className="mt-4 text-slate-600">
          {message}
        </p>

        {status === "pending" && (
          <p className="mt-4 text-sm text-amber-600">
            Please wait. Our Admin team is reviewing your registration.
          </p>
        )}

        {status === "approved" && (
          <Link
            to="/login"
            className="mt-7 inline-block rounded-lg bg-[#102f62] px-7 py-3 font-semibold text-white"
          >
            Login Now
          </Link>
        )}

        {status === "rejected" && (
          <Link
            to="/contact"
            className="mt-7 inline-block rounded-lg bg-[#102f62] px-7 py-3 font-semibold text-white"
          >
            Contact Support
          </Link>
        )}

      </div>
    </main>
  );
}
