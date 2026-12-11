---
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
---

The Angular foundation no longer depends on `@zag-js/dom-query` or `tslib`, and the Angular
vocabulary no longer depends on `tslib`: neither package's build imports them. An Angular app
keeps its own `tslib`, which Angular's build needs.
