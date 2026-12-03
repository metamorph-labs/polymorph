import { Component } from '@angular/core'

import { contextMenuLayoutLaw } from '@polymorph/conformance/context-menu-layout'

import { Grid } from '../layout/Grid'
import { mountComponent } from '../mount'
import { Card } from '../structure/Card'
import { ContextMenu } from './ContextMenu'

/** A Grid of three Cards, the second wrapped in a ContextMenu. */
@Component({
  selector: 'test-context-menu-grid',
  imports: [Grid, Card, ContextMenu],
  template: `<pm-grid [columns]="3">
    <pm-card>One</pm-card>
    <pm-context-menu [entries]="entries"><pm-card>Two</pm-card></pm-context-menu>
    <pm-card>Three</pm-card>
  </pm-grid>`,
})
class InGrid {
  readonly entries = [{ label: 'Assign to me', onSelect: () => {} }]
}

/**
 * Where ContextMenu's surface is laid out in the Angular shell
 * (`design/components/context-menu.md`), as `@polymorph/conformance/context-menu-layout` states
 * it for every web shell.
 */
contextMenuLayoutLaw({
  shell: 'Angular',
  async mount() {
    await mountComponent(InGrid)
  },
})
