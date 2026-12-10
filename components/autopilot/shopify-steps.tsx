// The once-only steps a store owner follows to let Blog Writer post to their Shopify blog
// (Dev Dashboard app with read_content + write_content, installed on the store; apps outside the
// store's own organization are approved on Shopify and come back to /dashboard/shopify/callback).

export function ShopifySteps() {
  return (
    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--muted)]">
      <li>
        Open the{" "}
        <a href="https://dev.shopify.com/dashboard" target="_blank" rel="noreferrer" className="underline">
          Shopify Dev Dashboard
        </a>{" "}
        signed in as the store owner. Click <b>Create app</b> → <b>Start from Dev Dashboard</b>, name it &ldquo;Xredible&rdquo; and click <b>Create</b>.
      </li>
      <li>
        On the app&rsquo;s <b>Versions</b> page, set <b>App URL</b> to <code>https://xredible.in</code>, <b>Scopes</b> to <code>read_content,write_content</code> and add these two <b>Redirect URLs</b>: <code>https://www.xredible.in/dashboard/shopify/callback</code> and <code>https://xredible.in/dashboard/shopify/callback</code>. Then click <b>Release</b>.
      </li>
      <li>
        Click <b>Install app</b> (on the <b>Installs</b> card), pick your store and click <b>Install</b>.
      </li>
      <li>
        Open the app&rsquo;s <b>Settings</b> and copy the <b>Client ID</b> and <b>Client secret</b> from the <b>Credentials</b> card into the boxes below.
      </li>
      <li>
        Click <b>Connect Shopify</b>. If Shopify opens and asks you to approve the app, click <b>Install</b> (or <b>Update</b>): it brings you back here, connected.
      </li>
    </ol>
  )
}
