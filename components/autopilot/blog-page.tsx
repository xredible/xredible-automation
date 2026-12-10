"use client"

// Blog posts for an Autopilot client (like Nestoodle's Blog page): every article on their store,
// with quick SEO checks, and what Blog Writer has written and lined up. Editing and approving
// stay in Automations → Blog Writer.

import { ArrowRight, Check, ExternalLink, X } from "lucide-react"
import type { ApArticle, ApBlogData, ApBlogItem } from "@/lib/dashboard/types"
import { Card, Notice } from "@/components/dashboard/ui"
import { dateTime } from "@/components/dashboard/format"
import type { View } from "@/components/dashboard/state"

const pill = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold"
const TONE: Record<string, string> = {
  Draft: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Scheduled: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-200",
  Paused: "bg-[var(--chip)] text-[var(--muted)]",
  Failed: "bg-[var(--bad-bg)] text-[var(--bad)]",
}
const day = (iso: string | null) => (iso ? new Date(Date.parse(iso)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—")

/** Simple, checkable SEO basics for one article. */
function checks(a: { words: number; summary: boolean; image?: boolean | null; title: string }) {
  return [
    { ok: a.words >= 800, label: a.words >= 800 ? "800+ words" : `${a.words} ${a.words === 1 ? "word" : "words"} (aim for 800+)` },
    { ok: a.summary, label: a.summary ? "Has a summary" : "No summary / meta description" },
    ...(a.image === undefined || a.image === null ? [] : [{ ok: a.image, label: a.image ? "Has a cover image" : "No cover image" }]),
    { ok: a.title.length >= 25 && a.title.length <= 70, label: a.title.length > 70 ? "Title too long for Google" : a.title.length < 25 ? "Title very short" : "Title length good" },
  ]
}

function Checks({ list }: { list: { ok: boolean; label: string }[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {list.map((c) => (
        <span key={c.label} className={`${pill} ${c.ok ? "bg-[var(--good-bg)] text-[var(--good)]" : "bg-[var(--bad-bg)] text-[var(--bad)]"}`}>
          {c.ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
          {c.label}
        </span>
      ))}
    </span>
  )
}

function Stat({ n, label }: { n: number | string; label: string }) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 sm:p-4">
      <div className="text-[1.5rem] font-semibold leading-none tabular-nums text-[var(--ink)]">{n}</div>
      <div className="mt-1 text-[12.5px] text-[var(--muted)]">{label}</div>
    </div>
  )
}

export function AutopilotBlog({ data, go }: { data: ApBlogData; go: (v: View) => void }) {
  const live = data.articles.filter((a) => a.published)
  const hidden = data.articles.filter((a) => !a.published)
  const waiting = data.items.filter((i) => i.status === "Draft")
  const scheduled = data.items.filter((i) => i.status === "Scheduled")
  const avg = live.length ? Math.round(live.reduce((s, a) => s + a.words, 0) / live.length) : 0
  const allGood = (a: ApArticle) => checks(a).every((c) => c.ok)
  const fixes = live.filter((a) => !allGood(a)).length
  const toWriter = (
    <button type="button" onClick={() => go("ap-blog")} className="inline-flex min-h-9 items-center gap-1 text-[13px] font-medium text-[var(--brand)] hover:underline">
      Open Blog Writer <ArrowRight className="h-3.5 w-3.5" />
    </button>
  )
  return (
    <div className="space-y-4">
      {data.site ? (
        <p className="text-[13px] text-[var(--muted)]">
          Articles on <a href={data.site.url} target="_blank" rel="noreferrer" className="font-medium text-[var(--brand)] hover:underline">{data.site.name}</a> ({data.site.platform}
          {data.site.blog ? `, blog “${data.site.blog}”` : ""}). Updated {dateTime(data.generatedAt)}.
        </p>
      ) : (
        <Notice tone="info" title="Connect your website">Connect your Shopify or WordPress site in Automations → Blog Writer to see and publish articles here.</Notice>
      )}
      {data.error ? <Notice tone="warn" title="Your store's articles didn't load">{data.error} Blog Writer&apos;s own articles are still shown below.</Notice> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Stat n={live.length} label="Published" />
        <Stat n={scheduled.length} label="Scheduled" />
        <Stat n={waiting.length} label="Waiting for your OK" />
        <Stat n={avg || "—"} label="Average words" />
      </div>

      <Card title="Coming up" sub="Written by Blog Writer. Edit, approve or reschedule them in Blog Writer." action={toWriter}>
        {data.items.length ? (
          <ul className="divide-y divide-[var(--line-soft)]">
            {data.items.map((i: ApBlogItem) => (
              <li key={i.id} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <div className="text-[14px] font-medium text-[var(--ink)]">{i.title || "Untitled article"}</div>
                  <div className="mt-1"><Checks list={checks(i)} /></div>
                  {i.error ? <div className="mt-1 text-[12.5px] text-[var(--bad)]">{i.error}</div> : null}
                </div>
                <div className="flex shrink-0 items-center gap-2 text-[12.5px] text-[var(--muted)]">
                  <span className={`${pill} ${TONE[i.status] || TONE.Paused}`}>{i.status === "Draft" ? "Waiting for OK" : i.status}</span>
                  <span className="whitespace-nowrap">{i.when ? dateTime(i.when) : "No date"}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[var(--faint)]">Nothing lined up. Blog Writer writes new drafts on its schedule, or ask for some in Blog Writer.</p>
        )}
      </Card>

      <Card title="Published articles" sub={live.length ? (fixes ? `${fixes} of ${live.length} could rank better: see the red checks.` : "Every article passes the basic SEO checks.") : undefined}>
        {live.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[var(--line)] text-[var(--muted)]">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Article</th>
                  <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell">Published</th>
                  <th scope="col" className="hidden py-2 pl-3 text-right font-medium sm:table-cell">Words</th>
                </tr>
              </thead>
              <tbody>
                {live.map((a) => (
                  <tr key={a.id} className="border-b border-[var(--line-soft)] align-top last:border-0">
                    <td className="py-2.5 pr-3">
                      <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 font-medium text-[var(--ink)] hover:text-[var(--brand)] hover:underline">
                        {a.title} <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--faint)]" aria-hidden />
                      </a>
                      <div className="mt-0.5 text-[12px] text-[var(--muted)] sm:hidden">{day(a.publishedAt)} · {a.words} words</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {a.byUs ? <span className={`${pill} bg-[var(--brand-soft)] text-[var(--brand)]`}>By Blog Writer</span> : null}
                        <Checks list={checks(a)} />
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2.5 text-right text-[var(--muted)] sm:table-cell">{day(a.publishedAt)}</td>
                    <td className="hidden py-2.5 pl-3 text-right tabular-nums sm:table-cell">{a.words}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--faint)]">No published articles yet.</p>
        )}
      </Card>
      {hidden.length ? (
        <Card title="Hidden on the store" sub="Saved on the store but not visible to shoppers.">
          <ul className="space-y-1.5 text-[13px]">
            {hidden.map((a) => (
              <li key={a.id}>
                <a href={a.url} target="_blank" rel="noreferrer" className="text-[var(--ink)] hover:underline">{a.title}</a>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}
