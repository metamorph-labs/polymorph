---
'@polymorph/screen': patch
---

A `null` in the host's data or a state's data, bound to an optional prop or an optional field of a
structured object whose type takes no `null`, is drawn as no value, so the member draws its
default rather than reading the null. A `null` the type takes, or one bound to a required prop, is
handed on as before.
