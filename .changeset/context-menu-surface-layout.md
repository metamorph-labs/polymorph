---
'@polymorph/recipes': patch
'@polymorph/registry': patch
---

A ContextMenu's surface lays out as the parent's own child. The member wraps its child in a span
with no box, and a parent's rules for its children matched the span: in a Grid, a wrapped Card took
one column of twelve. The child now takes from the span what places and sizes it as an item (its
grid area, flex sizing, order, alignment and inline size), unless its own recipe sets those. The
spec says the member draws that span, where it said it draws no wrapper.
