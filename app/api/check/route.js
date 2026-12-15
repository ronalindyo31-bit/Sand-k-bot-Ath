import { freeState } from "../../../lib/free";
import { getKey, getSiteConfig, touchKey } from "../../../lib/keys";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key") || "";
  const now = Math.floor(Date.now() / 1000);
  const free = freeState(now);
  const cfg = await getSiteConfig();

  if (cfg.maintenance) {
    return NextResponse.json({
      ok: false,
      maintenance: true,
      announcement: cfg.announcement || undefined,
    });
  }

  let paid = 0;
  let revoked = false;
  let paused = false;
  if (key) {
    try {
      const rec = await getKey(key);
      if (rec && rec.paused) {
        paused = true;
      } else if (rec && Number(rec.expires) > now) {
        paid = Number(rec.expires);
        touchKey(key).catch(() => {});
      } else {
        revoked = true;
      }
    } catch (error) {
      console.error("Redis Error:", error);
    }
  }

  const isFreeOpen =
    cfg.freeOverride === "on" ? true : cfg.freeOverride === "off" ? false : free.open;

  if (isFreeOpen) {
    const end = cfg.freeOverride === "on" ? paid : (free.end ? Math.max(free.end, paid) : paid);
    return NextResponse.json({
      ok: true,
      free: true,
      expires: end || undefined,
      announcement: cfg.announcement || undefined,
    });
  }
  if (paid) {
    return NextResponse.json({
      ok: true,
      expires: paid,
      announcement: cfg.announcement || undefined,
    });
  }
  return NextResponse.json({
    ok: false,
    revoked,
    paused,
    nextFree: cfg.freeOverride === "off" ? undefined : (free.next || undefined),
    announcement: cfg.announcement || undefined,
  });
}
