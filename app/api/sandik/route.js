import { listBoxes, listMor, listAll, addBox, addMor, addAll, checkToken } from "../../../lib/store";
import { canRead, denied } from "../../../lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ?kind=boxes | mor | all
const KINDS = { boxes: [listBoxes, addBox], mor: [listMor, addMor], all: [listAll, addAll] };

function pick(req) {
  const { searchParams } = new URL(req.url);
  return { fns: KINDS[searchParams.get("kind") || "boxes"], limit: Number(searchParams.get("limit")) || 50 };
}

const bad = (error, status = 400) => Response.json({ ok: false, error }, { status });

// Site okur: key gerekli
export async function GET(req) {
  if (!(await canRead(req))) return denied();
  const { fns, limit } = pick(req);
  if (!fns) return bad("Geçersiz tür");
  return Response.json({ ok: true, boxes: await fns[0](limit > 0 ? limit : 50) });
}

// Bot yazar: SANDIK_API_TOKEN gerekli
export async function POST(req) {
  if (!checkToken(req)) return bad("Geçersiz API token", 401);
  const { fns } = pick(req);
  if (!fns) return bad("Geçersiz tür");
  let body;
  try {
    body = await req.json();
  } catch {
    return bad("JSON gerekli");
  }
  const result = await fns[1](body);
  return result.error ? bad(result.error, result.status || 400) : Response.json(result);
}
