import { layoutTest, RECORDS, VITEST_CONFIG, type TemplateFile } from './init-template'

/**
 * `polymorph init --framework vue --template app`: the starter `init-template.ts` describes, in
 * Vue. The pages are single-file components with `<script setup>`, the router is a ref kept
 * current while the frame is mounted, the frame draws the page the path names with
 * `<component :is>`, and `PageTransitions` comes from the foundation, `@polymorph/vue`.
 */

/** The template's files for a Vue app called `name`, in the order `init` writes them. */
export function vueAppTemplate(name: string): TemplateFile[] {
  return [
    { path: 'src/router.ts', contents: ROUTER },
    { path: 'src/pages/Items.vue', contents: ITEMS },
    { path: 'src/pages/Settings.vue', contents: SETTINGS },
    { path: 'src/App.vue', contents: app(name) },
    { path: 'src/App.test.ts', contents: TEST },
    { path: 'vitest.config.ts', contents: VITEST_CONFIG },
  ]
}

const ROUTER = `import { onBeforeUnmount, onMounted, shallowRef, type Ref } from 'vue'

/*
 * The app's router: the path in the address bar, kept current, and a way to change it, with the
 * History API. \`App.vue\` gives \`navigate\` to \`PageTransitions\` once, so every member link
 * routes through it. A router library takes its place the same way: give its navigate function
 * to \`PageTransitions\`.
 */

const CHANGE = 'app:navigate'

/** Goes to a path in this tab. */
export function navigate(href: string): void {
  if (href === window.location.pathname) return
  window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

/** The current path, kept current while the component that asks for it is mounted. */
export function usePath(): Readonly<Ref<string>> {
  const path = shallowRef(window.location.pathname)
  const update = () => {
    path.value = window.location.pathname
  }
  onMounted(() => {
    window.addEventListener('popstate', update)
    window.addEventListener(CHANGE, update)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('popstate', update)
    window.removeEventListener(CHANGE, update)
  })
  return path
}
`

const ITEMS = `<script setup lang="ts">
// The records page: one ListPage, its rows in a DataTable.
import { DataTable, ListPage, type DataTableColumn } from '@polymorph/vue-ui'

${RECORDS}
</script>

<template>
  <ListPage
    title="Items"
    description="Everything in one list."
    :empty="ITEMS.length === 0"
    :emptyState="EMPTY"
  >
    <DataTable
      label="Items"
      :columns="COLUMNS"
      :data="ITEMS"
      :getRowId="(item) => item.id"
      :emptyState="EMPTY"
    />
  </ListPage>
</template>
`

const SETTINGS = `<script setup lang="ts">
// The settings page. ModeSwitch keeps the reader's choice of light, dark or the system's mode.
import { ModeSwitch, SettingsPage, SettingsRow } from '@polymorph/vue-ui'
</script>

<template>
  <SettingsPage title="Settings">
    <SettingsRow.Group title="Appearance">
      <SettingsRow label="Mode" description="Light, dark, or the same as the device.">
        <template #control>
          <ModeSwitch label="Mode" />
        </template>
      </SettingsRow>
    </SettingsRow.Group>
  </SettingsPage>
</template>
`

/** The frame, with the app's name as its brand. */
function app(name: string): string {
  return `<script setup lang="ts">
import { PageTransitions } from '@polymorph/vue'
import { AppShell, Badge, type IconRole } from '@polymorph/vue-ui'
import { computed, type Component } from 'vue'

import Items from './pages/Items.vue'
import Settings from './pages/Settings.vue'
import { navigate, usePath } from './router'

/** The app's destinations, each a path and the page archetype drawn there. */
const PAGES: { href: string; label: string; icon: IconRole; page: Component }[] = [
  { href: '/', label: 'Items', icon: 'list-bulleted', page: Items },
  { href: '/settings', label: 'Settings', icon: 'settings', page: Settings },
]

/*
 * The frame. The router is given once, to \`PageTransitions\`, so a click on any member link
 * routes through it. AppShell draws the destinations as a rail, and as a bar along the foot on a
 * phone. A path no destination has draws the first one.
 */
const path = usePath()
const current = computed(() => PAGES.find((page) => page.href === path.value) ?? PAGES[0])
</script>

<template>
  <PageTransitions @navigate="navigate">
    <AppShell compactNavigation="bar" :transitionKey="current.href">
      <template #brand>
        <Badge variant="solid" tone="accent">${name}</Badge>
      </template>
      <template #sidebar>
        <AppShell.NavItem
          v-for="page in PAGES"
          :key="page.href"
          :href="page.href"
          :label="page.label"
          :icon="page.icon"
          :current="page === current"
        />
      </template>
      <component :is="current.page" />
    </AppShell>
  </PageTransitions>
</template>
`
}

const TEST = layoutTest(
  `import { setMode, setPalette, setSystem } from '@polymorph/engine/runtime'
import { accessibilityFaults, measureLayout, resetToasts } from '@polymorph/engine/testing'
import { catalogue, defaultSystem } from 'virtual:polymorph/theme'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { createApp, nextTick } from 'vue'

import App from './App.vue'`,
  {
    mount: `      const app = createApp(App)
      app.mount(document.body.appendChild(document.createElement('div')))
      await nextTick()`,
    unmount: '      app.unmount()',
  },
)
