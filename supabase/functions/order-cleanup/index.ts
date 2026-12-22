import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://abmpharmacy.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const staffUserId = Deno.env.get("STAFF_USER_ID");
    const cronSecret = Deno.env.get("CRON_SECRET");

    if (!supabaseUrl || !anonKey || !serviceKey || !staffUserId || !cronSecret) {
      console.error("Missing required Edge Function environment configuration");
      return respond({ error: "Server configuration incomplete" }, 500);
    }

    const isCron = req.headers.get("x-cron-secret") === cronSecret;
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "cleanup") {
      if (!isCron) return respond({ error: "Forbidden" }, 403);
    } else if (action === "delete") {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.replace(/^Bearer\\s+/i, "");
      if (!token) return respond({ error: "Sign-in required" }, 401);

      const authClient = createClient(supabaseUrl, anonKey);
      const { data, error } = await authClient.auth.getUser(token);
      if (error || data.user?.id !== staffUserId) {
        return respond({ error: "Not authorized to delete orders" }, 403);
      }
      if (typeof body.order_id !== "string" || !body.order_id) {
        return respond({ error: "Missing order ID" }, 400);
      }
    } else {
      return respond({ error: "Invalid action" }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let query = admin
      .from("orders")
      .select("id, prescription_path");

    if (action === "delete") {
      query = query.eq("id", body.order_id);
    } else {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 3);
      query = query.lt("created_at", cutoff.toISOString());
    }

    const { data: orders, error: selectError } = await query;
    if (selectError) throw selectError;
    if (!orders?.length) {
      return respond({ success: true, deleted: 0, filesDeleted: 0 });
    }

    const paths = [...new Set(orders
      .map((order) => order.prescription_path)
      .filter((path): path is string => typeof path === "string" && path.length > 0))];

    if (paths.length) {
      const { error: storageError } = await admin.storage
        .from("prescriptions")
        .remove(paths);
      if (storageError) throw storageError;
    }

    const ids = orders.map((order) => order.id);
    const { error: deleteError } = await admin
      .from("orders")
      .delete()
      .in("id", ids);
    if (deleteError) throw deleteError;

    return respond({
      success: true,
      deleted: ids.length,
      filesDeleted: paths.length,
    });
  } catch (error) {
    console.error("Order cleanup failed:", error);
    return respond({ error: "Deletion failed. Check Edge Function logs." }, 500);
  }
});
