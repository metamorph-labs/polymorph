---
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
---

Each Angular member's `styles` are minified, as an application's Vite build minifies a stylesheet.
The Angular CLI adds a library component's `styles` to the application's JavaScript as the library
wrote them, so the recipes' comments and whitespace shipped in every Angular application. The
rules are the same; a page that draws one Angular Button ships about 9 kB less gzipped JavaScript.
