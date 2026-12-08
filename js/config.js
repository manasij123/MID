/* ---------- server (Supabase) ----------
   Empty = no server: the app keeps its data only in this browser, as before.
   To use the server, fill in the two values from Supabase → Project Settings → API:
     url:     the "Project URL", e.g. https://abcdefgh.supabase.co
     anonKey: the "anon public" key (it is meant to be public; the database rules protect the data)
   NEVER put the "service_role" key here or anywhere in this website. */
window.MID_CLOUD=window.MID_CLOUD||{
  url:"https://gpnfpfiqcxybursxgkhz.supabase.co",
  anonKey:"sb_publishable_aS22B7hLeRqHJj4SOnD7jg_0hyCTm3u",
  // phone notifications: the PUBLIC half of the VAPID key pair (public by design; the private half is only a Supabase secret)
  pushKey:"BHqVRAI4bf7NyFwoBvR3R91Gb6IYcY104hng29bGOCUv7-DKbWQhGBG56leldr0TSBe1yzxX5Guzsry7sgts0CQ"
};
