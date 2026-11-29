---
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': minor
---

ListPage takes `body`, `'panel'` or `'bare'`. `'panel'` is the default and draws what the page drew
before. `'bare'` draws no surface, border, shadow, radius or clip around the body, so a `Grid` of
Cards sits on the page, flush with the page's content box. Cards do not nest, and the body panel is
Card's surface, so a collection of cards belongs in a bare body. The empty state of a bare body is
drawn on the page too. The root carries `data-body="bare"` while the body is bare, and the body
region carries `data-list-page-part="body"`. The SwiftUI and Compose ListPage take the same prop
(`PMListPageBody`) and draw every load state of a bare body on the page.

The React Card warns in development when it mounts inside another Card, or inside a ListPage's
panelled body, and names the way out: a Stack inside a Card, `body="bare"` on the ListPage.
