import { getKey, getSiteConfig } from "./keys";
import { freeState } from "./free";
import { checkToken } from "./store";

export async function canRead(req) {
  if (checkToken(req)) return true;
  const cfg = await getSiteConfig();
  if (cfg.maintenance) return false;
  if (cfg.freeOverride === "on") return true;
  if (cfg.freeOverride === "env" && freeState().open) return true;
  try {
    const rec = await getKey(req.headers.get("x-access-key") || "");
    return Boolean(rec && !rec.paused && Number(rec.expires) > Math.floor(Date.now() / 1000));
  } catch {
    return false;
  }
}

export const denied = () => Response.json({ ok: false, error: "Key gerekli" }, { status: 401 });
