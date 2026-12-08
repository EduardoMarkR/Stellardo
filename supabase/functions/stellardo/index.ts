import { createCloudHandler } from "../../../cloud-api.mjs";
import { createCloudStore } from "../../../cloud-storage.mjs";

const url = Deno.env.get("SUPABASE_URL");
const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const secret = Deno.env.get("SUPABASE_SECRET_KEYS");
const store = createCloudStore(url, legacy || (secret && Object.values(JSON.parse(secret))[0]));
const authKey = Deno.env.get("SUPABASE_ANON_KEY");

async function verifyAuth(jwt: string) {
  if (!authKey) throw Object.assign(new Error("Login novo indisponível."), { status: 503 });
  const unavailable = () => Object.assign(new Error("O serviço de autenticação está indisponível."), { status: 503 });
  let response;
  try {
    response = await fetch(url + "/auth/v1/user", {
      headers: { apikey: authKey, authorization: "Bearer " + jwt },
      signal: AbortSignal.timeout(8000),
    });
  } catch { throw unavailable(); }
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw unavailable();
  const user = await response.json();
  if (!user.email_confirmed_at || typeof user.email !== "string"
    || typeof user.id !== "string" || !/^[0-9a-f-]{36}$/i.test(user.id)) return null;
  return { authId: user.id, email: user.email.trim().toLowerCase(), displayName: user.user_metadata?.name };
}

async function sendCouplePush(tokens: string[]) {
  const expoToken = Deno.env.get("STELLARDO_EXPO_PUSH_ACCESS_TOKEN");
  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(expoToken && { Authorization: "Bearer " + expoToken }),
      },
      body: JSON.stringify(tokens.map(to => ({
        to, channelId: "avisos-do-casal", ttl: 43200,
        title: "Stellardo · Avisos do casal",
        body: "Abra o Stellardo para ver a atualização.",
      }))),
      signal: AbortSignal.timeout(4000),
    });
    const result = await response.json();
    if (!response.ok || result.data?.some((ticket: { status?: string }) => ticket.status === "error")) {
      console.warn("Stellardo: Expo não aceitou todos os avisos.");
    }
  } catch {
    console.warn("Stellardo: envio de aviso indisponível.");
  }
}

Deno.serve(createCloudHandler(store, verifyAuth, undefined, {
  publicSignup: Deno.env.get("STELLARDO_PUBLIC_SIGNUP") === "true",
  sendCouplePush,
}));
