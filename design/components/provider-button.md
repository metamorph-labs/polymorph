# ProviderButton

A Button preset for signing in with an external provider such as Google. It shows the
provider's mark beside the app's own sentence, with a fixed appearance.

It relates to Button as CopyButton does, applied to federated sign-in. It has no substrate.
Without it, an auth screen could offer "Continue with Google" only as plain text: `Button` takes
an `IconRole` and has no slot, the icon set has no brand roles (a brand is not a meaning, so it
is never a *role*), and application code may not draw an `<svg>`.

ProviderButton is **not a Button with an `icon`**. An icon is a meaning the theme draws in
`currentColor`. A provider's mark belongs to the provider, and its brand terms fix its geometry
and colours. So it comes through a different path, `BrandMark` (`icon.md` §Brand marks), and
cannot be recoloured, sized off the scale, or replaced with the app's own drawing. It is **not a
Link**: pressing it starts a sign-in flow that the app's controller owns, not navigation to a
destination. It is **not a provider list**. Which providers a tenant may use, in what order, and
what happens when there are none or exactly one, is policy that the backend decides and the
screen renders: one `ProviderButton` per offered provider, in a `Stack`.

## Anatomy

```
[root <button> — Button outline/neutral, by reference]
  [mark — BrandMark, decorative] | [spinner — while loading]
  [label]
```

## API

```ts
interface ProviderButtonProps {
  provider: 'google' | 'microsoft' | 'github' // BrandMark's closed set
  label: string                                // the whole sentence — "Continue with Google"
  size?: 'sm' | 'md' | 'lg'                    // conventions §2; default 'md'
  loading?: boolean                            // the ceremony has started and has not answered
  disabled?: boolean
  type?: 'button' | 'submit'                   // default 'button'
  onClick?: (event) => void
}
```

Attributes: all of Button's (`data-variant="outline"`, `data-tone="neutral"`, `data-size`,
`data-state="loading"?`, `data-disabled?`), plus `data-provider`.

**`label` is the whole sentence, required, and not assembled.** The vocabulary has no
`"Continue with {provider}"` template. The vocabulary writes no text, word order around a brand
name differs by language ("Mit Google fortfahren"), and the providers' terms constrain the
phrasing ("Sign in with Google", never "Google login"). The app's catalog owns the text; the
member owns the mark.

**No `variant`, no `tone`.** The cell is fixed at `outline`/`neutral`. A multi-colour mark is
legible, and within the providers' terms, only on a neutral surface. On `solid`/`accent`,
Google's "G" would sit on an arbitrary brand colour, which its guidelines specifically forbid. A
cell that must never be chosen is not offered (ConfirmDialog's law: make the wrong assembly
impossible to write).

**The set is closed, and BrandMark owns it.** Adding a provider means adding a mark to BrandMark
after reading the provider's terms, not passing a `src` prop. Enterprise SSO (a SAML or OIDC
connection with no public brand) is an ordinary `Button` with `icon="key"` or `icon="locked"`,
because it has a meaning, not a trademark. Apple is the one provider whose mark no package may
hold, so it is not in BrandMark's set, and iOS draws it with the system's own button (Apple, on
iOS only, below).

## Apple, on iOS only

`provider` takes `apple` on iOS and on no other platform. The iOS platform map adds the value
(`design/platforms/ios.json`, `adds`), and the web and Android maps say why they lack it and what
to use instead (`lacks`). No Polymorph package contains Apple's mark, on any platform: Apple
licenses its Sign in with Apple artwork only to Apple Developer Program members, for their own
apps, and forbids copying, modifying or redistributing it. So no member draws the mark, and none
imitates Apple's button with a symbol. On iOS, AuthenticationServices' own `SignInWithAppleButton`
draws it. The screen validator, and so `pnpm emit` and the run-time check, refuse
`provider: "apple"` on the web and on Android with the map's reason: on the web, put Apple's own
Sign in with Apple JS button in a `Bespoke` zone; on Android, the app draws Apple's button in its
own code, from the artwork Apple licenses to the app's developer.

- **The title.** Apple's button shows one of Apple's three titles, which the system writes in the
  person's language, and takes no other words. `label` is never drawn, so a label Apple does not
  allow changes nothing a person sees or hears, and the button's name is the title it shows.
  `label` sizes the button instead, as it sizes a ProviderButton beside it, so the app's catalog
  holds the sentence the button shows. The title is `pmAppleSignIn`'s `title`: `signIn` ("Sign in
  with Apple"), `signUp` ("Sign up with Apple"), or `continue` ("Continue with Apple"), the
  default, which Apple's words fit on a sign-in screen and a sign-up screen alike.
- **The style.** Light mode draws Apple's white outlined style, which Apple gives a white or light
  background, so the button sits with the other providers' outline cell. Dark mode draws Apple's
  white style, which Apple gives a dark background. Apple's black style is not used: on a light
  surface it would be the one filled button among outlined ones.
- **The size and the corners.** The height is the height of a ProviderButton of the same `size`
  and `label`, at every text size, and never under Apple's 30-point minimum, so Apple's button is
  never smaller than a provider button beside it. The width fills the column as the other
  providers' buttons do, and is never under Apple's 140-point minimum. The corners are the theme's
  control radius, clipped, and at most a capsule; Apple allows any radius from square corners to a
  capsule. The system draws its own rounding inside the clip, so a control radius smaller than the
  system's own shows the system's.
- **Disabled and loading.** Apple's button has neither state. Disabled, the member stops presses,
  VoiceOver says the button is dimmed, and the button is drawn at half opacity, as a disabled
  provider's mark is. Loading, the member stops presses and reports "Loading", and the button is
  drawn unchanged, because nothing may be drawn over Apple's button and Apple's own sheet shows
  the person the sign-in under way.
- **A press.** Apple's button runs Apple's flow itself, and the member hands that flow to the app
  rather than hiding it behind `onClick`. A press commits the field being edited, runs `onClick`,
  where an app records the press or sets `loading`, then hands Apple's request
  (`ASAuthorizationAppleIDRequest`) to `pmAppleSignIn`'s `onRequest`, where the app sets the
  scopes it asks for and its nonce. Apple's answer (`Result<ASAuthorization, Error>`) comes back to
  `onCompletion`: the credential, or an error, `ASAuthorizationError.canceled` when the person
  closes Apple's sheet. `pmAppleSignIn` is a view modifier the app puts around the screen, so an
  emitted screen takes it from the app around it. `type: 'submit'` submits no form, because
  Apple's answer arrives after the person signs in. Without `pmAppleSignIn` the button is
  disabled, because a press would run Apple's flow and drop its answer.
- **The capability is the app's.** The member cannot tell whether the app has the Sign in with
  Apple capability: iOS gives an app no public way to read its own entitlements while it runs
  (Security's `SecTaskCopyValueForEntitlement` is a macOS function), and the provisioning
  profile an App Store build is signed with is not in the app. So the button is live whenever
  `pmAppleSignIn` is set. Without the capability a press shows no sheet: Apple's flow fails at
  once.
- **What the app still does.** It adds the Sign in with Apple capability to its target (the
  `com.apple.developer.applesignin` entitlement) and turns Sign in with Apple on for its App ID;
  sends the credential's identity token and authorization code to its server, which verifies the
  token with Apple; keeps the user identifier, because Apple sends the name and email only the
  first time; and checks the credential's state (`ASAuthorizationAppleIDProvider`'s
  `getCredentialState`) when it opens. When an app must offer Sign in with Apple is Apple's rule
  for the app to follow.

## Recipes (exact tokens)

Button `outline`/`neutral` **by reference**, as Link's button variant and CopyButton do. The
element uses Button's attributes and `composes` its recipe, so the base, the §2 sizing,
rest/hover/press/disabled, the press feedback and the shared focus ring (conventions §4) all apply
without being restated. Button itself correctly has no slot for a mark.

| Part | Tokens |
| --- | --- |
| root | `composes: button`; every cell is Button's. In a column (`AuthPage`'s card, a `Stack`) it stretches to the column width, like that archetype's actions |
| mark | `BrandMark` at the button's `size` (Icon's three token sizes, the space a glyph would take) · `flex: none` · decorative |
| label | Button's label cell: ellipsis, no wrap; on iOS at the accessibility text sizes, and on Android from a font scale of 1.5, it wraps, as Button's does |
| loading | Button's `button.spinner` binding (`spin`) in the mark's place; the mark is replaced, the label stays |
| disabled | Button's cell for text and border; the **mark** gets `filter: grayscale(1)` · `opacity: 0.5`. A mark has its own fills, so left unchanged it would be the only coloured part of a disabled button. It is desaturated as a whole, never repainted in a theme colour |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| google | `provider="google"` | `data-provider`, `outline`/`neutral`/`md` |
| microsoft | `provider="microsoft"` | `data-provider` |
| github | `provider="github"` | the mark takes the text colour |
| small / large | `size` | `data-size` |
| loading | `loading` | `data-state="loading"`, `aria-busy` |
| disabled | `disabled` | `data-disabled` |
| a chooser | three, in a `Grid columns={3} gap={3}` | each stretches to its column: three across a wide window, one under another on a phone |
| localized | a German sentence | — |
| apple (iOS only) | `provider="apple"` inside `pmAppleSignIn` | `data-provider`, Apple's own button |

`requiredSelectors`: `:hover`, `:active`, `:focus-visible`, `[data-disabled]`,
`[data-state="loading"]`. These are Button's, reached through `composes`. They are listed
because a member that lost one would look like a Button but behave like a div.

## Motion

Button's bindings, unchanged: `stateFeedback` on colour, `button.press`, `button.spinner`
while loading. Nothing of its own.

## Icons

No icon role. `BrandMark` (`google`, `microsoft`, `github`), and `loading` (Button's spinner)
while sign-in is in progress. `apple` has no mark of the vocabulary's: the system's button draws
Apple's.

## A11y

A real `<button>`; the accessible name is `label` and nothing else. The mark is `aria-hidden`,
because a named mark would read "Google, Continue with Google". `loading` sets `aria-busy`, keeps
the name and the focus, and ignores presses, so a repeated Enter cannot start sign-in twice.
`aria-describedby` passes through for supporting text ("Your organization requires single
sign-on"). The button draws `label`, so an outside label, as a SettingsRow's `aria-labelledby`,
describes it with the `aria-describedby` the caller gives and never replaces its name (WCAG
2.5.3). On iOS and Android a press commits the field being edited before `onClick` runs, as
Button's does (`button.md`).

```contract
role root button
name root from label
key Enter activates on root
announces busy when loading
name root from label when loading
key Enter nothing on root when loading
```

## Agent

An agent reads whether the button is disabled and whether its sign-in is under way, and presses
it. A press is the button's own click, so a disabled or loading button does nothing, and a submit
button submits its form, as for a person. The press starts the sign-in the application's
controller runs. The person completes it with the provider, on a page whose controls are the
provider's and not members an agent reaches.

```agent
state disabled boolean as root data-disabled
state loading boolean as root aria-busy
action press calls onClick
```
