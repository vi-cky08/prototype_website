import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const allowedOrigins = new Set([
  "https://vi-cky08.github.io",
  "http://localhost:5173",
]);

const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://vi-cky08.github.io",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });

Deno.serve(async (request) => {
  const origin = request.headers.get("origin") ?? "";
  if (request.method === "OPTIONS") return json({}, 200, origin);
  if (request.method !== "POST") return json({ message: "Method not allowed." }, 405, origin);

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ message: "Authentication required." }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  const secretKey = secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !secretKey) {
    return json({ message: "Supabase server configuration is incomplete." }, 500, origin);
  }

  const adminClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const accessToken = authorization.slice("Bearer ".length);
  const { data: authData, error: authError } = await adminClient.auth.getUser(accessToken);
  if (authError || !authData.user) {
    return json({ message: "Your session is invalid or expired." }, 401, origin);
  }

  const { data: actor, error: actorError } = await adminClient
    .from("profiles")
    .select("role,status,is_active")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (actorError || actor?.role !== "superadmin" || actor.status !== "approved" || !actor.is_active) {
    return json({ message: "Only an active superadmin can create administrators." }, 403, origin);
  }

  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return json({ message: "Invalid request body." }, 400, origin);
  }

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const mobile = typeof input.mobile === "string" ? input.mobile.trim() : "";
  if (!fullName || !email || password.length < 12 || password.length > 72) {
    return json({ message: "Provide a name, email, and a password between 12 and 72 characters." }, 400, origin);
  }

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, mobile },
  });
  if (createError || !created.user) {
    return json({ message: createError?.message ?? "Unable to create administrator." }, 400, origin);
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .update({
      role: "admin",
      status: "approved",
      is_active: true,
      created_by: authData.user.id,
    })
    .eq("user_id", created.user.id)
    .select("user_id,full_name,email,role,status")
    .single();

  if (profileError) {
    await adminClient.auth.admin.deleteUser(created.user.id);
    return json({ message: "Administrator profile setup failed." }, 500, origin);
  }

  return json({
    success: true,
    message: "Admin created successfully.",
    admin: {
      id: profile.user_id,
      fullName: profile.full_name,
      email: profile.email,
      role: profile.role,
      status: profile.status,
    },
  }, 201, origin);
});
