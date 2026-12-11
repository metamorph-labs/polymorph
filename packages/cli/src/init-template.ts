/**
 * What `polymorph init --template app` writes in place of the welcome screen: an app with a
 * frame, two pages, its own router and a layout test. It is the smallest app that shows where
 * each piece goes, so every file is one a person reads in a few minutes and then edits. In React:
 *
 * - `src/App.tsx`: the router given once to `PageTransitions`, and the AppShell around the page
 *   the path names, with the destinations as a bar along a phone's foot.
 * - `src/router.ts`: the History API, a few lines, with no router dependency.
 * - `src/pages/Items.tsx`: a ListPage with a handful of rows to replace.
 * - `src/pages/Settings.tsx`: a SettingsPage holding the ModeSwitch.
 * - `src/App.test.tsx` and `vitest.config.ts`: each page at a phone's width and a desktop's,
 *   measured with `measureLayout`, in Chromium.
 *
 * Vue, Svelte, Solid and Angular write the same app in their own idiom
 * (`init-template-vue.ts`, `init-template-svelte.ts`, `init-template-solid.ts`,
 * `init-template-angular.ts`): the same files where the framework has them, the same members,
 * the same words and the same test. The records, the Vitest config and the theme the test resets
 * to are written once, here, so the five starters stay one starter.
 *
 * Everything else, the theme and the red rules included, is what `init` writes for every app.
 */

/** The template names `--template` takes. */
export const TEMPLATES = ['app'] as const
export type Template = (typeof TEMPLATES)[number]

/**
 * The tools the template's test runs with, at the ranges this repository tests with:
 * Vitest in its browser mode, through Playwright, and axe, which `accessibilityFaults` loads. `init.test.ts` holds the table to the root
 * `package.json`. The app adds no dependency it runs with.
 */
export const TEMPLATE_TOOLING: Readonly<Record<string, string>> = {
  '@vitest/browser-playwright': '^4.1.10',
  'axe-core': '^4.12.1',
  playwright: '^1.62.0',
  vitest: '^4.1.10',
}

/**
 * The members the template uses, in every framework. `init` refuses the template in a framework
 * whose vocabulary does not ship one of them, before it writes anything, and each framework's
 * test holds its files to this list.
 */
export const TEMPLATE_MEMBERS: readonly string[] = [
  'AppShell',
  'Badge',
  'DataTable',
  'ListPage',
  'ModeSwitch',
  'SettingsPage',
  'SettingsRow',
]

/** The script the template adds to the app's manifest. */
export const TEMPLATE_SCRIPTS: Readonly<Record<string, string>> = { test: 'vitest run' }

/** One file the template writes, by its path in the app. */
export interface TemplateFile {
  path: string
  contents: string
}

/** The template's files for an app called `name`, in the order `init` writes them. */
export function appTemplate(name: string): TemplateFile[] {
  return [
    { path: 'src/router.ts', contents: ROUTER },
    { path: 'src/pages/Items.tsx', contents: ITEMS },
    { path: 'src/pages/Settings.tsx', contents: SETTINGS },
    { path: 'src/App.tsx', contents: app(name) },
    { path: 'src/App.test.tsx', contents: TEST },
    { path: 'vitest.config.ts', contents: VITEST_CONFIG },
  ]
}

const ROUTER = `import { useSyncExternalStore } from 'react'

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

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(CHANGE, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(CHANGE, onChange)
  }
}

/** The current path. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}
`

/**
 * The records the Items page starts from, its columns and its empty state, as the TypeScript
 * every framework's page declares them. `DataTableColumn` is each vocabulary's own.
 */
export const RECORDS = `interface Item {
  id: string
  name: string
  owner: string
  status: string
}

/** Rows to start from. Replace them with the app's own records. */
const ITEMS: Item[] = [
  { id: '1', name: 'Quarterly report', owner: 'Ana Silva', status: 'Draft' },
  { id: '2', name: 'Team handbook', owner: 'Ravi Menon', status: 'In review' },
  { id: '3', name: 'Supplier contract', owner: 'Mei Chen', status: 'Signed' },
  { id: '4', name: 'Launch checklist', owner: 'Tom Okafor', status: 'Draft' },
]

const COLUMNS: DataTableColumn<Item>[] = [
  { key: 'name', header: 'Name' },
  { key: 'owner', header: 'Owner' },
  { key: 'status', header: 'Status' },
]

const EMPTY = { title: 'No items yet', description: 'Items you add show here.' }`

const ITEMS = `import { DataTable, ListPage, type DataTableColumn } from '@polymorph/react-ui'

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

const SETTINGS = `import { ModeSwitch, SettingsPage, SettingsRow } from '@polymorph/react-ui'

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
  return `import { AppShell, Badge, PageTransitions, type IconRole } from '@polymorph/react-ui'
import type { FunctionComponent } from 'react'

import { Items } from './pages/Items'
import { Settings } from './pages/Settings'
import { navigate, usePath } from './router'

/** The app's destinations, each a path and the page archetype drawn there. */
const PAGES: { href: string; label: string; icon: IconRole; Page: FunctionComponent }[] = [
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
  const current = PAGES.find((page) => page.href === path) ?? PAGES[0]
  return (
    <PageTransitions onNavigate={navigate}>
      <AppShell
        brand={
          <Badge variant="solid" tone="accent">
            ${name}
          </Badge>
        }
        compactNavigation="bar"
        transitionKey={current.href}
        sidebar={PAGES.map((page) => (
          <AppShell.NavItem
            key={page.href}
            href={page.href}
            label={page.label}
            icon={page.icon}
            current={page === current}
          />
        ))}
      >
        <current.Page />
      </AppShell>
    </PageTransitions>
  )
}
`
}

const TEST = layoutTest(
  `import { setMode, setPalette, setSystem } from '@polymorph/engine/runtime'
import { accessibilityFaults, measureLayout, resetToasts } from '@polymorph/engine/testing'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { catalogue, defaultSystem } from 'virtual:polymorph/theme'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { App } from './App'`,
  {
    mount: `      const root = createRoot(document.body.appendChild(document.createElement('div')))
      flushSync(() => root.render(<App />))`,
    unmount: '      root.unmount()',
  },
)

/**
 * The layout test, around the lines that mount and unmount the app, which are each
 * framework's own: the theme reset to the app's pairing in light mode, then each page at a
 * phone's width and a desktop's, measured with `measureLayout` and read by axe through
 * `accessibilityFaults`. `resetToasts` runs after each test, so a page that shows a toast leaves
 * none for the next. `imports` are the test's import lines; `mount` leaves the app drawn, and
 * `unmount` takes it away.
 */
export function layoutTest(imports: string, app: { mount: string; unmount: string }): string {
  return `${imports}

// The app's own pairing in light mode, whatever an earlier run stored.
beforeAll(() => {
  setSystem(defaultSystem)
  setPalette(catalogue.systems[defaultSystem] ?? '')
  setMode('light')
})

// A toast a page shows is cleared before the next test, so one test's toast is not another's.
afterEach(resetToasts)

/*
 * Each page at a phone's width and a desktop's, measured: nothing scrolls sideways, no text or
 * figure is cut, broken or blank, no control is hidden, stretched or too small, and every focus
 * mark shows. axe then reads the page (\`axe-core\`, a dev dependency) with its default rules:
 * the names, roles, landmarks and headings a screen reader needs.
 */
for (const path of ['/', '/settings']) {
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ] as const) {
    it(\`lays out \${path} at \${width}px with no fault\`, async () => {
      await page.viewport(width, height)
      window.history.replaceState(null, '', path)
${app.mount}
      const { faults } = await measureLayout()
      const accessibility = await accessibilityFaults()
${app.unmount}
      expect(faults).toEqual([])
      expect(accessibility).toEqual([])
    })
  }
}
`
}

/** The test runner's config: the app's own Vite config, in Chromium. Every framework's is this. */
export const VITEST_CONFIG = `import { playwright } from '@vitest/browser-playwright'
import { defineConfig, mergeConfig } from 'vitest/config'

import app from './vite.config'

// The tests run in Chromium, through Playwright, with the app's own Vite config, so the theme is
// the app's. Install Chromium once: \`npx playwright install chromium\`.
export default mergeConfig(
  app,
  defineConfig({
    test: {
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: [{ browser: 'chromium' }],
      },
    },
  }),
)
`
