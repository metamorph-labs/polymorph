---
'@polymorph/react-ui': patch
---

Lightbox's states fixture no longer lists `[dir="rtl"]` among its `requiredSelectors`. Its previous
and next arrows mirror through Icon, whose recipe draws those roles reversed under the nearest
`dir="rtl"`, and the Lightbox spec says so.
