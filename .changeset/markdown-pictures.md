---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Markdown takes an optional `images` prop that decides which pictures in the text are drawn:
`'allowed'` (every picture, the default and the behaviour until now), `'refused'` (none), or a
list of hosts such as `['images.example.org']`, compared exactly with each `http` or `https`
picture's host. A picture it does not draw is its alt text and no `img`, so the browser never
requests it. Every picture it draws carries `referrerpolicy="no-referrer"`. A model's reply is
shaped by what it read, so text a third party wrote can make it name a picture whose address
carries what the reader said: a chat product sets `images="refused"` or names its own hosts. The
engine exports `markdownImageShown(src, images)` and the `MarkdownImages` type.
