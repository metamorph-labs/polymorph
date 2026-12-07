import {
  cond,
  describeMember,
  each,
  el,
  flag,
  fx,
  identity,
  lit,
  member,
  run,
  slot,
  text,
  when,
  type FixtureChild,
  type FixtureValue,
  type StateEntry,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

const LINKS = [
  {
    id: 'product',
    label: 'Product',
    items: [
      {
        id: 'analytics',
        label: 'Analytics',
        href: '#analytics',
        description: 'See where every visit comes from.',
      },
      {
        id: 'automation',
        label: 'Automation',
        href: '#automation',
        description: 'Run the same steps on a schedule.',
      },
      { id: 'security', label: 'Security', href: '#security' },
    ],
  },
  { id: 'docs', label: 'Docs', href: '#docs' },
  { id: 'pricing', label: 'Pricing', href: '#pricing' },
  { id: 'blog', label: 'Blog', href: '#blog' },
]

const MANY = [
  ...LINKS,
  { id: 'customers', label: 'Customers', href: '#customers' },
  { id: 'changelog', label: 'Changelog', href: '#changelog' },
  { id: 'community', label: 'Community', href: '#community' },
  { id: 'careers', label: 'Careers', href: '#careers' },
  { id: 'status', label: 'Status', href: '#status' },
  { id: 'contact', label: 'Contact sales', href: '#contact' },
]

/*
 * The drawer's entry links to queries, not fragments. While the drawer slides in, its links are
 * off screen, and axe reads an off-screen link to a fragment as a skip link whose target is
 * missing.
 */
const query = (href: string) => `?page=${href.slice(1)}`
const QUERIES = LINKS.map((link) =>
  link.items === undefined
    ? { id: link.id, label: link.label, href: query(link.href ?? '#') }
    : {
        id: link.id,
        label: link.label,
        items: link.items.map((item) => ({ ...item, href: query(item.href) })),
      },
)

const MARK: FixtureChild = fx('Icon', { name: 'droplet', size: 'lg' })

const ACTIONS: FixtureChild[] = [
  fx('Link', { variant: 'standalone', href: '#sign-in' }, { default: ['Sign in'] }),
  fx('Button', { label: 'Get started' }),
]

/** A phone's column: a box narrower than the header's breakpoint, so the links go behind the menu. */
const phone = (
  props: Readonly<Record<string, FixtureValue>>,
  slots: Readonly<Record<string, readonly FixtureChild[]>> = {},
): StateEntry['many'] => ({
  within: { element: 'div', class: ['harnessPhone'] },
  each: [{ props, slots }],
})

/*
 * The controls the two pressing entries press. Each entry's brand links to an address of its
 * own, so a gallery that draws every entry on one page presses that entry's control.
 */
const OPEN_GROUP =
  '[data-member="site-header"]:has(a[href="#lumen"]) [data-site-header-part="trigger"]'
const OPEN_DRAWER =
  '[data-member="site-header"]:has(a[href="#menu"]) button[aria-expanded]:not([data-site-header-part])'

/**
 * SiteHeader (`design/components/site-header.md`): the bar at the top of a public site's
 * pages, with the brand, the links and the actions. The brand links home, and the links are the
 * site's first level. A link with `items` is a disclosure: its button shows and hides a panel of
 * links after it, and Escape, a press outside and focus leaving the group close it. Below a
 * `48rem` header the stylesheet puts the links behind one menu button, which opens them in a
 * Drawer from the start edge. A caller that listens for `navigate` routes the brand and every
 * link, and without one the application's navigation does, as for Link (`link.md` §Routing).
 */
export default describeMember({
  member: 'SiteHeader',
  dir: 'structure',
  recipe: 'structure/site-header',
  types: {
    SiteHeaderLinkItem: '{ id: string; label: string; href: string; description?: string }',
    SiteHeaderLink: '{ id: string; label: string; href?: string; items?: SiteHeaderLinkItem[] }',
    SiteHeaderMessages:
      '{ primaryNavigation: string; openNavigation: string; closeNavigation: string }',
  },
  defaults: { home: lit('/'), sticky: 'false' },
  state: {
    // The id of the group whose panel is shown, or `null`. One at a time.
    shown: 'null as string | null',
    // Whether the drawer is open, below the breakpoint.
    menu: 'false',
  },
  derived: {
    say: "messages ?? { primaryNavigation: 'Primary', openNavigation: 'Open navigation', closeNavigation: 'Close navigation' }",
    groups: 'links.filter((link) => link.items !== undefined)',
    // Every page the header links to, in document order: first-level pages and each group's items.
    pages:
      'links.flatMap((link): { id: string; label: string }[] => link.items === undefined ? [link] : link.items)',
    // A group whose item is current is marked as well.
    holdsCurrent:
      '(link: SiteHeaderLink): boolean => (link.items ?? []).some((item) => item.id === current)',
    panelId: '(index: number): string => `${uid}-panel-${index}`',
    groupId: '(index: number): string => `${uid}-group-${index}`',
    navigatesHere: NAVIGATES_HERE,
    // A click that would navigate this tab is the app's router's.
    route: `(event: MouseEvent, href: string | undefined): void => { if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
    // Following a link in a panel closes the panel, and one in the drawer closes the drawer.
    follow: '(event: MouseEvent, href: string): void => { shown = null; route(event, href) }',
    leaveMenu:
      '(event: MouseEvent, href: string | undefined): void => { menu = false; route(event, href) }',
    // Focus leaving a group for another element closes it, as the disclosure pattern says.
    leave:
      '(event: FocusEvent, id: string): void => { const next = event.relatedTarget; if (shown === id && next instanceof Node && !(event.currentTarget as HTMLElement).contains(next)) shown = null }',
    openButton:
      '(): HTMLElement | null => nav?.querySelector<HTMLElement>(\'[aria-expanded="true"]\') ?? null',
    // A press outside the open group closes it: a press on the page's empty space moves focus
    // nowhere, so the group's focus does not say it. A press on another group's button is outside.
    pressOutside:
      '(event: PointerEvent): void => { if (shown === null) return; const group = openButton()?.parentElement ?? null; if (group !== null && event.target instanceof Node && group.contains(event.target)) return; shown = null }',
    // Escape closes it wherever focus is, unless a layer over the page took the key, and gives
    // focus back to the button when it was in the group.
    escape:
      "(event: KeyboardEvent): void => { if (shown === null || event.key !== 'Escape' || event.defaultPrevented) return; const button = openButton(); shown = null; if (button !== null && (button.parentElement?.contains(document.activeElement) ?? false)) button.focus() }",
  },
  effects: [
    { listen: 'pointerdown', run: 'pressOutside($event)' },
    { listen: 'keydown', run: 'escape($event)' },
    // A header that grows past the breakpoint has no menu button, so its drawer closes. The
    // button's box says which side of the breakpoint the header is on.
    {
      resize: ['toggle'],
      run: "menu && toggle && window.getComputedStyle(toggle).display === 'none' && (menu = false)",
    },
  ],
  // The spec's `agent` fence. The navigation's name names the member. A page is a choice by its
  // id, and following one presses its link in the bar, so `navigate` or the browser takes it, as
  // for a person. Opening a group presses its button; below the breakpoint the groups are in the
  // drawer, open, and their buttons are not drawn, so opening refuses there. The menu button is
  // the header's own part.
  agent: {
    on: 'nav',
    state: {
      current: 'pages.some((page) => page.id === current) ? (current ?? null) : null',
      links: 'pages.map((page) => ({ id: page.id, label: page.label }))',
      groups: 'groups.map((group) => ({ id: group.id, label: group.label }))',
      open: 'shown',
    },
    actions: {
      choose: {
        argument: 'id',
        among: 'links',
        run: 'agentPress(nav?.querySelectorAll<HTMLElement>(\'[data-site-header-part="link"], [data-site-header-part="item"]\')[pages.findIndex((page) => page.id === value)])',
      },
      open: {
        argument: 'id',
        among: 'groups',
        run: `(() => {
          if (toggle && window.getComputedStyle(toggle).display !== 'none')
            throw new Error('Here the links are behind the menu button, in a drawer that shows every group open.')
          if (shown === value) return
          agentPress(nav?.querySelectorAll<HTMLElement>('[data-site-header-part="trigger"]')[groups.findIndex((group) => group.id === value)])
        })()`,
      },
    },
    withholds: 'toggle',
  },
  template: el(
    'header',
    {
      part: 'root',
      class: ['root'],
      attrs: { 'data-sticky': flag('sticky'), ...identity('SiteHeader') },
    },
    [
      el('div', { part: 'bar', class: ['bar'] }, [
        // Drawn below the breakpoint only, by the stylesheet. A header with no links has nothing
        // to put behind it.
        cond('links.length > 0', [
          el('span', { part: 'menu', ref: 'toggle', class: ['menu'] }, [
            member(
              'Button',
              {
                variant: lit('ghost'),
                tone: lit('neutral'),
                iconOnly: 'true',
                icon: lit('menu'),
                label: 'say.openNavigation',
                expanded: 'menu',
              },
              { on: { click: run('menu = true') } },
            ),
          ]),
        ]),
        el(
          'a',
          {
            part: 'brand',
            class: ['brand'],
            attrs: { href: 'home' },
            on: { click: run('route($event, home)') },
          },
          [
            // The name names the link, so the mark is hidden from assistive technology.
            cond('slots.mark', [
              el('span', { part: 'mark', class: ['mark'], attrs: { 'aria-hidden': lit('true') } }, [
                slot('mark'),
              ]),
            ]),
            el('span', { part: 'name', class: ['name'] }, [text('name')]),
          ],
        ),
        cond('links.length > 0', [
          el(
            'nav',
            {
              part: 'navigation',
              ref: 'nav',
              class: ['navigation'],
              attrs: {
                'aria-label': 'say.primaryNavigation',
                'data-site-header-part': lit('navigation'),
              },
            },
            [
              el('ul', { part: 'list', class: ['list'] }, [
                each(
                  'links',
                  'link',
                  'link.id',
                  [
                    cond(
                      'link.items !== undefined',
                      [
                        el(
                          'li',
                          {
                            part: 'group',
                            class: ['item'],
                            on: { focusout: run('leave($event, link.id)') },
                          },
                          [
                            el(
                              'button',
                              {
                                part: 'trigger',
                                class: ['trigger'],
                                attrs: {
                                  type: lit('button'),
                                  'aria-expanded': "shown === link.id ? 'true' : 'false'",
                                  'aria-controls': 'panelId(index)',
                                  'aria-current': when('holdsCurrent(link)', lit('true')),
                                  'data-site-header-part': lit('trigger'),
                                },
                                on: { click: run('shown = shown === link.id ? null : link.id') },
                              },
                              [
                                el('span', { part: 'label', class: ['label'] }, [
                                  text('link.label'),
                                ]),
                                // Decorative: `aria-expanded` says the state.
                                el('span', { part: 'chevron', class: ['chevron'] }, [
                                  member('Icon', { name: lit('expand'), size: lit('sm') }),
                                ]),
                              ],
                            ),
                            el(
                              'ul',
                              {
                                part: 'panel',
                                class: ['panel'],
                                attrs: {
                                  id: 'panelId(index)',
                                  hidden: 'shown !== link.id',
                                  'data-site-header-part': lit('panel'),
                                },
                              },
                              [
                                each('link.items ?? []', 'item', 'item.id', [
                                  el('li', {}, [
                                    el(
                                      'a',
                                      {
                                        part: 'item',
                                        class: ['entry'],
                                        attrs: {
                                          href: 'item.href',
                                          'aria-current': when('item.id === current', lit('page')),
                                          'data-site-header-part': lit('item'),
                                        },
                                        on: { click: run('follow($event, item.href)') },
                                      },
                                      [
                                        el('span', { part: 'itemLabel', class: ['entryLabel'] }, [
                                          text('item.label'),
                                        ]),
                                        cond('item.description !== undefined', [
                                          el(
                                            'span',
                                            { part: 'description', class: ['description'] },
                                            [text('item.description')],
                                          ),
                                        ]),
                                      ],
                                    ),
                                  ]),
                                ]),
                              ],
                            ),
                          ],
                        ),
                      ],
                      [
                        el('li', { part: 'item', class: ['item'] }, [
                          el(
                            'a',
                            {
                              part: 'link',
                              class: ['link'],
                              attrs: {
                                href: 'link.href',
                                'aria-current': when('link.id === current', lit('page')),
                                'data-site-header-part': lit('link'),
                              },
                              on: { click: run('route($event, link.href)') },
                            },
                            [el('span', { part: 'label', class: ['label'] }, [text('link.label')])],
                          ),
                        ]),
                      ],
                    ),
                  ],
                  'index',
                ),
              ]),
            ],
          ),
        ]),
        cond('slots.actions', [
          el('div', { part: 'actions', class: ['actions'] }, [slot('actions')]),
        ]),
      ]),
      // Below the breakpoint the links are a drawer from the start edge, as AppShell's navigation
      // is on a phone: every group's items under its name. Following a link closes it.
      cond('links.length > 0', [
        member(
          'Drawer',
          {
            side: lit('start'),
            size: lit('sm'),
            title: 'name',
            closeLabel: 'say.closeNavigation',
            open: 'menu',
          },
          {
            on: { openChange: run('menu = $event') },
            slots: {
              default: [
                el(
                  'nav',
                  {
                    part: 'drawerNavigation',
                    class: ['drawerNavigation'],
                    attrs: { 'aria-label': 'say.primaryNavigation' },
                  },
                  [
                    el('ul', { part: 'drawerList', class: ['drawerList'] }, [
                      each(
                        'links',
                        'link',
                        'link.id',
                        [
                          cond(
                            'link.items !== undefined',
                            [
                              el('li', { part: 'drawerGroup', class: ['drawerGroup'] }, [
                                el(
                                  'span',
                                  {
                                    part: 'groupLabel',
                                    class: ['groupLabel'],
                                    attrs: { id: 'groupId(index)' },
                                  },
                                  [text('link.label')],
                                ),
                                el(
                                  'ul',
                                  {
                                    part: 'drawerItems',
                                    class: ['drawerList'],
                                    attrs: { 'aria-labelledby': 'groupId(index)' },
                                  },
                                  [
                                    each('link.items ?? []', 'item', 'item.id', [
                                      el('li', {}, [
                                        el(
                                          'a',
                                          {
                                            part: 'drawerLink',
                                            class: ['link', 'drawerLink'],
                                            attrs: {
                                              href: 'item.href',
                                              'aria-current': when(
                                                'item.id === current',
                                                lit('page'),
                                              ),
                                            },
                                            on: { click: run('leaveMenu($event, item.href)') },
                                          },
                                          [
                                            el('span', { part: 'label', class: ['label'] }, [
                                              text('item.label'),
                                            ]),
                                          ],
                                        ),
                                      ]),
                                    ]),
                                  ],
                                ),
                              ]),
                            ],
                            [
                              el('li', {}, [
                                el(
                                  'a',
                                  {
                                    part: 'drawerLink',
                                    class: ['link', 'drawerLink'],
                                    attrs: {
                                      href: 'link.href',
                                      'aria-current': when('link.id === current', lit('page')),
                                    },
                                    on: { click: run('leaveMenu($event, link.href)') },
                                  },
                                  [
                                    el('span', { part: 'label', class: ['label'] }, [
                                      text('link.label'),
                                    ]),
                                  ],
                                ),
                              ]),
                            ],
                          ),
                        ],
                        'index',
                      ),
                    ]),
                  ],
                ),
              ],
            },
          },
        ),
      ]),
    ],
  ),
  states: [
    {
      name: 'default — the brand, the links with one current, and the actions',
      props: { name: 'Lumen', links: LINKS, current: 'docs' },
      slots: { mark: [MARK], actions: ACTIONS },
    },
    {
      name: 'a group open — its panel of links under its button',
      props: { name: 'Lumen', home: '#lumen', links: LINKS, current: 'docs' },
      slots: { mark: [MARK], actions: ACTIONS },
      presses: OPEN_GROUP,
    },
    {
      name: 'a page in a group is current — the group is marked too',
      props: { name: 'Lumen', links: LINKS, current: 'analytics' },
      slots: { mark: [MARK], actions: ACTIONS },
    },
    {
      name: 'no current page — the reader is outside every link',
      props: { name: 'Lumen', links: LINKS },
      slots: { mark: [MARK], actions: ACTIONS },
    },
    {
      name: 'many links — the row wraps onto a further line where the bar runs out of room',
      props: { name: 'Lumen', links: MANY, current: 'pricing' },
    },
    {
      name: 'no links — the brand and the actions, and no menu button',
      props: { name: 'Lumen', links: [] },
      slots: { mark: [MARK], actions: ACTIONS },
    },
    {
      name: 'the name alone — no mark, no links, no actions',
      props: { name: 'Lumen', links: [] },
    },
    {
      name: 'sticky — held at the top of the window while the page scrolls',
      props: { name: 'Lumen', links: LINKS, sticky: true },
      slots: { mark: [MARK] },
      expect: { 'data-sticky': '' },
    },
    {
      name: 'a phone’s width — the links behind the menu button, the mark alone',
      many: phone(
        { name: 'Lumen', links: LINKS, current: 'docs' },
        { mark: [MARK], actions: ACTIONS },
      ),
    },
    {
      name: 'a phone’s width, no mark — the name ends in an ellipsis before the actions',
      many: phone(
        { name: 'Lumen Analytics for Teams', links: LINKS, current: 'docs' },
        { actions: ACTIONS },
      ),
    },
    {
      name: 'the drawer open — every link, each group under its name',
      many: phone(
        { name: 'Lumen', home: '#menu', links: QUERIES, current: 'analytics' },
        { mark: [MARK] },
      ),
      presses: OPEN_DRAWER,
    },
  ],
})
