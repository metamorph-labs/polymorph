---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Citation and SourceList pass a source's `href` through `contentAddress`. A source whose address
content may not hold (`javascript:`, `data:`, `//host`) draws as a source with no address: the
mark and the title are text, nothing opens, and `onNavigate` is never called. SourceList shows a
source's `domain` only where it is the link's host or a parent of it, ignoring a leading `www.`;
where they disagree it shows the link's own host, so a row cannot name one site and open another.
The engine exports the comparison as `sourceDomain(href, domain)`.
