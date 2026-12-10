// lib/autopilot/work.ts
//
// Server-only. "Our work" in a managed customer's dashboard: what the Xredible team is doing for
// them, by area (social media, website SEO, AI search, design), dated weekly updates, and the
// website's SEO status. Kept as notices (XD Notices) on the customer's key:
//   kind "work-item"    key "<area>|<state>"  value the task          (state: done | doing | next)
//   kind "work-update"  key "YYYY-MM-DD"       value the week's note
//   kind "work-seo"     key ""                 value JSON (see SeoStatus)
// Customers only read it; admins write it (usually while viewing as the customer).

import { addNotice, noticesFor, removeNotice, type Notice } from "./account"
import { update } from "./db"

export const AREAS = [
  { key: "social", name: "Social media" },
  { key: "seo", name: "Website SEO" },
  { key: "ai", name: "AI search & answers" },
  { key: "design", name: "Design" },
  { key: "ads", name: "Ads" },
  { key: "other", name: "Other" },
] as const
export type AreaKey = (typeof AREAS)[number]["key"]
export const STATES = ["done", "doing", "next"] as const
export type WorkState = (typeof STATES)[number]

export type WorkItem = { id: number; area: AreaKey; state: WorkState; text: string; at: string | null }
export type WorkUpdate = { id: number; date: string; text: string }
export type SeoStatus = {
  checked: string
  report: string
  scores: { performance: number | null; seo: number | null; accessibility: number | null; bestPractices: number | null }
  fixes: { text: string; done: boolean }[]
  note: string
}
export type WorkData = { ok: true; items: WorkItem[]; updates: WorkUpdate[]; seo: SeoStatus | null; canEdit: boolean }

const isArea = (v: unknown): v is AreaKey => AREAS.some((a) => a.key === v)
const isState = (v: unknown): v is WorkState => (STATES as readonly string[]).includes(String(v))
const isDate = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && !isNaN(Date.parse(String(v)))
const clean = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n)
const score = (v: unknown) => {
  const n = Number(v)
  return v === null || v === "" || v === undefined || !Number.isFinite(n) ? null : Math.max(0, Math.min(100, Math.round(n)))
}
const httpsUrl = (v: unknown) => {
  const s = clean(v, 300)
  try {
    return new URL(s).protocol === "https:" ? s : ""
  } catch {
    return ""
  }
}

function parseSeo(raw: unknown): SeoStatus | null {
  let o: Record<string, unknown>
  try {
    o = (typeof raw === "string" ? JSON.parse(raw) : raw) as Record<string, unknown>
  } catch {
    return null
  }
  if (!o || typeof o !== "object") return null
  const s = (o.scores || {}) as Record<string, unknown>
  const fixes = Array.isArray(o.fixes) ? o.fixes : []
  return {
    checked: isDate(o.checked) ? String(o.checked) : "",
    report: httpsUrl(o.report),
    scores: { performance: score(s.performance), seo: score(s.seo), accessibility: score(s.accessibility), bestPractices: score(s.bestPractices) },
    fixes: fixes
      .map((f) => ({ text: clean((f as { text?: unknown })?.text, 160), done: (f as { done?: unknown })?.done === true }))
      .filter((f) => f.text)
      .slice(0, 8),
    note: clean(o.note, 400),
  }
}

function shape(list: Notice[], canEdit: boolean): WorkData {
  const items: WorkItem[] = []
  const updates: WorkUpdate[] = []
  let seo: SeoStatus | null = null
  for (const n of list) {
    if (n.kind === "work-item") {
      const [area, state] = n.key.split("|")
      if (isArea(area) && isState(state) && n.value) items.push({ id: n.id, area, state, text: n.value, at: n.at })
    } else if (n.kind === "work-update" && isDate(n.key) && n.value) updates.push({ id: n.id, date: n.key, text: n.value })
    else if (n.kind === "work-seo") seo = parseSeo(n.value) || seo
  }
  items.sort((a, b) => a.id - b.id)
  updates.sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1))
  return { ok: true, items, updates: updates.slice(0, 26), seo, canEdit }
}

export async function workFor(owner: string, canEdit: boolean): Promise<WorkData> {
  return shape(
    (await noticesFor(owner)).filter((n) => n.kind.startsWith("work-")),
    canEdit,
  )
}

/** Admin changes. Each checks that the note belongs to this customer before touching it. */
export async function workAction(owner: string, b: Record<string, unknown>): Promise<void> {
  const op = String(b.op || "")
  const mine = async (id: unknown, kind: string) => {
    const n = (await noticesFor(owner)).find((x) => x.id === Number(id) && x.kind === kind)
    if (!n) throw new Error("That entry no longer exists. Refresh the page.")
    return n
  }
  if (op === "add-item") {
    if (!isArea(b.area) || !isState(b.state)) throw new Error("Pick an area and a status.")
    const text = clean(b.text, 300)
    if (!text) throw new Error("Write the task first.")
    await addNotice(owner, "work-item", `${b.area}|${b.state}`, text)
    return
  }
  if (op === "edit-item") {
    const n = await mine(b.id, "work-item")
    const [area0, state0] = n.key.split("|")
    const area = isArea(b.area) ? b.area : area0
    const state = isState(b.state) ? b.state : state0
    const text = b.text === undefined ? n.value : clean(b.text, 300)
    if (!text) throw new Error("Write the task first.")
    await update("notices", n.id, { key: `${area}|${state}`, value: text, at: new Date().toISOString() })
    return
  }
  if (op === "remove-item" || op === "remove-update") {
    const n = await mine(b.id, op === "remove-item" ? "work-item" : "work-update")
    await removeNotice(n.id)
    return
  }
  if (op === "add-update") {
    if (!isDate(b.date)) throw new Error("Pick the date of the update.")
    const text = String(b.text ?? "").trim().slice(0, 1500)
    if (!text) throw new Error("Write the update first.")
    await addNotice(owner, "work-update", String(b.date), text)
    return
  }
  if (op === "save-seo") {
    const seo = parseSeo(b.seo)
    if (!seo) throw new Error("The SEO status couldn't be read.")
    const value = JSON.stringify(seo)
    if (value.length > 2000) throw new Error("That SEO status is too long. Shorten the notes or fixes.")
    const old = (await noticesFor(owner)).filter((n) => n.kind === "work-seo")
    if (old[0]) await update("notices", old[0].id, { value, at: new Date().toISOString() })
    else await addNotice(owner, "work-seo", "", value)
    for (const extra of old.slice(1)) await removeNotice(extra.id)
    return
  }
  throw new Error("Unknown request.")
}
