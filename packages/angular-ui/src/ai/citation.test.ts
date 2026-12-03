import { Component, input } from '@angular/core'

import { citationRouteLaw, type CitationRouteSource } from '@polymorph/conformance/citation-route'

import { mountComponent } from '../mount'
import { Citation } from './Citation'

/**
 * Citation's routing seam in the Angular shell (`design/components/citation.md` §Routing), as
 * `@polymorph/conformance/citation-route` states it for every web shell. A caller routes the mark
 * by binding `(navigate)`, so the routed mount is a host whose template binds it.
 */

@Component({
  selector: 'test-routed-citation',
  imports: [Citation],
  template: `<pm-citation [index]="index()" [source]="source()" (navigate)="routed()($event)" />`,
})
class RoutedCitation {
  readonly index = input.required<number>()
  readonly source = input.required<CitationRouteSource>()
  readonly routed = input.required<(href: string) => void>()
}

@Component({
  selector: 'test-citation',
  imports: [Citation],
  template: `<pm-citation [index]="index()" [source]="source()" />`,
})
class PlainCitation {
  readonly index = input.required<number>()
  readonly source = input.required<CitationRouteSource>()
}

citationRouteLaw({
  shell: 'Angular',
  async mount({ index, source, onNavigate }) {
    if (onNavigate === undefined) await mountComponent(PlainCitation, { index, source })
    else await mountComponent(RoutedCitation, { index, source, routed: onNavigate })
  },
})
