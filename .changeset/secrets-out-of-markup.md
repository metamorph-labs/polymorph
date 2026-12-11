---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A field that holds a secret no longer has its value in an attribute of the page's HTML, where
session-replay tools, error reports and saved copies of the page would keep it. A secret field
is a password field, or a field whose `autoComplete` names a password, a one-time code or a card
number (`current-password`, `new-password`, `one-time-code`, `cc-number`, `cc-csc`). OTPInput's
code and an `Input type="password"` (or with such an `autoComplete`) are written through the
input's `value` property, drawn, controlled, typed or reset, in every web renderer, as
PasswordInput's password already was. A form's reset no longer writes a secret field's value as
its default. Nothing changes in how the fields read, post or reset.

Two things a consumer may see. A server render draws a secret field empty, and the value appears
when the page hydrates. Input decides whether its field holds a secret at its first draw, so a
field that becomes a password field later keeps React's behaviour; PasswordInput's reveal keeps
its password out of the markup.

The engine exports the rule as `secretField(type, autocomplete)`, `holdsSecret(element)`,
`writeSecret(element, text)` and `SECRET_AUTOCOMPLETE`.
