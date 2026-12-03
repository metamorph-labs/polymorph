---
'@polymorph/engine': patch
---

Toast's spec and the store's types say how the two raising forms take their words: `toast` takes
one options object, and a tone's shorthand (`toast.success`) takes the title first and the other
options second, with no options object in the first place. A phase of `toast.promise` is described
as its own value, a title or an options object with its title, rather than as what `toast.success`
takes.
