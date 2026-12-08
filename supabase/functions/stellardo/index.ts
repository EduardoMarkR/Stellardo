import { createCloudHandler } from "../../../cloud-api.mjs";
import { createCloudStore } from "../../../cloud-storage.mjs";

const url = Deno.env.get("SUPABASE_URL");
const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const secret = Deno.env.get("SUPABASE_SECRET_KEYS");
const store = createCloudStore(url, legacy || (secret && Object.values(JSON.parse(secret))[0]));

Deno.serve(createCloudHandler(store));
