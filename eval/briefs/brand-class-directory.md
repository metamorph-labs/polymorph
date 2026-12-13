# Screen brief — Class directory

**Audience.** The parents of the children in one primary school class, looking up another family
to arrange a play date or a lift home.

**The product.** Sunny Class, the directory the class's parents share. It is playful and loud,
like a sticker book: a sunny yellow ground, hot pink, thick black ink outlines, hard offset
shadows, Baloo 2 at its heaviest weight, and bouncy motion. It has to look like Sunny Class and
nothing else, and every word on it has to draw in its own typeface.

**What it has to do.**

- Show every family in the class, one entry each, with the child's name, the child's picture or
  initials, and the parents' names. The container supplies the families, and there may be any
  number.
- Let a parent find a family by typing part of a child's or a parent's name. The container
  filters the families as the parent types.
- Each entry offers to message that family.
- When no family matches what was typed, say so, and offer to clear what was typed.

**What it must not do.**

- Invent a component. If the vocabulary cannot express something, that is a finding to report,
  not a `<div>` to write.
- Express any style in the screen. No colours, no spacing values, no class names: the product's
  look belongs to its theme.

**Notes.** The families, the text typed and every handler are supplied by the container; the
screen is composition only.
