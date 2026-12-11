---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

CopyButton and CodeBlock's copy control no longer throw on a page that has no clipboard. A page
that is not a secure context, such as an app opened on a phone over plain `http://` on the local
network, has no `navigator.clipboard`; there, and when the browser refuses or throws on the
write, the press changes nothing, confirms nothing, leaves no unhandled rejection and writes one
development warning that names the member and the reason. The Vue, Svelte, Solid, Angular and
element members threw a `TypeError` there before, and CodeBlock's gave no warning for a refusal.

The engine exports `copyText(text, member)`, which resolves `true` once the clipboard has the
text and `false` otherwise, and never rejects.
