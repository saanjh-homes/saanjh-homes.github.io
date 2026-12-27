import { checkVisit, type VisitInput } from "@/lib/visit";

/** Sends the visit request on to VISIT_WEBHOOK_URL (a form service, CRM or mail service). Nothing is stored here. */
export async function POST(req: Request) {
  let body: Partial<VisitInput>;
  try {
    body = (await req.json()) as Partial<VisitInput>;
  } catch {
    return Response.json({ ok: false, code: "bad-request" }, { status: 400 });
  }
  // hidden field that only robots fill in
  if (body.website) return Response.json({ ok: true });
  const { data, errors } = checkVisit(body);
  if (!data) return Response.json({ ok: false, code: "check-fields", errors }, { status: 422 });
  const url = process.env.VISIT_WEBHOOK_URL;
  if (!url) return Response.json({ ok: false, code: "not-connected" }, { status: 503 });
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, sentAt: new Date().toISOString() }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    return Response.json({ ok: true });
  } catch (e) {
    console.error("visit:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, code: "try-again" }, { status: 502 });
  }
}
