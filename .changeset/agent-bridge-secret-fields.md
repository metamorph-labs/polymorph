---
'@polymorph/engine': patch
---

The agent bridge withholds the value of every field that holds a secret, by the same rule that
keeps one out of the page's HTML (`holdsSecret`): a password field, and now also a text field
whose `autocomplete` names a password, a one-time code or a card's number or security code. Such
a value is replaced wherever a snapshot, a query or an action's answer would repeat it, and the
field gives no description. Before, only `type="password"` was read, so an `Input` with
`autoComplete="one-time-code"` or `"cc-number"` gave an agent what the person typed.
