import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function requiredText(value: unknown, label: string, maximum = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maximum) {
    throw new Error(`${label} est obligatoire (maximum ${maximum} caractères).`);
  }
  return value.trim();
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Méthode non autorisée." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond({ error: "La fonction doit être configurée côté Supabase." }, 500);
  }
  if (!authorization) return respond({ error: "Connexion administrateur requise." }, 401);

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) return respond({ error: "Session administrateur invalide." }, 401);

  const { data: callerProfile, error: profileError } = await caller
    .from("profiles")
    .select("role, active")
    .eq("id", userData.user.id)
    .single();
  if (profileError || callerProfile?.role !== "admin" || !callerProfile.active) {
    return respond({ error: "Action réservée à un administrateur actif." }, 403);
  }

  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return respond({ error: "Requête JSON invalide." }, 400);
  }

  let email: string;
  let ownerName: string;
  let phone: string;
  let shopName: string;
  try {
    email = requiredText(input.email, "L’e-mail", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Adresse e-mail invalide.");
    ownerName = requiredText(input.owner_name, "Le nom du propriétaire", 120);
    phone = requiredText(input.phone, "Le téléphone", 30);
    shopName = requiredText(input.shop_name, "Le nom de la boutique", 120);
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Informations invalides." }, 400);
  }

  const address = typeof input.address === "string" ? input.address.trim().slice(0, 200) : "";
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 1000) : "";
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let ownerId: string | null = null;
  let shopId: string | null = null;
  try {
    const temporaryPassword = `Pm-${crypto.randomUUID()}-9!`;
    const { data: createdUser, error: createUserError } = await admin.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { full_name: ownerName, phone },
    });
    if (createUserError) throw createUserError;
    ownerId = createdUser.user.id;

    const { error: roleError } = await admin
      .from("profiles")
      .update({ full_name: ownerName, phone, role: "merchant" })
      .eq("id", ownerId);
    if (roleError) throw roleError;

    const { data: newShop, error: shopError } = await admin
      .from("shops")
      .insert({ name: shopName, description, status: "pending" })
      .select("id")
      .single();
    if (shopError) throw shopError;
    shopId = newShop.id;

    const { error: privateError } = await admin.from("shop_private").insert({
      shop_id: shopId,
      owner_id: ownerId,
      owner_name: ownerName,
      phone,
      email,
      address,
    });
    if (privateError) throw privateError;

    return respond({
      credentials: {
        email,
        temporary_password: temporaryPassword,
        owner_name: ownerName,
        phone,
        shop_name: shopName,
        address,
        created_at: new Date().toISOString(),
      },
    }, 201);
  } catch (error) {
    if (shopId) await admin.from("shops").delete().eq("id", shopId);
    if (ownerId) await admin.auth.admin.deleteUser(ownerId);
    return respond({
      error: error instanceof Error ? error.message : "Création du compte boutique impossible.",
    }, 400);
  }
});
