---
'@polymorph/native': patch
---

ProviderButton's spec and the iOS README say that the Sign in with Apple capability is the app's:
iOS gives an app no public way to read its own entitlements while it runs, so the `apple` button
is live whenever `pmAppleSignIn` is set, and a press in an app without the capability shows no
sheet. Nothing in the member changes.
