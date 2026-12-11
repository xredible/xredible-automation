// lib/autopilot/shopify.ts
//
// Server-only. A customer's Shopify store, for Blog Writer articles (Online Store → Blog posts).
//
// Two ways a store connects (Shopify, since 1 Jan 2026 no new "custom apps" in the store admin):
//  1. App made in the store owner's own Dev Dashboard (same Shopify organization as the store):
//     we swap the Client ID + secret for a 24-hour Admin API token each time (client credentials grant).
//  2. App made anywhere else (a Partner organization, custom distribution to the store): Shopify
//     refuses the client credentials grant ("app and store must be in the same organization"), so the
//     connect falls back to the authorization code grant: the owner approves the app on Shopify, Shopify
//     sends them to /dashboard/shopify/callback, and we keep an expiring offline token (1 hour) with its
//     refresh token (90 days, renewed on every refresh). The app needs these Redirect URLs:
//       https://www.xredible.in/dashboard/shopify/callback   and   https://xredible.in/dashboard/shopify/callback
// A store that still has an old admin-created custom app can paste its Admin API access token (shpat_…).

import { createHmac, timingSafeEqual } from "node:crypto"

export const SHOPIFY_API = "2026-07"
export const SHOPIFY_SCOPES = ["read_content", "write_content"]

/**
 * token: an old shpat_ token. access/refresh/expires: from the authorization code grant (expires in ms);
 * shopifyToken renews access + refresh in place, so the caller saves the cred again when it changed.
 */
export type ShopifyCred = { clientId?: string; clientSecret?: string; token?: string; access?: string; refresh?: string; expires?: number }

/** Shopify refused the client credentials grant: the app has to be approved on the store (authorization code grant). */
export class ShopifyNeedsApproval extends Error {
  constructor() {
    super("Shopify needs you to approve the app on your store.")
  }
}

export const shopifyCallbackPath = "/dashboard/shopify/callback"

/** Where the store owner approves the app. redirectUri must be one of the app's Redirect URLs. */
export function shopifyAuthorizeUrl(shop: string, clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({ client_id: clientId, scope: SHOPIFY_SCOPES.join(","), redirect_uri: redirectUri, state })
  return `https://${shop}/admin/oauth/authorize?${q}`
}

/** Checks Shopify's signature on the callback (hmac over the other query values, sorted). */
export function shopifyCallbackSigned(query: URLSearchParams, clientSecret: string): boolean {
  const hmac = query.get("hmac") || ""
  const rest = [...query.entries()].filter(([k]) => k !== "hmac" && k !== "signature").sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const msg = rest.map(([k, v]) => `${k}=${v}`).join("&")
  const want = createHmac("sha256", clientSecret).update(msg).digest("hex")
  const a = Buffer.from(want)
  const b = Buffer.from(hmac.toLowerCase())
  return a.length === b.length && timingSafeEqual(a, b)
}

type TokenAnswer = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string; errors?: unknown }

async function tokenCall(shop: string, form: Record<string, string>): Promise<{ r: Response; j: TokenAnswer | null }> {
  let r: Response
  try {
    r = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": UA },
      body: new URLSearchParams(form),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    })
  } catch {
    throw new Error("Couldn't reach your Shopify store. Check the store address.")
  }
  const text = await r.text()
  let j: TokenAnswer | null = null
  try {
    j = JSON.parse(text)
  } catch {}
  return { r, j }
}

const whyOf = (j: TokenAnswer | null) => `${j?.error || ""} ${j?.error_description || ""} ${typeof j?.errors === "string" ? j.errors : ""}`.toLowerCase()

/** After the owner approves the app: swaps the one-time code for an expiring offline token + refresh token. */
export async function shopifyExchangeCode(shop: string, clientId: string, clientSecret: string, code: string): Promise<ShopifyCred> {
  const { r, j } = await tokenCall(shop, { client_id: clientId, client_secret: clientSecret, code, expiring: "1" })
  if (!r.ok || !j?.access_token) {
    if (r.status === 400 || r.status === 401) throw new Error("Shopify didn't accept the app's Client secret. Copy it again from the app's Settings in the Dev Dashboard and connect again.")
    throw new Error(`Shopify answered ${r.status} when connecting.`)
  }
  return { clientId, clientSecret, access: j.access_token, ...(j.refresh_token ? { refresh: j.refresh_token, expires: Date.now() + (Number(j.expires_in) || 3600) * 1000 } : {}) }
}
export type ShopifyBlog = { id: string; title: string; handle: string }

const UA = "XredibleAutopilot/1.0"

/** "mystore", "mystore.myshopify.com", an admin link or the shop's own domain → "mystore.myshopify.com". */
export async function cleanShop(input: string): Promise<string> {
  const s = String(input || "").trim().toLowerCase()
  if (!s) throw new Error("Enter your store address, like mystore.myshopify.com")
  const admin = /admin\.shopify\.com\/store\/([a-z0-9][a-z0-9-]*)/.exec(s)
  if (admin) return `${admin[1]}.myshopify.com`
  const my = /([a-z0-9][a-z0-9-]*)\.myshopify\.com/.exec(s)
  if (my) return `${my[1]}.myshopify.com`
  if (/^[a-z0-9][a-z0-9-]*$/.test(s)) return `${s}.myshopify.com`
  // The shop's own domain (www.brand.com): every Shopify storefront tells its myshopify address in /meta.json.
  const host = s.replace(/^https?:\/\//, "").replace(/[/?#].*$/, "")
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) throw new Error("Enter your store address, like mystore.myshopify.com")
  try {
    const r = await fetch(`https://${host}/meta.json`, { headers: { "User-Agent": UA }, cache: "no-store", signal: AbortSignal.timeout(15_000) })
    const j = (await r.json().catch(() => null)) as { myshopify_domain?: string } | null
    const d = String(j?.myshopify_domain || "").toLowerCase()
    if (/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(d)) return d
  } catch {}
  throw new Error("That doesn't look like a Shopify store. Use the address ending in .myshopify.com (Shopify admin → Settings → Domains).")
}

/**
 * An Admin API token: the pasted one, the approved app's (renewed when it runs out), or a fresh 24-hour
 * one from the Client ID + secret. Throws ShopifyNeedsApproval when the app has to be approved on the store.
 */
export async function shopifyToken(shop: string, cred: ShopifyCred): Promise<string> {
  if (cred.token) return cred.token
  if (cred.access && !cred.refresh) return cred.access // a non-expiring offline token
  if (cred.access && cred.refresh) {
    if ((cred.expires || 0) > Date.now() + 120_000) return cred.access
    if (!cred.clientId || !cred.clientSecret) throw new Error("Your Shopify connection has run out. Connect the store again.")
    const { r, j } = await tokenCall(shop, { client_id: cred.clientId, client_secret: cred.clientSecret, grant_type: "refresh_token", refresh_token: cred.refresh })
    if (!r.ok || !j?.access_token) {
      if (r.status === 400 || r.status === 401) throw new Error("Your Shopify connection has run out (it lasts 90 days without posting). Connect the store again in Blog Writer.")
      throw new Error(`Shopify answered ${r.status} when renewing the connection.`)
    }
    cred.access = j.access_token
    if (j.refresh_token) cred.refresh = j.refresh_token
    cred.expires = Date.now() + (Number(j.expires_in) || 3600) * 1000
    return cred.access
  }
  if (!cred.clientId || !cred.clientSecret) throw new Error("Enter the Client ID and Client secret of your Shopify app.")
  const { r, j } = await tokenCall(shop, { grant_type: "client_credentials", client_id: cred.clientId, client_secret: cred.clientSecret })
  if (r.ok && j?.access_token) return j.access_token
  // The app isn't in the store's own organization (e.g. a Partner app), isn't installed yet, or Shopify
  // otherwise refuses this grant: the owner approves it on Shopify instead.
  if ([400, 401, 403, 404].includes(r.status) || whyOf(j).includes("shop_not_permitted")) throw new ShopifyNeedsApproval()
  throw new Error(`Shopify answered ${r.status} when connecting.`)
}

/** Shopify refused the token for this call (401/403 or "access denied"); detail is Shopify's own words. */
export class ShopifyDenied extends Error {
  constructor(public status: number, public detail: string) {
    super(
      status === 401
        ? "Shopify didn't accept the access. Connect the store again."
        : `The Shopify app is missing the content access. Add read_content and write_content to the app's version, release it, and update the app on your store. (Shopify said: ${detail ? detail.slice(0, 160) : `error ${status}`})`,
    )
  }
}

async function gql<T>(shop: string, token: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  let r: Response
  try {
    r = await fetch(`https://${shop}/admin/api/${SHOPIFY_API}/graphql.json`, {
      method: "POST",
      headers: { "X-Shopify-Access-Token": token, "Content-Type": "application/json", "User-Agent": UA },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    })
  } catch {
    throw new Error("Couldn't reach your Shopify store.")
  }
  const text = await r.text()
  let j: { data?: T; errors?: { message?: string }[] | string } | null = null
  try {
    j = JSON.parse(text)
  } catch {}
  const said = j?.errors ? (typeof j.errors === "string" ? j.errors : j.errors.map((e) => e.message).join("; ")) : text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
  if (r.status === 401 || r.status === 403) {
    console.warn(`[shopify] ${shop} admin api ${r.status}: ${said.slice(0, 300)}`)
    throw new ShopifyDenied(r.status, said)
  }
  if (!r.ok || !j) throw new Error(`Shopify answered ${r.status}.${said ? ` (${said.slice(0, 160)})` : ""}`)
  if (j.errors) {
    if (/access denied|scope/i.test(said)) {
      console.warn(`[shopify] ${shop} admin api access denied: ${said.slice(0, 300)}`)
      throw new ShopifyDenied(403, said)
    }
    throw new Error(said.slice(0, 200) || "Shopify returned an error.")
  }
  return j.data as T
}

/** Checks the access and returns the store, its domain and its blogs. */
export async function shopifyVerify(shop: string, cred: ShopifyCred): Promise<{ name: string; url: string; blogs: ShopifyBlog[]; scopes: string[] }> {
  const token = await shopifyToken(shop, cred)
  // A token from the Client ID + secret alone can come back without the store's content access (an app
  // outside the store's organization gets an app-only token): then the owner approves the app on Shopify.
  const fromSecretOnly = !cred.token && !cred.access
  try {
    return await verifyWith(shop, token)
  } catch (e) {
    if (fromSecretOnly && e instanceof ShopifyDenied) throw new ShopifyNeedsApproval()
    throw e
  }
}

async function verifyWith(shop: string, token: string): Promise<{ name: string; url: string; blogs: ShopifyBlog[]; scopes: string[] }> {
  const d = await gql<{
    shop: { name: string; primaryDomain: { url: string } }
    currentAppInstallation: { accessScopes: { handle: string }[] }
    blogs: { nodes: ShopifyBlog[] }
  }>(shop, token, `{ shop { name primaryDomain { url } } currentAppInstallation { accessScopes { handle } } blogs(first: 25) { nodes { id title handle } } }`)
  const scopes = d.currentAppInstallation.accessScopes.map((s) => s.handle)
  if (!scopes.includes("write_content")) throw new ShopifyDenied(403, `this connection has ${scopes.join(", ") || "no access"}`)
  return { name: d.shop.name, url: d.shop.primaryDomain.url.replace(/\/+$/, ""), blogs: d.blogs.nodes, scopes }
}

/** Makes a "News" blog on a store that has none yet (needed before the first article). */
export async function shopifyCreateBlog(shop: string, cred: ShopifyCred, title = "News"): Promise<ShopifyBlog> {
  const token = await shopifyToken(shop, cred)
  const d = await gql<{ blogCreate: { blog: ShopifyBlog | null; userErrors: { message: string }[] } }>(shop, token, `mutation($blog: BlogCreateInput!) { blogCreate(blog: $blog) { blog { id title handle } userErrors { message } } }`, { blog: { title } })
  if (!d.blogCreate.blog) throw new Error("Shopify didn't create the blog: " + d.blogCreate.userErrors.map((x) => x.message).join("; ").slice(0, 200))
  return d.blogCreate.blog
}

/** Publishes one article, or saves it hidden ("draft"). */
export async function shopifyPublish(
  shop: string,
  cred: ShopifyCred,
  to: { blogId: string; url?: string; author: string },
  post: { title: string; html: string; excerpt: string; status: "publish" | "draft" },
): Promise<{ id: string; link: string }> {
  if (!to.blogId) throw new Error("No Shopify blog is chosen. Connect the store again.")
  const token = await shopifyToken(shop, cred)
  const article = { blogId: to.blogId, title: post.title, body: post.html, isPublished: post.status === "publish", author: { name: to.author || "Team" }, ...(post.excerpt ? { summary: `<p>${esc(post.excerpt)}</p>` } : {}) }
  const d = await gql<{ articleCreate: { article: { id: string; handle: string; blog: { handle: string } } | null; userErrors: { field?: string[]; message: string }[] } }>(
    shop,
    token,
    `mutation($article: ArticleCreateInput!) { articleCreate(article: $article) { article { id handle blog { handle } } userErrors { field message } } }`,
    { article },
  )
  const e = d.articleCreate.userErrors
  if (e.length || !d.articleCreate.article) throw new Error("Shopify didn't save the article: " + (e.map((x) => x.message).join("; ") || "unknown reason").slice(0, 200))
  const a = d.articleCreate.article
  const base = (to.url || `https://${shop}`).replace(/\/+$/, "")
  return { id: a.id, link: `${base}/blogs/${a.blog.handle}/${a.handle}` }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export type ShopifyArticle = { id: string; title: string; url: string; published: boolean; publishedAt: string | null; words: number; summary: boolean; image: boolean; tags: string[]; author: string }

/** The store's newest blog articles (every blog), for the dashboard's Blog page. */
export async function shopifyArticles(shop: string, cred: ShopifyCred, site: string, first = 50): Promise<ShopifyArticle[]> {
  const token = await shopifyToken(shop, cred)
  const d = await gql<{
    articles: { nodes: { id: string; title: string; handle: string; isPublished: boolean; publishedAt: string | null; summary: string | null; body: string | null; image: { url: string } | null; tags: string[]; author: { name: string } | null; blog: { handle: string } }[] }
  }>(shop, token, `query($n: Int!) { articles(first: $n, sortKey: PUBLISHED_AT, reverse: true) { nodes { id title handle isPublished publishedAt summary body image { url } tags author { name } blog { handle } } } }`, { n: Math.max(1, Math.min(100, first)) })
  const text = (html: string | null) => (html || "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ")
  const base = site.replace(/\/+$/, "") || `https://${shop}`
  return d.articles.nodes.map((a) => ({
    id: a.id,
    title: a.title,
    url: `${base}/blogs/${a.blog.handle}/${a.handle}`,
    published: a.isPublished,
    publishedAt: a.publishedAt,
    words: text(a.body).split(/\s+/).filter(Boolean).length,
    summary: text(a.summary).trim().length > 20,
    image: !!a.image?.url,
    tags: a.tags || [],
    author: a.author?.name || "",
  }))
}
