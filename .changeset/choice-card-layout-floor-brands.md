---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/screen': patch
'@polymorph/tools': patch
'@polymorph/native': patch
---

ChoiceCard takes three optional additions. Existing ChoiceCards draw as before.

- `layout="inline"` draws an option's icon at the start of its label, centred on the label's
  first line, with the description under the label. The default, `stacked`, keeps the icon above
  the label. The layout never changes on its own: options without a description stay stacked
  until a screen asks for `inline`.
- `minColumns` (1, 2 or 3) is the fewest columns the cards take however narrow the container,
  as Grid's `minColumns`. It is never more than `columns`: a larger floor is read as `columns`.
- An option may take `brand` (`google`, `microsoft` or `github`) in place of `icon`. The option
  shows the provider's mark beside its name, in the provider's colours, at the icon's size and
  in either layout, decorative, so the option is still named by its label alone. A disabled
  option's mark is desaturated and faded, as on a disabled ProviderButton. `ChoiceCardOption` is
  now the union `ChoiceCardIconOption | ChoiceCardBrandOption`, both exported, so an option with
  both `icon` and `brand` does not type-check.

The SwiftUI and Compose ChoiceCards take the same three: `minColumns`, `layout` and an option's
`brand` (`PMBrandName`), drawn with ProviderButton's marks. A native option given both draws the
brand.
