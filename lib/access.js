import { getKey } from "./keys";
import { freeState } from "./free";
import { checkToken } from "./store";

// Sandık listesini okuyabilir mi: geçerli key (x-access-key), API token ya da ücretsiz pencere
export async function canRead(req) {
  if (checkToken(req) || freeState().open) return true;
  try {
    const rec = await getKey(req.headers.get("x-access-key") || "");
    return Boolean(rec && Number(rec.expires) > Math.floor(Date.now() / 1000));
  } catch {
    return false;
  }
}

export const denied = () => Response.json({ ok: false, error: "Key gerekli" }, { status: 401 });
