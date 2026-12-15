import { checkAdmin } from "../../../lib/auth";
import { listBoxes, addBox, removeBox, clearBoxes, checkToken, isKind } from "../../../lib/store";
import { canRead, denied } from "../../../lib/access";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEY_MAP = {
  boxes: "sandik:boxes",
  mor: "sandik:mor",
  all: "sandik:all",
};

function bad(error, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

// GET /api/boxes?kind=boxes|mor|all&limit=60
export async function GET(req) {
  if (!(await canRead(req))) return denied();
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "boxes";
  if (!isKind(kind)) return bad("Geçersiz tür");
  const rawLimit = Number(searchParams.get("limit"));
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 60;
  const boxes = await listBoxes(limit, KEY_MAP[kind]);
  return NextResponse.json({ ok: true, kind, count: boxes.length, boxes });
}

// POST /api/boxes  (bot yazımı için SANDIK_API_TOKEN doğrulaması)
export async function POST(req) {
  if (!checkToken(req)) return bad("Geçersiz API token", 401);
  let body;
  try {
    body = await req.json();
  } catch {
    return bad("JSON gerekli");
  }
  const result = await addBox(body);
  if (result.error) return bad(result.error, result.status || 400);
  return NextResponse.json(result);
}

// DELETE /api/boxes?kind=boxes|mor|all&id=... veya &all=1
export async function DELETE(req) {
  const a = await checkAdmin(req);
  if (!a.ok) return bad(a.error, a.status);
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "boxes";
  if (!isKind(kind)) return bad("Geçersiz tür");
  try {
    if (searchParams.get("all") === "1") {
      await clearBoxes(kind);
      return NextResponse.json({ ok: true });
    }
    const id = (searchParams.get("id") || "").slice(0, 120);
    if (!id) return bad("id gerekli");
    const removed = await removeBox(kind, id);
    return NextResponse.json(
      { ok: removed, error: removed ? undefined : "Bulunamadı" },
      { status: removed ? 200 : 404 }
    );
  } catch {
    return bad("Depo hatası", 500);
  }
}
