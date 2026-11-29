---
'@polymorph/native': patch
'@polymorph/registry': patch
'@polymorph/spec': patch
'@polymorph/screen': patch
---

SwiftUI: `ProviderButton` takes `provider: .apple`, which AuthenticationServices' own
`SignInWithAppleButton` draws, because no Polymorph package may contain Apple's mark. The app puts
`pmAppleSignIn(title:onRequest:onCompletion:)` around the screen to choose Apple's title, fill
Apple's request and take its answer, and adds the Sign in with Apple capability to its target. No
other platform takes the value: the platform map's new `adds` and `lacks` say which platform draws
a value of a prop and why the others do not, and a screen spec, `pnpm emit` and the run-time check
refuse `provider: "apple"` on the web and on Android with that reason. On the web, Apple's own Sign
in with Apple JS button goes in a `Bespoke` zone.
