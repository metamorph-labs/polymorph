# Page transitions

`PageTransitions` mounts once per application. It shows one thin, fixed accent
ribbon at the top of the viewport while a foreground page load, navigation
departure or page arrival is active. The ribbon is decorative and does not
capture pointer input. Existing page loading status text remains the accessible
announcement.

`AppShell` and `AuthPage` accept `transitionKey` and `pending`. The key identifies
the displayed page or authentication step. Changing it restarts an opacity-only
arrival without keying the DOM, remounting forms, duplicating outgoing content,
moving focus or resetting scroll. `pending` reports foreground loading. Additional
page reads and Suspense fallbacks use `usePageTransitionPending`. Overlapping
reads keep the indicator active until each one settles or unmounts. Background
polls must not report pending only because a refresh request is in flight.

Native anchor navigation and imperative browser departures get an exit fade. The
observer does not prevent navigation, change history, delay a request, or alter
click behaviour. Modified clicks, downloads, hash links, cancelled clicks and
new-tab links do not start the departure indicator. A restored page clears
departure state. A bounded recovery also restores a cancelled browser departure.

The recipe is an opacity transition with a growing top bar. It uses the active
system's surface enter/exit durations, easing, ambient loop, accent colour and
smallest spacing step. Reduced motion removes the fade and the loop but keeps a
static indicator for pending work. `data-motion="none"` also disables animation.
No decorative page background is added.

## The application's navigation

`PageTransitions` takes `onNavigate(href)`, the application's router, once for the whole
application. A member that routes its clicks (`design/components/link.md`, Routing) hands a click
that would navigate this tab to it, in place of the browser, when the member has no
`onNavigate` of its own. A member's own `onNavigate` wins, and a member with neither leaves the
click to the browser. The provider gives the function to the members through the engine
(`provideAppNavigation`, `appNavigation`), in the browser only, from when it mounts until it
unmounts, and a member reads it when the click comes, because a member can render before the
provider has mounted. In Vue the prop is `@navigate`, in Svelte and Solid `onNavigate`, and in
Angular the output `(navigate)`.

Every member that routes its clicks reads it, in React, Vue, Svelte, Solid and Angular: Link,
`AppShell.NavItem`, Card's link, `List.Item`, SectionNav, a Breadcrumbs crumb, a crumb chosen
from the trail's overflow and a Timeline event's link. The elements draw the Solid members and read
it the same way, and a page with no build has no provider that gives it, so there each element
routes through its own `navigate` listener or leaves the click to the browser.

