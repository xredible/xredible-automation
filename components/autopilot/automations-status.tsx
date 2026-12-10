"use client"

// "All automations" for an Autopilot customer: is each automation running, what it published
// lately, what's next, and anything that failed (with the reason), from the content calendar data.

import { useEffect, useState } from "react"
import { AlertTriangle, ArrowRight } from "lucide-react"
import { Card, Notice, Skeleton } from "@/components/dashboard/ui"
import { loadKey, sectionKey, type View } from "@/components/dashboard/state"
import type { QueueData, QueueItem, ToolSummary } from "@/lib/dashboard/types"

const DAY = 864e5
const when = (iso: string | null) => {
  if (!iso) return "—"
  const t = Date.parse(iso)
  return Number.isNaN(t) ? "—" : new Date(t).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
}
const productOf = (it: QueueItem) => /view=ap-([a-z]+)/.exec(it.editUrl || "")?.[1] || ""

function badge(t: ToolSummary): { text: string; cls: string } {
  if (!t.connected) return { text: "Not connected", cls: "bg-[var(--chip)] text-[var(--muted)]" }
  if (!t.live) return { text: t.plan === "Expired" ? "Plan ended" : "Not publishing", cls: "bg-[var(--bad-bg)] text-[var(--bad)]" }
  return { text: "Running", cls: "bg-[var(--good-bg)] text-[var(--good)]" }
}

export function AutopilotAutomations({ refreshTick, go }: { refreshTick: number; go: (v: View) => void }) {
  const [data, setData] = useState<QueueData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    const d = new Date()
    const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`
    loadKey(sectionKey("autopilot", "queue", iso(new Date(d.getTime() - 30 * DAY)), iso(d), "none"), refreshTick > 0).then((r) => {
      setNow(Date.now())
      if (r.ok && "items" in r) setData(r as QueueData)
      else setErr(r.ok ? "No calendar data." : r.error)
    })
  }, [refreshTick])
  if (err) return <Notice tone="error" title="Automations didn't load">{err} Try Refresh in a minute.</Notice>
  if (!data) return <Skeleton className="h-64" />
  const tools = (data.tools || []).filter((t) => t.connected || t.ready || t.drafts || t.scheduled)
  if (!tools.length)
    return (
      <Card title="All automations">
        <p className="text-[14px] text-[var(--muted)]">No automation is set up yet. Open one under Automations to start.</p>
      </Card>
    )
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-[var(--muted)]">How each automation is running over the last 30 days, and what it will do next.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {tools.map((t) => {
          const mine = data.items.filter((i) => productOf(i) === t.product)
          const posted = mine.filter((i) => i.status === "Posted" && i.postedAt && now - Date.parse(i.postedAt) < 30 * DAY)
          const last = mine.filter((i) => i.postedAt).sort((a, b) => Date.parse(b.postedAt!) - Date.parse(a.postedAt!))[0]
          const next = mine.filter((i) => i.status === "Scheduled" && i.when && Date.parse(i.when) >= now).sort((a, b) => Date.parse(a.when!) - Date.parse(b.when!))[0]
          const failed = mine.filter((i) => i.status === "Failed")
          const b = badge(t)
          return (
            <Card
              key={t.product}
              title={t.name}
              sub={t.plan}
              action={<span className={`rounded-md px-2 py-0.5 text-[12px] font-semibold ${b.cls}`}>{b.text}</span>}
            >
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] sm:grid-cols-3">
                <div>
                  <dt className="text-[var(--muted)]">Published, 30 days</dt>
                  <dd className="text-[1.3rem] font-semibold tabular-nums text-[var(--ink)]">{posted.length}</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted)]">Scheduled</dt>
                  <dd className="text-[1.3rem] font-semibold tabular-nums text-[var(--ink)]">{t.scheduled}</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted)]">Waiting for OK</dt>
                  <dd className="text-[1.3rem] font-semibold tabular-nums text-[var(--ink)]">{t.drafts}</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted)]">Last published</dt>
                  <dd className="text-[var(--ink)]">{last ? when(last.postedAt) : "Nothing yet"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[var(--muted)]">Next</dt>
                  <dd className="text-[var(--ink)]">{next ? when(next.when) : "Nothing scheduled"}</dd>
                </div>
              </dl>
              {next ? <p className="mt-3 truncate text-[13px] text-[var(--ink-2)]">Next up: {next.title}</p> : null}
              {failed.length ? (
                <div className="mt-3 rounded-lg border border-[var(--bad-line)] bg-[var(--bad-bg)] p-3 text-[13px] text-[var(--bad)]">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    {failed.length} {failed.length === 1 ? "post" : "posts"} failed
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {failed.slice(0, 3).map((f) => (
                      <li key={f.row} className="truncate">{f.title}: {f.error || "no reason given"}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <button type="button" onClick={() => go(`ap-${t.product}` as View)} className="mt-3 inline-flex min-h-9 items-center gap-1 text-[13px] font-medium text-[var(--brand)] hover:underline">
                Open {t.name} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </Card>
          )
        })}
      </div>
      {tools.some((t) => t.product === "meta") ? (
        <Notice tone="info">Instagram + Facebook publishes images and carousels. Reels are posted by hand, so they don&apos;t appear here.</Notice>
      ) : null}
    </div>
  )
}
