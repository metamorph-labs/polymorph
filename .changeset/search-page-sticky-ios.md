---
'@polymorph/native': patch
---

SearchPage's `stickySearch` keeps the search block in view on iOS, as on the web: the field and
its filters are the pinned section header of a lazy stack, which stays at the top of the page's
scroll view while the results scroll under it, over the page's background. At rest the page is
drawn as before. Compose still draws nothing for the prop.
