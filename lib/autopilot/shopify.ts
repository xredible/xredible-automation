// lib/autopilot/shopify.ts
//
// Server-only. A customer's Shopify store, for Blog Writer articles (Online Store → Blog posts).
//
// How the customer connects (Shopify, since 1 Jan 2026 no new "custom apps" in the store admin):
//   Shopify Dev Dashboard (dev.shopify.com) → Create app "Xredible" → version with the scopes
//   read_content + write_content → Release → Install on their store → copy Client ID + Client secret.
// We keep the two sealed and swap them for a 24-hour Admin API token each time we publish
// (client credentials grant). A store that still has an old admin-created custom app can paste
// its Admin API access token (shpat_…) instead.

export const SHOPIFY_API = "2026-07"
export const SHOPIFY_SCOPES = ["read_content", "write_content"]

export type ShopifyCred = { clientId?: string; clientSecret?: string; token?: string }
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

/** An Admin API token: the pasted one, or a fresh 24-hour one from the Client ID + secret. */
export async function shopifyToken(shop: string, cred: ShopifyCred): Promise<string> {
  if (cred.token) return cred.token
  if (!cred.clientId || !cred.clientSecret) throw new Error("Enter the Client ID and Client secret of your Shopify app.")
  let r: Response
  try {
    r = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: cred.clientId, client_secret: cred.clientSecret }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    })
  } catch {
    throw new Error("Couldn't reach your Shopify store. Check the store address.")
  }
  const text = await r.text()
  let j: { access_token?: string; error?: string; error_description?: string; errors?: unknown } | null = null
  try {
    j = JSON.parse(text)
  } catch {}
  if (r.ok && j?.access_token) return j.access_token
  const why = `${j?.error || ""} ${j?.error_description || ""} ${typeof j?.errors === "string" ? j.errors : ""}`.toLowerCase()
  if (why.includes("shop_not_permitted")) throw new Error("Shopify says this app isn't allowed on this store. Create the app in the Dev Dashboard while signed in as the store owner (same Shopify organization as the store), then install it on the store.")
  if (r.status === 404 || why.includes("not found") || why.includes("cannot be found")) throw new Error("Shopify couldn't find the app on this store. In the Dev Dashboard, release a version and press Install app for this store first.")
  if (r.status === 400 || r.status === 401) throw new Error("Shopify didn't accept the Client ID and Client secret. Copy both again from the app's Settings in the Dev Dashboard.")
  throw new Error(`Shopify answered ${r.status} when connecting.`)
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
  const j = (await r.json().catch(() => null)) as { data?: T; errors?: { message?: string }[] | string } | null
  if (r.status === 401) throw new Error("Shopify didn't accept the access. Connect the store again.")
  if (r.status === 403) throw new Error("The Shopify app is missing the content access. Add read_content and write_content to the app's version, release it, and update the app on your store.")
  if (!r.ok || !j) throw new Error(`Shopify answered ${r.status}.`)
  if (j.errors) {
    const msg = typeof j.errors === "string" ? j.errors : j.errors.map((e) => e.message).join("; ")
    if (/access denied|scope/i.test(msg)) throw new Error("The Shopify app is missing the content access. Add read_content and write_content to the app's version, release it, and update the app on your store.")
    throw new Error(msg.slice(0, 200) || "Shopify returned an error.")
  }
  return j.data as T
}

/** Checks the access and returns the store, its domain and its blogs. */
export async function shopifyVerify(shop: string, cred: ShopifyCred): Promise<{ name: string; url: string; blogs: ShopifyBlog[]; scopes: string[] }> {
  const token = await shopifyToken(shop, cred)
  const d = await gql<{
    shop: { name: string; primaryDomain: { url: string } }
    currentAppInstallation: { accessScopes: { handle: string }[] }
    blogs: { nodes: ShopifyBlog[] }
  }>(shop, token, `{ shop { name primaryDomain { url } } currentAppInstallation { accessScopes { handle } } blogs(first: 25) { nodes { id title handle } } }`)
  const scopes = d.currentAppInstallation.accessScopes.map((s) => s.handle)
  if (!scopes.includes("write_content")) throw new Error("The Shopify app can't write blog posts yet. Add the write_content (and read_content) access to the app's version, release it, and update the app on your store.")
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
