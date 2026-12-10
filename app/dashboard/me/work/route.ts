// /dashboard/me/work — "Our work" in a managed customer's dashboard.
// GET  → WorkData (workstreams, weekly updates, SEO status; canEdit for admins)
// POST { op: "add-item" | "edit-item" | "remove-item" | "add-update" | "remove-update" | "save-seo", … }
//      admins only (usually while viewing as the customer); customers only read.

import { NextResponse } from "next/server"
import { errText, json, signedIn } from "@/lib/autopilot/guard"
import { ownerKey } from "@/lib/autopilot/brands"
import { workAction, workFor } from "@/lib/autopilot/work"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const me = await signedIn(request)
  if (me instanceof NextResponse) return me
  try {
    return json(await workFor(await ownerKey(me.email), me.role === "admin"))
  } catch (e) {
    return json({ ok: false, error: errText(e) }, 502)
  }
}

export async function POST(request: Request) {
  const me = await signedIn(request)
  if (me instanceof NextResponse) return me
  if (me.role !== "admin") return json({ ok: false, error: "Only the Xredible team can change this page." }, 403)
  let b: Record<string, unknown> = {}
  try {
    b = (await request.json()) as Record<string, unknown>
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400)
  }
  const owner = await ownerKey(me.email)
  try {
    await workAction(owner, b)
    return json(await workFor(owner, true))
  } catch (e) {
    return json({ ok: false, error: errText(e) }, 400)
  }
}
