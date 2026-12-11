---
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
---

A page can run under a strict Content Security Policy, and `docs/content-security-policy.md` says
what each directive needs. `prepaintScriptHash(options)` returns the `'sha256-…'` source of the
script `prepaintScript(options)` builds, and `prepaintHash(options, root)` from
`@polymorph/engine/vite` that of the script the theme plugin inlines, for a host that sends one
policy for every request. `installThemeCSS` and `appendThemeCSS` take `{ nonce }` and write it on
the `<style>` they add; with none given, they take the nonce of `<meta property="csp-nonce">`,
which Vite writes when `html.cspNonce` is set. Nothing changes for a page without a policy.
