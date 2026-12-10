"use client"

// "Our work": what the Xredible team is doing for a managed customer, by area, with weekly
// updates and the website's SEO status. Customers read it; admins edit it in place
// (open the customer with "View as", then this page).

import { useEffect, useState, type ReactNode } from "react"
import { Check, Circle, CircleDot, ExternalLink, Plus, Trash2 } from "lucide-react"
import { Card, Notice, Skeleton } from "@/components/dashboard/ui"
import type { SeoStatus, WorkData, WorkItem, WorkState } from "@/lib/autopilot/work"

const AREAS = [
  { key: "social", name: "Social media", sub: "Instagram, Facebook, Reels" },
  { key: "seo", name: "Website SEO", sub: "Pages, products, blog" },
  { key: "ai", name: "AI search & answers", sub: "ChatGPT, Google AI answers" },
  { key: "design", name: "Design", sub: "Posts, banners, templates" },
  { key: "ads", name: "Ads", sub: "Paid campaigns" },
  { key: "other", name: "Other", sub: "" },
] as const
const STATE_NAME: Record<WorkState, string> = { done: "Done", doing: "In progress", next: "Next" }
const ORDER: WorkState[] = ["done", "doing", "next"]
const SCORE_NAME = [
  ["performance", "Speed"],
  ["seo", "SEO"],
  ["accessibility", "Accessibility"],
  ["bestPractices", "Best practices"],
] as const

const btn = "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-[13px] font-medium text-[var(--ink-2)] hover:border-[var(--line-strong)] disabled:opacity-50"
const primary = "inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--nav)] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
const field = "w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none focus:border-[var(--brand)]"

type Reply = WorkData | { ok: false; error: string }

async function call(body?: Record<string, unknown>): Promise<Reply> {
  try {
    const r = await fetch("/dashboard/me/work", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" })
    return (await r.json()) as Reply
  } catch {
    return { ok: false, error: "No connection. Try again." }
  }
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
const nice = (iso: string) => {
  const t = Date.parse(iso + "T12:00:00")
  return Number.isNaN(t) ? iso : new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}

function StateIcon({ s }: { s: WorkState }) {
  if (s === "done") return <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--good)]" aria-label="Done" />
  if (s === "doing") return <CircleDot className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" aria-label="In progress" />
  return <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--faint)]" aria-label="Next" />
}

export function WorkView() {
  const [data, setData] = useState<WorkData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    call().then((r) => (r.ok ? setData(r) : setErr(r.error)))
  }, [])
  const act = async (body: Record<string, unknown>) => {
    setBusy(true)
    const r = await call(body)
    setBusy(false)
    if (r.ok) {
      setData(r)
      setErr(null)
      return true
    }
    setErr(r.error)
    return false
  }
  if (!data && !err) return <Skeleton className="h-64" />
  if (!data) return <Notice tone="error" title="Our work didn't load">{err} Try Refresh in a minute.</Notice>

  const edit = data.canEdit
  const empty = !data.items.length && !data.updates.length && !data.seo
  const done = data.items.filter((i) => i.state === "done").length
  const doing = data.items.filter((i) => i.state === "doing").length
  const next = data.items.filter((i) => i.state === "next").length
  const areas = AREAS.filter((a) => edit || data.items.some((i) => i.area === a.key))

  return (
    <div className="space-y-4">
      {err ? <Notice tone="error">{err}</Notice> : null}
      {edit ? (
        <Notice tone="info" title="You're editing as the Xredible team">
          The customer sees this page read-only. Add tasks under each area, move them to In progress or Done as you go, and post a short update each week.
        </Notice>
      ) : null}
      {empty && !edit ? (
        <Card title="Our work">
          <p className="text-[14px] text-[var(--muted)]">When the Xredible team manages your marketing, the plan, what&apos;s done and a short weekly update appear here.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Tally n={done} label="Done" tone="var(--good)" />
            <Tally n={doing} label="In progress" tone="var(--brand)" />
            <Tally n={next} label="Coming next" tone="var(--faint)" />
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <SeoCard seo={data.seo} edit={edit} busy={busy} save={(seo) => act({ op: "save-seo", seo })} />
              <Updates data={data} edit={edit} busy={busy} act={act} />
            </div>
            <div className="space-y-4">
              {areas.map((a) => (
                <Area key={a.key} area={a} items={data.items.filter((i) => i.area === a.key)} edit={edit} busy={busy} act={act} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Tally({ n, label, tone }: { n: number; label: string; tone: string }) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 sm:p-4">
      <div className="text-[1.6rem] font-semibold leading-none tabular-nums" style={{ color: tone }}>{n}</div>
      <div className="mt-1 text-[13px] text-[var(--muted)]">{label}</div>
    </div>
  )
}

function Area({ area, items, edit, busy, act }: { area: (typeof AREAS)[number]; items: WorkItem[]; edit: boolean; busy: boolean; act: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [text, setText] = useState("")
  const [state, setState] = useState<WorkState>("next")
  const sorted = [...items].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.id - b.id)
  const pct = items.length ? Math.round((100 * items.filter((i) => i.state === "done").length) / items.length) : 0
  return (
    <Card title={area.name} sub={[area.sub, items.length ? `${pct}% done` : ""].filter(Boolean).join(" · ")}>
      {items.length ? (
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-[var(--chip)]" aria-hidden>
          <div className="h-full rounded-full bg-[var(--good)]" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      <ul className="space-y-2">
        {sorted.map((i) => (
          <li key={i.id} className="flex items-start gap-2 text-[14px]">
            <StateIcon s={i.state} />
            <span className={`min-w-0 flex-1 ${i.state === "done" ? "text-[var(--muted)]" : "text-[var(--ink)]"}`}>{i.text}</span>
            {edit ? (
              <span className="flex shrink-0 items-center gap-1">
                <label className="sr-only" htmlFor={`st-${i.id}`}>Status</label>
                <select id={`st-${i.id}`} value={i.state} disabled={busy} onChange={(e) => act({ op: "edit-item", id: i.id, state: e.target.value })} className="h-8 rounded-md border border-[var(--line)] bg-[var(--panel)] px-1.5 text-[12.5px]">
                  {ORDER.map((s) => <option key={s} value={s}>{STATE_NAME[s]}</option>)}
                </select>
                <button type="button" disabled={busy} onClick={() => act({ op: "remove-item", id: i.id })} className="rounded p-1.5 text-[var(--faint)] hover:text-[var(--bad)]" aria-label={`Remove “${i.text}”`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </span>
            ) : !edit && i.state !== "done" ? <span className="shrink-0 text-[12px] text-[var(--faint)]">{STATE_NAME[i.state]}</span> : null}
          </li>
        ))}
        {!items.length ? <li className="text-[13px] text-[var(--faint)]">No tasks yet.</li> : null}
      </ul>
      {edit ? (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await act({ op: "add-item", area: area.key, state, text })) setText("")
          }}
        >
          <label className="sr-only" htmlFor={`new-${area.key}`}>New task for {area.name}</label>
          <input id={`new-${area.key}`} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Add a task" className={`${field} min-w-[12rem] flex-1`} />
          <label className="sr-only" htmlFor={`new-st-${area.key}`}>Status</label>
          <select id={`new-st-${area.key}`} value={state} onChange={(e) => setState(e.target.value as WorkState)} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-2 text-[13px]">
            {ORDER.map((s) => <option key={s} value={s}>{STATE_NAME[s]}</option>)}
          </select>
          <button type="submit" disabled={busy || !text.trim()} className={primary}><Plus className="h-4 w-4" />Add</button>
        </form>
      ) : null}
    </Card>
  )
}

function Updates({ data, edit, busy, act }: { data: WorkData; edit: boolean; busy: boolean; act: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [date, setDate] = useState(today)
  const [text, setText] = useState("")
  return (
    <Card title="Weekly updates" sub="What changed, in a few lines, newest first.">
      {edit ? (
        <form
          className="mb-4 space-y-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await act({ op: "add-update", date, text })) setText("")
          }}
        >
          <label className="block text-[12.5px] font-medium text-[var(--muted)]" htmlFor="upd-text">New update</label>
          <textarea id="upd-text" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1500} className={field} placeholder="This week we published 4 posts, fixed product titles on 12 pages…" />
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="upd-date">Date</label>
            <input id="upd-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-2 text-[14px]" />
            <button type="submit" disabled={busy || !text.trim()} className={primary}>Post update</button>
          </div>
        </form>
      ) : null}
      {data.updates.length ? (
        <ol className="space-y-3">
          {data.updates.map((u) => (
            <li key={u.id} className="border-l-2 border-[var(--line-strong)] pl-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[var(--muted)]">{nice(u.date)}</span>
                {edit ? (
                  <button type="button" disabled={busy} onClick={() => act({ op: "remove-update", id: u.id })} className="rounded p-1 text-[var(--faint)] hover:text-[var(--bad)]" aria-label={`Remove the update of ${nice(u.date)}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              <p className="whitespace-pre-line text-[14px] text-[var(--ink)]">{u.text}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[13px] text-[var(--faint)]">No updates yet.</p>
      )}
    </Card>
  )
}

function Dial({ v, label }: { v: number | null; label: string }) {
  const tone = v === null ? "var(--faint)" : v >= 90 ? "var(--good)" : v >= 50 ? "#b7791f" : "var(--bad)"
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg viewBox="0 0 64 64" className="h-16 w-16" role="img" aria-label={`${label}: ${v ?? "not checked"}`}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--chip)" strokeWidth="6" />
        {v !== null ? <circle cx="32" cy="32" r={r} fill="none" stroke={tone} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 32 32)" /> : null}
        <text x="32" y="37" textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--ink)">{v ?? "–"}</text>
      </svg>
      <span className="text-[12.5px] text-[var(--muted)]">{label}</span>
    </div>
  )
}

const blankSeo = (): SeoStatus => ({ checked: today(), report: "", scores: { performance: null, seo: null, accessibility: null, bestPractices: null }, fixes: [], note: "" })

function SeoCard({ seo, edit, busy, save }: { seo: SeoStatus | null; edit: boolean; busy: boolean; save: (s: SeoStatus) => Promise<boolean> }) {
  const [form, setForm] = useState<SeoStatus | null>(null)
  if (!seo && !edit) return null
  const head: ReactNode = seo?.report ? (
    <a href={seo.report} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--brand)] hover:underline">
      Full report <ExternalLink className="h-3.5 w-3.5" />
    </a>
  ) : null
  if (form) {
    const set = (p: Partial<SeoStatus>) => setForm({ ...form, ...p })
    return (
      <Card title="Website SEO status" sub="Scores are Google PageSpeed (mobile), 0–100.">
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await save(form)) setForm(null)
          }}
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SCORE_NAME.map(([k, name]) => (
              <label key={k} className="text-[12.5px] font-medium text-[var(--muted)]">
                {name}
                <input type="number" min={0} max={100} inputMode="numeric" value={form.scores[k] ?? ""} onChange={(e) => set({ scores: { ...form.scores, [k]: e.target.value === "" ? null : Number(e.target.value) } })} className={`${field} mt-1`} />
              </label>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <label className="text-[12.5px] font-medium text-[var(--muted)]">
              Checked on
              <input type="date" value={form.checked} onChange={(e) => set({ checked: e.target.value })} className={`${field} mt-1`} />
            </label>
            <label className="text-[12.5px] font-medium text-[var(--muted)]">
              Link to the full report (https)
              <input type="url" value={form.report} onChange={(e) => set({ report: e.target.value })} className={`${field} mt-1`} placeholder="https://" />
            </label>
          </div>
          <label className="block text-[12.5px] font-medium text-[var(--muted)]">
            Top fixes, one per line (start a line with “x ” when it&apos;s fixed)
            <textarea rows={5} value={form.fixes.map((f) => (f.done ? "x " : "") + f.text).join("\n")} onChange={(e) => set({ fixes: e.target.value.split("\n").map((l) => ({ done: /^x\s/i.test(l), text: l.replace(/^x\s+/i, "") })).slice(0, 8) })} className={`${field} mt-1`} />
          </label>
          <label className="block text-[12.5px] font-medium text-[var(--muted)]">
            Note for the client
            <textarea rows={2} maxLength={400} value={form.note} onChange={(e) => set({ note: e.target.value })} className={`${field} mt-1`} />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primary}>Save SEO status</button>
            <button type="button" onClick={() => setForm(null)} className={btn}>Cancel</button>
          </div>
        </form>
      </Card>
    )
  }
  return (
    <Card
      title="Website SEO status"
      sub={seo?.checked ? `Last checked ${nice(seo.checked)} · Google PageSpeed, mobile` : "Not checked yet"}
      action={
        <span className="flex items-center gap-3">
          {head}
          {edit ? <button type="button" onClick={() => setForm(seo ? { ...seo, fixes: seo.fixes.filter((f) => f.text) } : blankSeo())} className={btn}>{seo ? "Edit" : "Add SEO status"}</button> : null}
        </span>
      }
    >
      {seo ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SCORE_NAME.map(([k, name]) => <Dial key={k} v={seo.scores[k]} label={name} />)}
          </div>
          {seo.fixes.length ? (
            <div>
              <div className="mb-1.5 text-[13px] font-semibold text-[var(--ink)]">Top fixes</div>
              <ul className="space-y-1.5">
                {seo.fixes.map((f, n) => (
                  <li key={n} className="flex items-start gap-2 text-[14px]">
                    <StateIcon s={f.done ? "done" : "next"} />
                    <span className={f.done ? "text-[var(--muted)] line-through decoration-[var(--line-strong)]" : "text-[var(--ink)]"}>{f.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {seo.note ? <p className="text-[14px] text-[var(--ink-2)]">{seo.note}</p> : null}
        </div>
      ) : (
        <p className="text-[13px] text-[var(--faint)]">Add the latest scores, the report link and the top fixes.</p>
      )}
    </Card>
  )
}
