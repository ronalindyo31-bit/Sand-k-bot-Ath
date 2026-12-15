import { checkAdmin } from "../../../../lib/auth";
import { countBoxes, storageMode, filter } from "../../../../lib/store";
import {
  getSiteConfig,
  setSiteConfig,
  getAdminLogs,
  clearAdminLogs,
  addAdminLog,
  listKeys,
} from "../../../../lib/keys";
import { isRedisConfigured } from "../../../../lib/redis";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return NextResponse.json({ ok: false, error: a.error }, { status: a.status });
  try {
    const [boxes, mor, all, config, logs, keys] = await Promise.all([
      countBoxes("boxes"),
      countBoxes("mor"),
      countBoxes("all"),
      getSiteConfig(),
      getAdminLogs(),
      listKeys(),
    ]);
    const now = Math.floor(Date.now() / 1000);
    const activeKeys = keys.filter((k) => !k.paused && k.expires > now).length;
    const pausedKeys = keys.filter((k) => k.paused).length;
    const totalUses = keys.reduce((acc, k) => acc + (k.uses || 0), 0);

    return NextResponse.json({
      ok: true,
      storage: storageMode(),
      redisConfigured: isRedisConfigured,
      filter: filter(),
      counts: { boxes, mor, all, activeKeys, pausedKeys, totalKeys: keys.length, totalUses },
      config,
      logs,
      env: {
        ADMIN_SECRET: Boolean(process.env.ADMIN_SECRET),
        SANDIK_API_TOKEN: Boolean(process.env.SANDIK_API_TOKEN),
        REDIS_URL: Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL),
        REDIS_TOKEN: Boolean(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN),
      },
      time: new Date().toISOString(),
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: `Depo hatası: ${e.message || ""}` }, { status: 500 });
  }
}

export async function POST(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return NextResponse.json({ ok: false, error: a.error }, { status: a.status });
  try {
    const b = await req.json();
    if (b.action === "save_config") {
      const next = await setSiteConfig({
        announcement: b.announcement,
        freeOverride: b.freeOverride,
        maintenance: b.maintenance,
      });
      await addAdminLog(
        "Site Ayarları Güncellendi",
        `Ücretsiz: ${next.freeOverride}, Bakım: ${next.maintenance ? "Açık" : "Kapalı"}`
      );
      return NextResponse.json({ ok: true, config: next });
    }
    if (b.action === "clear_logs") {
      await clearAdminLogs();
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Geçersiz işlem" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message || "Hata" }, { status: 500 });
  }
}
