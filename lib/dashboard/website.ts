// lib/dashboard/website.ts
//
// Server-only. The website pages of each business dashboard (Website = ga4, Visits = sessions,
// Google Search = gsc, Ad earnings = adsense) are worked out here, on the website:
//
//   1. lib/insights plans the Google calls for the dates and filters asked for,
//   2. n8n sends them with that business's own Google login (workflow "XD-GF Xredible - Google
//      Fetch", reached through the gateway with path -gfetch; it only lets these report URLs through),
//   3. lib/insights turns the answers into the page, with "What stands out".
//
// So every business gets the same reports, and a new business only needs its line in WEB below
// (plus its webhook in XD-GF).
//
// Autopilot customers (each their own sign-in, e.g. a Shopify store) get the same pages. Their
// site and Google IDs are an XD Notice on the customer's key (kind "web-setup", key "google",
// value JSON { ga4Property, gscSite, site, siteName, brand }), so no customer detail lives in this
// public code. Their calls go to n8n workflow "XD-GF-AP Autopilot Google Fetch" (gateway kind
// "ap-gfetch"), which only lets through the property and site it has on file for that customer.

import type { BusinessKey } from "./businesses"
import { gateway, type GatewayResult } from "./gateway"
import { webPlan, webRanges, webReport, WEB_SECTIONS } from "@/lib/insights/website"
import { adsReport, adsRequests } from "@/lib/insights/adsense"

export type WebCfg = { ga4Property: string; gscSite: string; site: string; siteName: string; brand: string[]; adsense?: boolean; setup?: string }

const WEB: Partial<Record<BusinessKey, WebCfg>> = {
  "elevating-christ": { ga4Property: "547336597", gscSite: "https://www.elevatingchrist.com/", site: "https://www.elevatingchrist.com", siteName: "elevatingchrist.com", brand: ["elevating christ", "elevatingchrist"] },
  nestoodle: {
    ga4Property: "559315079",
    gscSite: "https://nestoodle.com/",
    site: "https://nestoodle.com",
    siteName: "nestoodle.com",
    brand: ["nestoodle"],
    adsense: true,
    setup: 'AdSense isn\'t connected yet. Once Google approves nestoodle.com, give the n8n login "[NST] Google" access to AdSense and the earnings show up here.',
  },
}

type Call = { method: "GET" | "POST"; url: string; body?: unknown }
type Answer = { statusCode: number; body: unknown }

/** Whether this page is worked out here rather than by the business's n8n Dashboard API. */
export function isWebSection(business: BusinessKey, section: string): boolean {
  const cfg = WEB[business]
  return !!cfg && ((WEB_SECTIONS as string[]).includes(section) || (section === "adsense" && !!cfg.adsense))
}

/** A client business (its own XD-GF webhook) or an Autopilot customer (XD-GF-AP, by owner key). */
type Target = BusinessKey | { owner: string }

async function send(target: Target, calls: Call[]): Promise<{ ok: true; answers: Answer[] } | { ok: false; result: GatewayResult }> {
  const payload =
    typeof target === "string"
      ? { kind: "proxy", biz: target, path: "-gfetch", method: "POST", body: { calls } }
      : { kind: "ap-gfetch", owner: target.owner, body: { calls } }
  const r = await gateway(payload, 55_000)
  const b = (r.body || {}) as { ok?: boolean; answers?: Answer[]; error?: string; message?: string }
  if (r.status === 200 && Array.isArray(b.answers)) return { ok: true, answers: b.answers }
  const flow = typeof target === "string" ? "XD-GF" : "XD-GF-AP"
  const error = b.error || b.message || (r.status === 404 ? `The n8n Google fetch (${flow}) is not published.` : `n8n answered with HTTP ${r.status}.`)
  return { ok: false, result: { status: r.status === 200 ? 502 : r.status, body: { ok: false, error } } }
}

export async function loadWebSection(business: BusinessKey, query: Record<string, string>): Promise<GatewayResult> {
  const cfg = WEB[business]
  if (!cfg) return { status: 400, body: { ok: false, error: "Unknown section." } }
  const now = new Date()
  if (query.section === "adsense") {
    const r = webRanges(query, now)
    const P = { ...r, f: /^[A-Za-z]{2}$/.test(query.country || "") ? { country: query.country.toUpperCase() } : {} }
    const first = await send(business, [{ method: "GET", url: "https://adsense.googleapis.com/v2/accounts" }])
    if (!first.ok) return first.result
    const reqs = adsRequests(P, first.answers[0])
    if (!reqs.length || reqs[0].key === "none") return { status: 200, body: adsReport(P, reqs, [], cfg) }
    const got = await send(business, reqs.map((x) => ({ method: "GET" as const, url: x.url })))
    if (!got.ok) return got.result
    return { status: 200, body: adsReport(P, reqs, got.answers, cfg) }
  }
  return report(business, cfg, query, now)
}

async function report(target: Target, cfg: WebCfg, query: Record<string, string>, now: Date): Promise<GatewayResult> {
  const plans = webPlan(query, now, cfg)
  if (!plans.length) return { status: 400, body: { ok: false, error: "Unknown section." } }
  const got = await send(target, plans.map((p) => ({ method: p.method as "POST", url: p.url, body: p.body })))
  if (!got.ok) return got.result
  const out = webReport(query, now, plans, got.answers, cfg)
  return { status: out.ok ? 200 : 502, body: out }
}

// ---------- Autopilot customers ----------

/** Reads a customer's "web-setup" notice value; null when it is missing or not usable. */
export function parseWebSetup(value: string | null | undefined): WebCfg | null {
  let v: Record<string, unknown>
  try {
    v = JSON.parse(String(value || ""))
  } catch {
    return null
  }
  if (!v || typeof v !== "object") return null
  const site = typeof v.site === "string" && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(v.site.replace(/\/$/, "")) ? v.site.replace(/\/$/, "") : ""
  if (!site) return null
  const ga4Property = /^\d{5,15}$/.test(String(v.ga4Property || "")) ? String(v.ga4Property) : ""
  const gscSite = typeof v.gscSite === "string" && /^(https:\/\/[a-z0-9.-]+\/|sc-domain:[a-z0-9.-]+)$/i.test(v.gscSite) ? v.gscSite : ""
  const siteName = typeof v.siteName === "string" && v.siteName ? v.siteName.slice(0, 80) : site.replace(/^https:\/\/(www\.)?/, "")
  const brand = Array.isArray(v.brand) ? v.brand.map((b) => String(b).toLowerCase().slice(0, 60)).filter(Boolean).slice(0, 10) : []
  return { ga4Property, gscSite, site, siteName, brand }
}

const empty = (query: Record<string, string>, now: Date, note: string) => ({
  ok: true,
  section: query.section,
  range: webRanges(query, now),
  filters: {},
  generatedAt: now.toISOString(),
  account: null,
  kpis: [],
  tables: [],
  items: null,
  notes: [note],
  errors: [],
  insights: [],
})

/** Website / Visits / Google Search for an Autopilot customer, from their own Google property and site. */
export async function loadCustomerWebSection(owner: string, cfg: WebCfg | null, query: Record<string, string>): Promise<GatewayResult> {
  const now = new Date()
  const section = query.section
  const gsc = section === "gsc"
  if (!cfg || (gsc ? !cfg.gscSite : !cfg.ga4Property)) {
    const what = gsc ? "Google Search Console" : "Google Analytics"
    return { status: 200, body: empty(query, now, `${what} isn't connected for this account yet. Give Xredible read access to your ${gsc ? "Search Console property" : "GA4 property"} and we'll switch this page on.`) }
  }
  return report({ owner }, cfg, query, now)
}
