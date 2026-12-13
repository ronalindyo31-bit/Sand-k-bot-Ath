import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { checkAdmin } from "../../../../lib/auth";
import { TT_RE, getKey, putKey, revokeKey, listKeys } from "../../../../lib/keys";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function GET(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return fail(a.error, a.status);
  try {
    return NextResponse.json({ ok: true, keys: await listKeys() });
  } catch {
    return fail("Redis hatası", 500);
  }
}

export async function POST(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return fail(a.error, a.status);
  try {
    const b = await req.json();
    const now = Math.floor(Date.now() / 1000);
    if (b.action === "create") {
      const tiktok = String(b.tiktok || "").trim().toLowerCase().replace(/^@/, "");
      const duration = Number(b.duration);
      if ((tiktok && !TT_RE.test(tiktok)) || !(duration > 0)) return fail("Geçersiz bilgi");
      const key = randomBytes(9).toString("base64url");
      if (!(await putKey(key, tiktok, 0, now + duration))) return fail("Üretilemedi");
      return NextResponse.json({ ok: true, key });
    }
    if (b.action === "extend") {
      const rec = await getKey(b.key);
      if (!rec) return fail("Key bulunamadı", 404);
      const ok = await putKey(b.key, rec.tiktok, rec.tg_id, Number(b.expires));
      return ok ? NextResponse.json({ ok: true }) : fail("Geçersiz süre");
    }
    return fail("Geçersiz işlem");
  } catch {
    return fail("Hata", 500);
  }
}

export async function DELETE(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return fail(a.error, a.status);
  try {
    const ok = await revokeKey(new URL(req.url).searchParams.get("key") || "");
    return NextResponse.json({ ok });
  } catch {
    return fail("Redis hatası", 500);
  }
}
