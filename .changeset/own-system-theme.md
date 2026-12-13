---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/tools': patch
'@polymorph/native': patch
---

A system can separate with a heavy outline and hard shadows, and set its type in a rounded face:

- `depth: "outlined"` draws every surface and control with a 2px outline, one step stronger in
  colour, and each shadow step as a hard copy of the surface, offset with no blur, in ink. The
  other depths keep their look.
- The outline's width is a token, `--pm-border-width` (`border.width` in the token document):
  2px under `outlined` and 1px under every other depth. Every member's surface and control outline
  reads it, and a focus mark inside an invalid field's or a selected cell's border moves in by it.
  Dividers between rows and the focus mark keep their widths.
- `typePersonality: "rounded"` is for a rounded face: titles at 700, display at 800, a looser
  tracking and a heavier icon stroke. Nunito and Baloo 2 are measured, so a system that names
  either gets a fallback face scaled to it.

`PMTheme` gains `borderWidth` on iOS, Android and Dart. The Swift initializer defaults it to 1,
and the iOS loader reads a token document written without it as 1; a Kotlin or Dart theme built by
hand passes it. The SwiftUI and Compose members do not read it yet.

`polymorph theme propose` (`propose_theme`) defines a product's own system from its brief:

- It reads colours by name ("teal", "hot pink", "sunny yellow") or as CSS writes them (`#ff69b4`,
  `rgb()`, `hsl()`): the first seeds the accent's hue, the second the gradient's, and one before
  "background" or too pale for a fill seeds the neutrals.
- It reads a font family the engine measures ("Nunito", "Fraunces headings") or a mood of type
  ("rounded type", "serif headings") into the font slots and the type personality.
- It reads "sticker", "outlined" and "cartoon" as `depth: outlined`, and "bouncy" as expressive
  motion.
- `--name` (the tool's `name`), or "for Classmates" in the brief, names the system and the palette
  after the product.
- Without `--based-on`, it starts from the house system the words move least, and its answer's
  `basedOn.why` says why. It still reports every word it could not place.
