---
'@polymorph/tools': patch
'@polymorph/registry': patch
'@polymorph/react-ui': patch
---

The system card and the screen skill say two things an app had to find out by hand.

- A date or time prop takes `CalendarDate`, `CalendarDateTime` or `Time`, and every framework's
  foundation exports all three (`import { CalendarDate } from '@polymorph/react'`, or
  `@polymorph/vue` and so on). An app does not install `@internationalized/date` itself. An app
  that did can import the class from its foundation and remove the package, so only the copy the
  members use is installed. On a page with no build, a date or a time is an ISO 8601 attribute.
- A member binds no listener or attribute it does not declare. The Vue card now says so for
  listeners as well as `class` and `style`: `@submit` on a `Stack` drawn as a form does nothing,
  and vue-tsc does not report it. Stack takes no submit handler in any framework. A form that is
  not a page is the app's own `<form>` with `noValidate` around the members, whose submit handler
  calls `preventDefault()`; a page's form is `FormPage`'s `onSubmit`. Stack's `as` documentation
  says the same.
