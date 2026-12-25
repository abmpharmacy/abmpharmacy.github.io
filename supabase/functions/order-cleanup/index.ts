import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://abmpharmacy.github.io",
  "https://abmpharmacy.lk",
]);

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://abmpharmacy.lk",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) {
      console.error("Missing built-in Supabase environment configuration");
      return respond({ error: "Server configuration incomplete" }, 500);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "cleanup") {
      const suppliedSecret = req.headers.get("x-cron-secret") || "";
      const { data: valid, error: secretError } = await admin.rpc(
        "verify_order_cleanup_secret",
        { candidate: suppliedSecret },
      );
      if (secretError || valid !== true) return respond({ error: "Forbidden" }, 403);
    } else if (action === "delete") {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.replace(/^Bearer\s+/i, "").trim();
      if (!token) return respond({ error: "Sign-in required" }, 401);

      // Verify the caller's access token against Supabase Auth using the service client.
      const { data: authData, error: authError } = await admin.auth.getUser(token);
      if (authError || !authData.user) return respond({ error: "Invalid staff session" }, 401);

      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .maybeSingle();
      if (profileError) {
        console.error("Staff profile lookup failed:", profileError.message, "user:", authData.user.id);
        return respond({ error: "Staff permission lookup failed" }, 500);
      }
      if (!profile) {
        console.error("No staff profile found for authenticated user:", authData.user.id);
        return respond({ error: "Staff profile not found" }, 403);
      }
      if (!["admin", "staff"].includes(profile.role)) {
        console.error("User role is not allowed to delete orders:", profile.role, "user:", authData.user.id);
        return respond({ error: "Account role is not allowed to delete orders" }, 403);
      }
      if (typeof body.order_no !== "string" || !body.order_no.trim()) {
        return respond({ error: "Missing order number" }, 400);
      }
    } else {
      return respond({ error: "Invalid action" }, 400);
    }

    let query = admin.from("orders").select("order_no, prescription_path");
    if (action === "delete") {
      query = query.eq("order_no", body.order_no.trim());
    } else {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 3);
      query = query.lt("created_at", cutoff.toISOString());
    }

    const { data: orders, error: selectError } = await query;
    if (selectError) throw selectError;
    if (!orders?.length) return respond({ success: true, deleted: 0, filesDeleted: 0 });

    const paths = [...new Set(orders
      .map((order) => order.prescription_path)
      .filter((path): path is string => typeof path === "string" && path.length > 0))];

    if (paths.length) {
      const { error: storageError } = await admin.storage.from("prescriptions").remove(paths);
      if (storageError) throw storageError;
    }

    const orderNos = orders.map((order) => order.order_no);
    const { error: deleteError } = await admin
      .from("orders")
      .delete()
      .in("order_no", orderNos);
    if (deleteError) throw deleteError;

    return respond({
      success: true,
      deleted: orderNos.length,
      filesDeleted: paths.length,
    });
  } catch (error) {
    console.error("Order cleanup failed:", error);
    return respond({ error: "Deletion failed. Check Edge Function logs." }, 500);
  }
});