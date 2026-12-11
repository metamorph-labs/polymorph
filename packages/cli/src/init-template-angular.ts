import { layoutTest, RECORDS, VITEST_CONFIG, type TemplateFile } from './init-template'

/**
 * `polymorph init --framework angular --template app`: the starter `init-template.ts` describes,
 * in Angular. The pages are standalone components with inline templates, as the welcome app's
 * are; the router is a root service that holds the path in a signal; the frame lays its
 * destinations out with `@for` and draws the page the path names with `NgComponentOutlet`; and
 * `PageTransitions` (`<pm-page-transitions>`) comes from the foundation, `@polymorph/angular`.
 * The file names are Angular's own: `app.ts` beside `main.ts`, and lowercase pages.
 */

/** The template's files for an Angular app called `name`, in the order `init` writes them. */
export function angularAppTemplate(name: string): TemplateFile[] {
  return [
    { path: 'src/router.ts', contents: ROUTER },
    { path: 'src/pages/items.ts', contents: ITEMS },
    { path: 'src/pages/settings.ts', contents: SETTINGS },
    { path: 'src/app.ts', contents: app(name) },
    { path: 'src/app.test.ts', contents: TEST },
    { path: 'vitest.config.ts', contents: VITEST_CONFIG },
  ]
}

const ROUTER = `import { DestroyRef, inject, Injectable, signal } from '@angular/core'

/*
 * The app's router: the path in the address bar, kept current, and a way to change it, with the
 * History API. \`App\` gives \`navigate\` to \`<pm-page-transitions>\` once, so every member link
 * routes through it. A router library takes its place the same way: hand its navigation to
 * \`(navigate)\` on \`<pm-page-transitions>\`.
 */

const CHANGE = 'app:navigate'

/** The current path, kept current while the application runs, and a way to change it. */
@Injectable({ providedIn: 'root' })
export class AppRouter {
  private readonly current = signal(window.location.pathname)

  /** The current path. */
  readonly path = this.current.asReadonly()

  constructor() {
    const update = () => this.current.set(window.location.pathname)
    window.addEventListener('popstate', update)
    window.addEventListener(CHANGE, update)
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('popstate', update)
      window.removeEventListener(CHANGE, update)
    })
  }

  /** Goes to a path in this tab. */
  navigate(href: string): void {
    if (href === window.location.pathname) return
    window.history.pushState(null, '', href)
    window.dispatchEvent(new Event(CHANGE))
  }
}
`

const ITEMS = `import { Component } from '@angular/core'
import { DataTable, ListPage, type DataTableColumn } from '@polymorph/angular-ui'

${RECORDS}

/** The records page: one ListPage, its rows in a DataTable. */
@Component({
  selector: 'app-items',
  imports: [DataTable, ListPage],
  template: \`
    <pm-list-page
      title="Items"
      description="Everything in one list."
      [empty]="items.length === 0"
      [emptyState]="empty"
    >
      <pm-data-table
        label="Items"
        [columns]="columns"
        [data]="items"
        [getRowId]="rowId"
        [emptyState]="empty"
      />
    </pm-list-page>
  \`,
})
export class Items {
  protected readonly items = ITEMS
  protected readonly columns = COLUMNS
  protected readonly empty = EMPTY
  protected readonly rowId = (item: Item): string => item.id
}
`

const SETTINGS = `import { Component } from '@angular/core'
import { ModeSwitch, SettingsPage, SettingsRow, SettingsRowGroup } from '@polymorph/angular-ui'

/** The settings page. ModeSwitch keeps the reader's choice of light, dark or the system's mode. */
@Component({
  selector: 'app-settings',
  imports: [ModeSwitch, SettingsPage, SettingsRow, SettingsRowGroup],
  template: \`
    <pm-settings-page title="Settings">
      <pm-settings-row-group title="Appearance">
        <pm-settings-row label="Mode" description="Light, dark, or the same as the device.">
          <pm-mode-switch slot="control" label="Mode" />
        </pm-settings-row>
      </pm-settings-row-group>
    </pm-settings-page>
  \`,
})
export class Settings {}
`

/** The frame, with the app's name as its brand. */
function app(name: string): string {
  return `import { NgComponentOutlet } from '@angular/common'
import { Component, computed, inject, type Type } from '@angular/core'
import { PageTransitions } from '@polymorph/angular'
import { AppShell, AppShellNavItem, Badge, type IconRole } from '@polymorph/angular-ui'

import { Items } from './pages/items'
import { Settings } from './pages/settings'
import { AppRouter } from './router'

/** The app's destinations, each a path and the page archetype drawn there. */
const PAGES: { href: string; label: string; icon: IconRole; page: Type<unknown> }[] = [
  { href: '/', label: 'Items', icon: 'list-bulleted', page: Items },
  { href: '/settings', label: 'Settings', icon: 'settings', page: Settings },
]

/**
 * The frame. The router is given once, to \`<pm-page-transitions>\`, so a click on any member
 * link routes through it. AppShell draws the destinations as a rail, and as a bar along the foot
 * on a phone. A path no destination has draws the first one.
 */
@Component({
  selector: 'app-root',
  imports: [AppShell, AppShellNavItem, Badge, NgComponentOutlet, PageTransitions],
  template: \`
    <pm-page-transitions (navigate)="router.navigate($event)">
      <pm-app-shell compactNavigation="bar" [transitionKey]="current().href">
        <pm-badge slot="brand" variant="solid" tone="accent">${name}</pm-badge>
        <ng-container ngProjectAs="[slot=sidebar]">
          @for (page of pages; track page.href) {
            <pm-app-shell-nav-item
              [href]="page.href"
              [label]="page.label"
              [icon]="page.icon"
              [current]="page === current()"
            />
          }
        </ng-container>
        <ng-container *ngComponentOutlet="current().page" />
      </pm-app-shell>
    </pm-page-transitions>
  \`,
})
export class App {
  protected readonly router = inject(AppRouter)
  protected readonly pages = PAGES
  protected readonly current = computed(
    () => PAGES.find((page) => page.href === this.router.path()) ?? PAGES[0],
  )
}
`
}

/*
 * The app is bootstrapped as \`main.ts\` bootstraps it, into its own \`<app-root>\`, which the
 * test takes away again with the application.
 */
const TEST = layoutTest(
  `// Vitest serves Angular's packages as they are published, partially compiled, where the build
// links them ahead of time, so the compiler is loaded to link them at run time.
import '@angular/compiler'
// The vocabulary's base layer, which the entry imports beside the theme.
import '@polymorph/angular-ui/base.css'

import { provideZonelessChangeDetection } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { setMode, setPalette, setSystem } from '@polymorph/engine/runtime'
import { accessibilityFaults, measureLayout, resetToasts } from '@polymorph/engine/testing'
import { catalogue, defaultSystem } from 'virtual:polymorph/theme'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { App } from './app'`,
  {
    mount: `      const host = document.body.appendChild(document.createElement('app-root'))
      const app = await bootstrapApplication(App, {
        providers: [provideZonelessChangeDetection()],
      })
      await app.whenStable()`,
    unmount: `      app.destroy()
      host.remove()`,
  },
)
