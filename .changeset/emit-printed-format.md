---
'@polymorph/spec': patch
'@polymorph/tools': patch
---

`emit` formats a web screen it prints with the Prettier config that applies in the current
directory, as it formats one it writes with its path's config. A printed screen was formatted with
Prettier's defaults (double quotes, semicolons), so a project that redirected it formatted it again.
