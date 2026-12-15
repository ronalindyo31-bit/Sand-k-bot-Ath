import { checkAdmin } from "../../../lib/auth";
import { listKeys, getSiteConfig } from "../../../lib/keys";
import { countBoxes, storageMode, filter } from "../../../lib/store";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return NextResponse.json({ ok: false, error: a.error }, { status: a.status });
  try {
    const [boxes, mor, all, keys, siteConfig] = await Promise.all([
      countBoxes("boxes"),
      countBoxes("mor"),
      countBoxes("all"),
      listKeys(),
      getSiteConfig(),
    ]);
    const now = Math.floor(Date.now() / 1000);
    const activeKeys = keys.filter((k) => !k.paused && Number(k.expires) > now).length;

    return NextResponse.json({
      ok: true,
      storage: storageMode(),
      filter: filter(),
      counts: {
        boxes,
        mor,
        all,
        totalBoxes: boxes + mor + all,
        totalKeys: keys.length,
        activeKeys,
      },
      siteConfig,
      env: {
        ADMIN_SECRET: Boolean(process.env.ADMIN_SECRET),
        API_SECRET: Boolean(process.env.API_SECRET),
        SANDIK_API_TOKEN: Boolean(process.env.SANDIK_API_TOKEN),
      },
      time: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Depo hatası" }, { status: 500 });
  }
}
