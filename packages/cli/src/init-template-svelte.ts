import { layoutTest, RECORDS, VITEST_CONFIG, type TemplateFile } from './init-template'

/**
 * `polymorph init --framework svelte --template app`: the starter `init-template.ts` describes,
 * in Svelte 5. The pages are components, the router reads the path through
 * `createSubscriber` as the foundation's `useMode` reads the mode, the frame's slots are
 * snippets and it draws the page the path names as a dynamic component, and `PageTransitions`
 * comes from the foundation, `@polymorph/svelte`.
 */

/** The template's files for a Svelte app called `name`, in the order `init` writes them. */
export function svelteAppTemplate(name: string): TemplateFile[] {
  return [
    { path: 'src/router.ts', contents: ROUTER },
    { path: 'src/pages/Items.svelte', contents: ITEMS },
    { path: 'src/pages/Settings.svelte', contents: SETTINGS },
    { path: 'src/App.svelte', contents: app(name) },
    { path: 'src/App.test.ts', contents: TEST },
    { path: 'vitest.config.ts', contents: VITEST_CONFIG },
  ]
}

const ROUTER = `import { createSubscriber } from 'svelte/reactivity'

/*
 * The app's router: the path in the address bar, kept current, and a way to change it, with the
 * History API. \`App.svelte\` gives \`navigate\` to \`PageTransitions\` once, so every member
 * link routes through it. A router library takes its place the same way: give its navigate
 * function to \`PageTransitions\`.
 */

const CHANGE = 'app:navigate'

/** Goes to a path in this tab. */
export function navigate(href: string): void {
  if (href === window.location.pathname) return
  window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

/**
 * The current path. Read in markup, a \`$derived\` or an \`$effect\`, \`current\` follows every
 * change, and what read it runs again.
 */
export function usePath(): { readonly current: string } {
  const subscribe = createSubscriber((update) => {
    window.addEventListener('popstate', update)
    window.addEventListener(CHANGE, update)
    return () => {
      window.removeEventListener('popstate', update)
      window.removeEventListener(CHANGE, update)
    }
  })
  return {
    get current() {
      subscribe()
      return window.location.pathname
    },
  }
}
`

const ITEMS = `<script lang="ts">
// The records page: one ListPage, its rows in a DataTable.
import { DataTable, ListPage, type DataTableColumn } from '@polymorph/svelte-ui'

${RECORDS}
</script>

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
`

const SETTINGS = `<script lang="ts">
// The settings page. ModeSwitch keeps the reader's choice of light, dark or the system's mode.
import { ModeSwitch, SettingsPage, SettingsRow } from '@polymorph/svelte-ui'
</script>

<SettingsPage title="Settings">
  <SettingsRow.Group title="Appearance">
    <SettingsRow label="Mode" description="Light, dark, or the same as the device.">
      {#snippet control()}
        <ModeSwitch label="Mode" />
      {/snippet}
    </SettingsRow>
  </SettingsRow.Group>
</SettingsPage>
`

/** The frame, with the app's name as its brand. */
function app(name: string): string {
  return `<script lang="ts">
import { PageTransitions } from '@polymorph/svelte'
import { AppShell, Badge, type IconRole } from '@polymorph/svelte-ui'
import type { Component } from 'svelte'

import Items from './pages/Items.svelte'
import Settings from './pages/Settings.svelte'
import { navigate, usePath } from './router'

/** The app's destinations, each a path and the page archetype drawn there. */
const PAGES: { href: string; label: string; icon: IconRole; Page: Component }[] = [
  { href: '/', label: 'Items', icon: 'list-bulleted', Page: Items },
  { href: '/settings', label: 'Settings', icon: 'settings', Page: Settings },
]

/*
 * The frame. The router is given once, to \`PageTransitions\`, so a click on any member link
 * routes through it. AppShell draws the destinations as a rail, and as a bar along the foot on a
 * phone. A path no destination has draws the first one.
 */
const path = usePath()
const current = $derived(PAGES.find((page) => page.href === path.current) ?? PAGES[0])
</script>

<PageTransitions onNavigate={navigate}>
  <AppShell compactNavigation="bar" transitionKey={current.href}>
    {#snippet brand()}
      <Badge variant="solid" tone="accent">${name}</Badge>
    {/snippet}
    {#snippet sidebar()}
      {#each PAGES as page (page.href)}
        <AppShell.NavItem
          href={page.href}
          label={page.label}
          icon={page.icon}
          current={page === current}
        />
      {/each}
    {/snippet}
    <current.Page />
  </AppShell>
</PageTransitions>
`
}

const TEST = layoutTest(
  `import { setMode, setPalette, setSystem } from '@polymorph/engine/runtime'
import { accessibilityFaults, measureLayout, resetToasts } from '@polymorph/engine/testing'
import { flushSync, mount, unmount } from 'svelte'
import { catalogue, defaultSystem } from 'virtual:polymorph/theme'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import App from './App.svelte'`,
  {
    mount: `      const app = mount(App, { target: document.body.appendChild(document.createElement('div')) })
      flushSync()`,
    unmount: '      await unmount(app)',
  },
)
