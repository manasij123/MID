// MID: send a phone notification to every member's device except the sender's.
// Only the admin may call it. Deploy as the Edge Function "mid-push" (steps in README → Notifications).
// Needs the secrets VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (and optionally VAPID_SUBJECT).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are given to Edge Functions by Supabase itself;
// they stay on the server and are never part of the website.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // who is calling: must be signed in and be the admin
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error || !user) return json({ error: "Not signed in" }, 401);
    const { data: me } = await db.from("mid_members").select("role").eq("user_id", user.id).maybeSingle();
    if (!me || me.role !== "admin") return json({ error: "Only the admin can send notifications" }, 403);

    const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
    if (!pub || !priv) return json({ error: "The VAPID keys are not set on the server" }, 500);
    webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "https://manasij123.github.io/MID/", pub, priv);

    const b = await req.json().catch(() => ({}));
    const msg = JSON.stringify({
      title: String(b.title || "MID").slice(0, 80),
      body: String(b.body || "").slice(0, 240),
      url: typeof b.url === "string" && b.url.startsWith("./") ? b.url : "./",
    });

    const { data: subs } = await db.from("mid_push").select("endpoint,sub").neq("user_id", user.id);
    let sent = 0;
    const gone: string[] = [];
    await Promise.all((subs || []).map(async (s) => {
      try { await webpush.sendNotification(s.sub, msg, { TTL: 86400 }); sent++; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) gone.push(s.endpoint); }
    }));
    if (gone.length) await db.from("mid_push").delete().in("endpoint", gone);   // phones that turned it off
    return json({ sent, devices: (subs || []).length, removed: gone.length });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
