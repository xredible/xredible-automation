// GET /dashboard/shopify/callback — Shopify sends the store owner back here after they approve the
// Blog Writer app (authorization code grant; see lib/autopilot/shopify.ts). Add this URL, on both
// https://www.xredible.in and https://xredible.in, under the app's Redirect URLs in the Dev Dashboard.

import { timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { currentUser } from "@/lib/dashboard/auth"
import { SITE } from "@/lib/autopilot/linkedin"
import { open } from "@/lib/autopilot/crypto"
import { ensureTrial } from "@/lib/autopilot/service"
import { requestToolDrafts } from "@/lib/autopilot/db"
import { channelFor, connectExtraShopify, connectShopify, itemsFor } from "@/lib/autopilot/tools"
import { ownerKey } from "@/lib/autopilot/brands"
import { shopifyCallbackSigned, shopifyExchangeCode } from "@/lib/autopilot/shopify"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

type Pending = { state: string; owner: string; shop: string; clientId: string; clientSecret: string; blog: string; extra: boolean }

const same = (a: string, b: string) => a.length > 0 && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export async function GET(request: Request) {
  const me = await currentUser()
  if (!me) return NextResponse.redirect(`${SITE}/dashboard`)
  const owner = await ownerKey(me.email)
  const url = new URL(request.url)
  const q = url.searchParams
  // Back to the Blog Writer page on the same host (the dashboard sign-in lives there).
  const back = (m: string) => NextResponse.redirect(new URL(`/dashboard?p=blog&${m}`, url.origin))
  const jar = await cookies()
  let p: Pending | null = null
  try {
    p = JSON.parse(open(jar.get("xd_shopify")?.value || "")) as Pending
  } catch {}
  jar.delete({ name: "xd_shopify", path: "/dashboard" })
  if (q.get("error")) return back("c=cancelled")
  if (!p || p.owner !== owner || !same(p.state, q.get("state") || "")) return back("c=expired")
  const shop = (q.get("shop") || "").toLowerCase()
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) || shop !== p.shop) return back("c=error&msg=" + encodeURIComponent("Shopify sent you back from a different store. Check the store address and try again."))
  if (!shopifyCallbackSigned(q, p.clientSecret)) return back("c=error&msg=" + encodeURIComponent("Shopify's answer didn't match the Client secret. Copy the Client secret again from the app's Settings and connect again."))
  try {
    const cred = await shopifyExchangeCode(shop, p.clientId, p.clientSecret, q.get("code") || "")
    await ensureTrial(owner, "blog")
    const input = { platform: "shopify", shop, blog: p.blog }
    if (p.extra) {
      await connectExtraShopify(owner, input, cred)
      return back("c=extra")
    }
    await connectShopify(owner, input, cred)
    const ch = await channelFor(owner, "blog")
    const items = await itemsFor(owner, "blog")
    if (ch?.settings.about && !items.length) await requestToolDrafts(owner, "blog", 3).catch(() => {})
    return back("c=connected")
  } catch (e) {
    return back("c=error&msg=" + encodeURIComponent(e instanceof Error ? e.message.slice(0, 200) : "Connecting Shopify failed."))
  }
}
