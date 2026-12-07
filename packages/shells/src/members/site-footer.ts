import {
  cond,
  describeMember,
  each,
  el,
  fx,
  identity,
  lit,
  run,
  slot,
  text,
  type FixtureChild,
  type FixtureValue,
  type StateEntry,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

const COLUMNS = [
  {
    id: 'product',
    title: 'Product',
    links: [
      { id: 'analytics', label: 'Analytics', href: '#analytics' },
      { id: 'automation', label: 'Automation', href: '#automation' },
      { id: 'pricing', label: 'Pricing', href: '#pricing' },
    ],
  },
  {
    id: 'resources',
    title: 'Resources',
    links: [
      { id: 'docs', label: 'Docs', href: '#docs' },
      { id: 'guides', label: 'Guides', href: '#guides' },
      { id: 'changelog', label: 'Changelog', href: '#changelog' },
    ],
  },
  {
    id: 'company',
    title: 'Company',
    links: [
      { id: 'about', label: 'About', href: '#about' },
      { id: 'careers', label: 'Careers', href: '#careers' },
      { id: 'blog', label: 'Blog', href: '#blog' },
    ],
  },
  {
    id: 'help',
    title: 'Help',
    links: [
      { id: 'support', label: 'Support', href: '#support' },
      { id: 'status', label: 'Status', href: '#status' },
    ],
  },
]

const LEGAL = [
  { id: 'privacy', label: 'Privacy', href: '#privacy' },
  { id: 'terms', label: 'Terms', href: '#terms' },
]

const LONG = [
  {
    id: 'integrations',
    title: 'Integrations and data sources for every team',
    links: [
      { id: 'warehouses', label: 'Warehouses, lakes and the pipelines between them', href: '#w' },
      { id: 'crm', label: 'Customer relationship tools', href: '#crm' },
    ],
  },
  ...COLUMNS.slice(1, 3),
]

const MARK: FixtureChild = fx('Icon', { name: 'droplet', size: 'lg' })
const NOTE = '© 2026 Lumen Labs. All rights reserved.'
const TAGLINE = 'Analytics that tell a team what changed and why.'
const MODE: FixtureChild = fx('ModeSwitch', { label: 'Colour mode', size: 'sm' })

const FULL = { name: 'Lumen', tagline: TAGLINE, columns: COLUMNS, note: NOTE, legal: LEGAL }

/** A box narrower than the footer's widths, as a phone's or a tablet's column is. */
const boxed = (
  harness: 'harnessPhone' | 'harnessTablet',
  props: Readonly<Record<string, FixtureValue>>,
  slots: Readonly<Record<string, readonly FixtureChild[]>>,
): StateEntry['many'] => ({
  within: { element: 'div', class: [harness] },
  each: [{ props, slots }],
})

/** A link in a column or in the closing row: the routing seam's click, as Link's. */
const anchor = el(
  'a',
  {
    part: 'link',
    class: ['link'],
    attrs: { href: 'link.href', 'data-site-footer-part': lit('link') },
    on: { click: run('route($event, link.href)') },
  },
  [text('link.label')],
)

/**
 * SiteFooter (`design/components/site-footer.md`): the foot of a public site's pages, with the
 * brand, columns of links and a closing row. Each column is a navigation landmark named by its
 * heading, at the level the page's outline needs. The closing row holds a note, a few links and
 * the app's control at its end. A caller that listens for `navigate` routes the brand and every
 * link, and without one the application's navigation does, as for Link (`link.md` §Routing).
 */
export default describeMember({
  member: 'SiteFooter',
  dir: 'structure',
  recipe: 'structure/site-footer',
  types: {
    SiteFooterLink: '{ id: string; label: string; href: string }',
    SiteFooterColumn: '{ id: string; title: string; links: SiteFooterLink[] }',
    SiteFooterHeadingLevel: '2 | 3 | 4',
  },
  defaults: { home: lit('/'), headingLevel: '2' },
  derived: {
    // The columns and the closing row's links, each none when the caller gives none.
    shownColumns: 'columns ?? []',
    closing: 'legal ?? []',
    // Every link, the columns' and then the closing row's, in the order drawn.
    links: '[...shownColumns.flatMap((column) => column.links), ...closing]',
    top: 'name !== undefined || shownColumns.length > 0',
    bottom: 'note !== undefined || closing.length > 0 || slots.end',
    titleId: '(index: number): string => `${uid}-column-${index}`',
    navigatesHere: NAVIGATES_HERE,
    // A click that would navigate this tab is the app's router's.
    route: `(event: MouseEvent, href: string): void => { if (!navigatesHere(event)) return; ${routeTo('href')} }`,
  },
  // The spec's `agent` fence. A link is a choice by its id, the columns' and then the closing
  // row's, in the order drawn; following one presses it, so `navigate` or the browser takes it.
  agent: {
    on: 'root',
    state: { links: 'links.map((link) => ({ id: link.id, label: link.label }))' },
    actions: {
      choose: {
        argument: 'id',
        run: 'agentPress(root?.querySelectorAll<HTMLElement>(\'[data-site-footer-part="link"]\')[links.findIndex((link) => link.id === value)])',
      },
    },
  },
  template: el(
    'footer',
    { part: 'root', ref: 'root', class: ['root'], attrs: { ...identity('SiteFooter') } },
    [
      el('div', { part: 'inner', class: ['inner'] }, [
        cond('top', [
          el('div', { part: 'top', class: ['top'] }, [
            cond('name !== undefined', [
              el('div', { part: 'brand', class: ['brand'] }, [
                el(
                  'a',
                  {
                    part: 'home',
                    class: ['home'],
                    attrs: { href: 'home' },
                    on: { click: run('route($event, home)') },
                  },
                  [
                    // The name names the link, so the mark is hidden from assistive technology.
                    cond('slots.mark', [
                      el(
                        'span',
                        { part: 'mark', class: ['mark'], attrs: { 'aria-hidden': lit('true') } },
                        [slot('mark')],
                      ),
                    ]),
                    el('span', { part: 'name', class: ['name'] }, [text('name')]),
                  ],
                ),
                cond('tagline !== undefined', [
                  el('p', { part: 'tagline', class: ['tagline'] }, [text('tagline')]),
                ]),
              ]),
            ]),
            cond('shownColumns.length > 0', [
              el('div', { part: 'columns', class: ['columns'] }, [
                each(
                  'shownColumns',
                  'column',
                  'column.id',
                  [
                    el(
                      'nav',
                      {
                        part: 'column',
                        class: ['column'],
                        attrs: {
                          'aria-labelledby': 'titleId(index)',
                          'data-site-footer-part': lit('column'),
                        },
                      },
                      [
                        el(
                          { expr: "headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'" },
                          { part: 'title', class: ['title'], attrs: { id: 'titleId(index)' } },
                          [text('column.title')],
                        ),
                        el('ul', { part: 'list', class: ['list'] }, [
                          each('column.links', 'link', 'link.id', [
                            el('li', { part: 'entry', class: ['entry'] }, [anchor]),
                          ]),
                        ]),
                      ],
                    ),
                  ],
                  'index',
                ),
              ]),
            ]),
          ]),
        ]),
        cond('bottom', [
          el('div', { part: 'bottom', class: ['bottom'] }, [
            cond('note !== undefined', [
              el('p', { part: 'note', class: ['note'] }, [text('note')]),
            ]),
            cond('closing.length > 0', [
              el('ul', { part: 'legal', class: ['legal'] }, [
                each('closing', 'link', 'link.id', [
                  el('li', { part: 'entry', class: ['entry'] }, [anchor]),
                ]),
              ]),
            ]),
            cond('slots.end', [el('div', { part: 'end', class: ['end'] }, [slot('end')])]),
          ]),
        ]),
      ]),
    ],
  ),
  states: [
    {
      name: 'default — the brand and its line, four columns, the closing row',
      props: FULL,
      slots: { mark: [MARK] },
    },
    {
      name: 'a control at the end — a ModeSwitch in the closing row',
      props: FULL,
      slots: { mark: [MARK], end: [MODE] },
    },
    {
      name: 'heading level 3 — under a page whose outline is deeper',
      props: { columns: COLUMNS, headingLevel: 3, note: NOTE },
    },
    {
      name: 'columns only — no brand',
      props: { columns: COLUMNS, note: NOTE, legal: LEGAL },
    },
    {
      name: 'the closing row alone — a line and its links',
      props: { note: 'Lumen is free and open source, under the MIT licence.', legal: LEGAL },
    },
    {
      name: 'long labels — they wrap inside their column',
      props: { name: 'Lumen', columns: LONG, note: NOTE },
    },
    {
      name: 'a tablet’s width — the brand above two columns',
      many: boxed('harnessTablet', FULL, { mark: [MARK] }),
    },
    {
      name: 'a phone’s width — one column, the closing row wrapped',
      many: boxed('harnessPhone', FULL, { mark: [MARK], end: [MODE] }),
    },
  ],
})
