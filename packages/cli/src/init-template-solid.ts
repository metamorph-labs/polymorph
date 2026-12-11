import { layoutTest, RECORDS, VITEST_CONFIG, type TemplateFile } from './init-template'

/**
 * `polymorph init --framework solid --template app`: the starter `init-template.ts` describes, in
 * Solid. The files are the React starter's, in Solid's JSX: the router is a signal kept current
 * while the frame is mounted, the frame lays its destinations out with `<For>` and draws the page
 * the path names with `<Dynamic>`, and `PageTransitions` comes from the foundation,
 * `@polymorph/solid`.
 */

/** The template's files for a Solid app called `name`, in the order `init` writes them. */
export function solidAppTemplate(name: string): TemplateFile[] {
  return [
    { path: 'src/router.ts', contents: ROUTER },
    { path: 'src/pages/Items.tsx', contents: ITEMS },
    { path: 'src/pages/Settings.tsx', contents: SETTINGS },
    { path: 'src/App.tsx', contents: app(name) },
    { path: 'src/App.test.tsx', contents: TEST },
    { path: 'vitest.config.ts', contents: VITEST_CONFIG },
  ]
}

const ROUTER = `import { createSignal, onCleanup, type Accessor } from 'solid-js'

/*
 * The app's router: the path in the address bar, kept current, and a way to change it, with the
 * History API. \`App\` gives \`navigate\` to \`PageTransitions\` once, so every member link routes
 * through it. A router library takes its place the same way: give its navigate function to
 * \`PageTransitions\`.
 */

const CHANGE = 'app:navigate'

/** Goes to a path in this tab. */
export function navigate(href: string): void {
  if (href === window.location.pathname) return
  window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

/** The current path, kept current while the component that asks for it is mounted. */
export function usePath(): Accessor<string> {
  const [path, setPath] = createSignal(window.location.pathname)
  const update = () => setPath(window.location.pathname)
  window.addEventListener('popstate', update)
  window.addEventListener(CHANGE, update)
  onCleanup(() => {
    window.removeEventListener('popstate', update)
    window.removeEventListener(CHANGE, update)
  })
  return path
}
`

const ITEMS = `import { DataTable, ListPage, type DataTableColumn } from '@polymorph/solid-ui'

${RECORDS}

/** The records page: one ListPage, its rows in a DataTable. */
export function Items() {
  return (
    <ListPage
      title="Items"
      description="Everything in one list."
      empty={ITEMS.length === 0}
      emptyState={EMPTY}
    >
      <DataTable
        label="Items"
        columns={COLUMNS}
        data={ITEMS}
        getRowId={(item) => item.id}
        emptyState={EMPTY}
      />
    </ListPage>
  )
}
`

const SETTINGS = `import { ModeSwitch, SettingsPage, SettingsRow } from '@polymorph/solid-ui'

/** The settings page. ModeSwitch keeps the reader's choice of light, dark or the system's mode. */
export function Settings() {
  return (
    <SettingsPage title="Settings">
      <SettingsRow.Group title="Appearance">
        <SettingsRow
          label="Mode"
          description="Light, dark, or the same as the device."
          control={<ModeSwitch label="Mode" />}
        />
      </SettingsRow.Group>
    </SettingsPage>
  )
}
`

/** The frame, with the app's name as its brand. */
function app(name: string): string {
  return `import { PageTransitions } from '@polymorph/solid'
import { AppShell, Badge, type IconRole } from '@polymorph/solid-ui'
import { createMemo, For, type Component } from 'solid-js'
import { Dynamic } from 'solid-js/web'

import { Items } from './pages/Items'
import { Settings } from './pages/Settings'
import { navigate, usePath } from './router'

/** The app's destinations, each a path and the page archetype drawn there. */
const PAGES: { href: string; label: string; icon: IconRole; Page: Component }[] = [
  { href: '/', label: 'Items', icon: 'list-bulleted', Page: Items },
  { href: '/settings', label: 'Settings', icon: 'settings', Page: Settings },
]

/**
 * The frame. The router is given once, to \`PageTransitions\`, so a click on any member link
 * routes through it. AppShell draws the destinations as a rail, and as a bar along the foot on a
 * phone. A path no destination has draws the first one.
 */
export function App() {
  const path = usePath()
  const current = createMemo(() => PAGES.find((page) => page.href === path()) ?? PAGES[0])
  return (
    <PageTransitions onNavigate={navigate}>
      <AppShell
        brand={
          <Badge variant="solid" tone="accent">
            ${name}
          </Badge>
        }
        compactNavigation="bar"
        transitionKey={current().href}
        sidebar={
          <For each={PAGES}>
            {(page) => (
              <AppShell.NavItem
                href={page.href}
                label={page.label}
                icon={page.icon}
                current={page === current()}
              />
            )}
          </For>
        }
      >
        <Dynamic component={current().Page} />
      </AppShell>
    </PageTransitions>
  )
}
`
}

const TEST = layoutTest(
  `import { setMode, setPalette, setSystem } from '@polymorph/engine/runtime'
import { accessibilityFaults, measureLayout, resetToasts } from '@polymorph/engine/testing'
import { render } from 'solid-js/web'
import { catalogue, defaultSystem } from 'virtual:polymorph/theme'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { App } from './App'`,
  {
    mount: `      const dispose = render(() => <App />, document.body.appendChild(document.createElement('div')))`,
    unmount: '      dispose()',
  },
)
