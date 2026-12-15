import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { checkAdmin } from "../../../../lib/auth";
import {
  KEY_RE,
  TT_RE,
  getKey,
  putKey,
  revokeKey,
  listKeys,
  addAdminLog,
} from "../../../../lib/keys";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function GET(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return fail(a.error, a.status);
  try {
    return NextResponse.json({ ok: true, keys: await listKeys() });
  } catch (e) {
    return fail(`Redis hatası: ${e.message || ""}`, 500);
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
      const note = String(b.note || "").trim();
      const customKey = String(b.customKey || "").trim();
      const count = Math.min(50, Math.max(1, Number(b.count) || 1));

      if ((tiktok && !TT_RE.test(tiktok)) || !(duration > 0)) {
        return fail("Geçersiz TikTok kullanıcı adı veya süre");
      }
      if (customKey && (!KEY_RE.test(customKey) || count > 1)) {
        return fail("Özel key 4-64 karakter (harf, rakam, _, -) olmalı ve adet 1 seçilmeli");
      }

      const created = [];
      for (let i = 0; i < count; i++) {
        const key = customKey || randomBytes(9).toString("base64url");
        const ok = await putKey(key, count === 1 ? tiktok : "", 0, now + duration, { note });
        if (!ok) return fail("Key üretilemedi");
        created.push(key);
      }
      await addAdminLog(
        "Key Üretildi",
        `${created.length} adet · ${tiktok ? `@${tiktok} · ` : ""}${note ? `Not: ${note}` : created[0]}`
      );
      return NextResponse.json({ ok: true, key: created[0], keys: created });
    }

    if (b.action === "extend") {
      const rec = await getKey(b.key);
      if (!rec) return fail("Key bulunamadı", 404);
      const ok = await putKey(b.key, rec.tiktok, rec.tg_id, Number(b.expires));
      if (ok) await addAdminLog("Süre Uzatıldı", `${b.key}`);
      return ok ? NextResponse.json({ ok: true }) : fail("Geçersiz süre");
    }

    if (b.action === "toggle_pause") {
      const rec = await getKey(b.key);
      if (!rec) return fail("Key bulunamadı", 404);
      const nextPaused = !rec.paused;
      const ok = await putKey(b.key, rec.tiktok, rec.tg_id, rec.expires, { paused: nextPaused });
      if (ok) await addAdminLog(nextPaused ? "Key Duraklatıldı" : "Key Aktifleştirildi", `${b.key}`);
      return ok ? NextResponse.json({ ok: true, paused: nextPaused }) : fail("İşlem başarısız");
    }

    if (b.action === "update_note") {
      const rec = await getKey(b.key);
      if (!rec) return fail("Key bulunamadı", 404);
      const ok = await putKey(b.key, rec.tiktok, rec.tg_id, rec.expires, { note: String(b.note || "") });
      if (ok) await addAdminLog("Key Notu Güncellendi", `${b.key}`);
      return ok ? NextResponse.json({ ok: true }) : fail("Güncellenemedi");
    }

    if (b.action === "bulk_revoke_expired") {
      const all = await listKeys();
      let removed = 0;
      for (const k of all) {
        if (k.expires <= now) {
          if (await revokeKey(k.id)) removed++;
        }
      }
      await addAdminLog("Süresi Dolanlar Temizlendi", `${removed} key silindi`);
      return NextResponse.json({ ok: true, removed });
    }

    return fail("Geçersiz işlem");
  } catch (e) {
    return fail(`Sunucu hatası: ${e.message || ""}`, 500);
  }
}

export async function DELETE(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return fail(a.error, a.status);
  try {
    const key = new URL(req.url).searchParams.get("key") || "";
    const ok = await revokeKey(key);
    if (ok) await addAdminLog("Key İptal Edildi", key);
    return NextResponse.json({ ok });
  } catch (e) {
    return fail(`Redis hatası: ${e.message || ""}`, 500);
  }
}
