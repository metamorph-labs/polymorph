import {
  cond,
  describeMember,
  el,
  flag,
  fx,
  identity,
  js,
  lit,
  member,
  node,
  render,
  run,
  slot,
  text,
  when,
  type FixtureChild,
  type Node,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

/* -------------------------------------------------------------------------- */
/* The fixture's rail                                                         */
/* -------------------------------------------------------------------------- */

const count = (value: string): FixtureChild => fx('Badge', {}, { default: [value] })

/** The rail's items, which a navigation on top takes without a Stack around them. */
const NAV_ITEMS: FixtureChild[] = [
  fx('AppShellNavItem', { icon: 'inbox', label: 'Inbox', current: true }, { end: [count('12')] }),
  fx('AppShellNavItem', { icon: 'archive', label: 'Archive', current: false }),
  fx('AppShellNavItem', { icon: 'settings', label: 'Settings', current: false }),
]

/** The rail, built from the shell's own item, which reads the shell's collapse. */
const NAV: FixtureChild = fx('Stack', { gap: 1 }, { default: NAV_ITEMS })

/** The grouped rail: groups are labelled sections, and the rail collapses as a whole. */
const GROUPED_NAV: FixtureChild[] = [
  fx(
    'AppShellNavGroup',
    { label: 'Platform' },
    {
      default: [
        fx(
          'AppShellNavItem',
          { icon: 'inbox', label: 'Inbox', current: true },
          { end: [count('12')] },
        ),
        fx('AppShellNavItem', { icon: 'add', label: 'New ticket' }),
        fx('AppShellNavItem', { icon: 'archive', label: 'Archive' }),
      ],
    },
  ),
  fx(
    'AppShellNavGroup',
    { label: 'Workspace' },
    {
      default: [
        fx('AppShellNavItem', { icon: 'team', label: 'Members' }),
        fx('AppShellNavItem', { icon: 'settings', label: 'Settings' }),
      ],
    },
  ),
]

/** Two groups of two and three: five destinations, as many as the bar on a phone holds. */
const BAR_GROUPS: FixtureChild[] = [
  fx(
    'AppShellNavGroup',
    { label: 'Platform' },
    {
      default: [
        fx(
          'AppShellNavItem',
          { icon: 'inbox', label: 'Inbox', current: true },
          { end: [count('12')] },
        ),
        fx('AppShellNavItem', { icon: 'archive', label: 'Archive' }),
      ],
    },
  ),
  fx(
    'AppShellNavGroup',
    { label: 'Workspace' },
    {
      default: [
        fx('AppShellNavItem', { icon: 'team', label: 'Members' }),
        fx('AppShellNavItem', { icon: 'document', label: 'Reports' }),
        fx('AppShellNavItem', { icon: 'settings', label: 'Settings' }),
      ],
    },
  ),
]

/** A rail of six destinations, one more than the bar on a phone holds. */
const SIX: FixtureChild[] = [
  fx('AppShellNavItem', { icon: 'inbox', label: 'Inbox', current: true }),
  fx('AppShellNavItem', { icon: 'archive', label: 'Archive' }),
  fx('AppShellNavItem', { icon: 'team', label: 'Members' }),
  fx('AppShellNavItem', { icon: 'document', label: 'Reports' }),
  fx('AppShellNavItem', { icon: 'calendar', label: 'Schedule' }),
  fx('AppShellNavItem', { icon: 'settings', label: 'Settings' }),
]

const ACCOUNT = fx('Button', {
  variant: 'ghost',
  tone: 'neutral',
  size: 'sm',
  iconOnly: true,
  icon: 'overflow',
  label: 'Account',
})

/** The rail's foot, with the account control a sidebar usually puts there. */
const USER = fx(
  'AppShellUserCard',
  { name: 'Rowan Ellis', detail: 'rowan@relay.example' },
  {
    end: [
      fx(
        'Menu',
        {
          align: 'end',
          items: [
            { label: 'Account settings', icon: 'settings', onSelect: js('() => {}') },
            { kind: 'separator' },
            { label: 'Sign out', icon: 'back', tone: 'danger', onSelect: js('() => {}') },
          ],
        },
        { trigger: [ACCOUNT] },
      ),
    ],
  },
)

/** The account at the end of the topbar, for a frame whose navigation is on top and has no foot. */
const ACCOUNT_MENU = fx(
  'Menu',
  {
    align: 'end',
    items: [
      { label: 'Account settings', icon: 'settings', onSelect: js('() => {}') },
      { kind: 'separator' },
      { label: 'Sign out', icon: 'back', tone: 'danger', onSelect: js('() => {}') },
    ],
  },
  { trigger: [fx('AvatarButton', { name: 'Rowan Ellis', label: 'Account', size: 'sm' })] },
)

const BRAND = fx('Badge', { variant: 'solid', tone: 'accent' }, { default: ['Relay'] })

/** The brand a collapsed rail has room for: the shell clips a slot's content, it does not adapt it. */
const MARK = fx('Badge', { variant: 'solid', tone: 'accent' }, { default: ['R'] })

const SEARCH = node(
  fx('Input', { size: 'sm', icon: 'search', placeholder: 'Search…', 'aria-label': 'Search' }),
)
const NEW_TICKET = node(fx('Button', { size: 'sm', icon: 'add', label: 'New ticket' }))

/** Two icon-only Buttons with capped counts, side by side in the topbar's trailing slot. */
const COUNTS = node(
  fx(
    'Inline',
    { gap: 3, align: 'center' },
    {
      default: [
        fx('Button', {
          variant: 'ghost',
          tone: 'neutral',
          iconOnly: true,
          icon: 'notification',
          label: 'Notifications',
          count: { value: 128, label: 'Notifications, 128 unread' },
        }),
        fx('Button', {
          variant: 'ghost',
          tone: 'neutral',
          iconOnly: true,
          icon: 'inbox',
          label: 'Inbox',
          count: { value: 100, label: 'Inbox, 100 unread' },
        }),
      ],
    },
  ),
)

/**
 * A labelled action beside icon-only controls, as a product's topbar holds them. On a phone the
 * Button and the SplitButton that draw an icon beside their labels draw their icons alone; the
 * Button with no icon keeps its label.
 */
const ACTIONS = node(
  fx(
    'Inline',
    { gap: 2, align: 'center' },
    {
      default: [
        fx('Button', {
          variant: 'ghost',
          tone: 'neutral',
          size: 'sm',
          iconOnly: true,
          icon: 'search',
          label: 'Search',
        }),
        fx('Button', { variant: 'outline', tone: 'neutral', size: 'sm', label: 'Export' }),
        fx('Button', {
          variant: 'ghost',
          tone: 'neutral',
          size: 'sm',
          icon: 'upload',
          label: 'Import',
        }),
        fx('SplitButton', {
          size: 'sm',
          icon: 'add',
          label: 'New ticket',
          menuLabel: 'More ways to add a ticket',
          entries: [
            { label: 'Bug report', onSelect: js('() => {}') },
            { label: 'Feature request', onSelect: js('() => {}') },
          ],
        }),
      ],
    },
  ),
)

/** The content region: a page archetype goes here. */
const content = (words: string): FixtureChild =>
  fx('Stack', { gap: 4, p: 6 }, { default: [{ element: 'p', children: [words] }] })

/* -------------------------------------------------------------------------- */
/* The parts                                                                  */
/* -------------------------------------------------------------------------- */

/** A nav item's row content: its glyph, its label, and what sits at its end. */
const navBody: Node[] = [
  cond(
    'icon !== undefined',
    [el('span', { part: 'glyph', class: ['navGlyph'] }, [member('Icon', { name: 'icon' })])],
    // A row with no icon draws its initials, which only a folded rail shows, so the row is not an
    // empty tile there. The label names the row, so they are hidden from assistive technology.
    [
      el(
        'span',
        {
          part: 'initials',
          class: ['navGlyph', 'navInitials'],
          attrs: { 'aria-hidden': lit('true') },
        },
        [text('initials')],
      ),
    ],
  ),
  el('span', { part: 'label', class: ['navLabel'] }, [text('label')]),
  cond('slots.end', [el('span', { part: 'end', class: ['navEnd'] }, [slot('end')])]),
]

/** The item's attributes, the same on both roots. */
const ROW_ATTRS = {
  'aria-current': when('current', lit('page')),
  'data-current': flag('current'),
}

/**
 * The row: a link when it has an `href`, so middle-click and copy link work,
 * else a button. `select` fires in both, for a rail that routes in script; on
 * the link, a caller that listens for `navigate` gets the clicks that would
 * navigate this tab, with the browser's navigation stopped (`link.md`
 * §Routing).
 */
const row: Node = cond(
  'href === undefined',
  [
    el(
      'button',
      {
        part: 'row',
        class: ['navItem'],
        attrs: { type: lit('button'), ...ROW_ATTRS },
        on: { click: { emit: 'select' } },
      },
      navBody,
    ),
  ],
  [
    el(
      'a',
      {
        part: 'row',
        class: ['navItem'],
        attrs: { href: 'href', ...ROW_ATTRS },
        on: { click: run("(emit('select'), route($event))") },
      },
      navBody,
    ),
  ],
)

/* -------------------------------------------------------------------------- */
/* The member                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * AppShell (`design/archetypes/app-shell.md`): the application frame, a
 * topbar, a collapsible rail and the content region, with the rail's own
 * item, group and user card as compound parts.
 *
 * The rail's width collapses through `collapsed`, controlled or not, and the
 * parts read the collapse from the shell (`provide`): a collapsed item shows
 * its label as a Tooltip, because its text is clipped and only its glyph is
 * drawn. A `resizable` rail has a handle on its end edge, a separator that a
 * drag and the arrow keys move and that a press or Enter folds and opens; the
 * shell holds the width for its life. Below the drawer breakpoint the rail is
 * a drawer, which the topbar's button opens; it is the shell's own state,
 * because whether the rail overlays the page depends on the viewport. Opening
 * it moves focus into the rail, and closing it returns focus to the button.
 * While it is open the rest of the frame is `inert`, Escape closes it, and a
 * window that grows past the breakpoint closes it. The content region is the
 * foundation's `PageTransition`, so a new `transitionKey` replays the page's
 * arrival without remounting the page, and `pending` holds it still. A new
 * `transitionKey` also closes the drawer, because the reader chose the new
 * page from it and the shell stays mounted under the app's router, and it
 * moves focus to the new page and says its title (`arriveAtPage`).
 */
export default describeMember({
  member: 'AppShell',
  dir: 'archetypes',
  recipe: 'archetypes/app-shell',
  recipes: { transitions: 'conventions/page-transitions' },
  uses: ['AppShellNavItemProps', 'AppShellNavGroupProps', 'AppShellUserCardProps'],
  types: {
    NavItemProps: 'AppShellNavItemProps',
    NavGroupProps: 'AppShellNavGroupProps',
    UserCardProps: 'AppShellUserCardProps',
    AppShellTopbar: '{ leading?: VNode; trailing?: VNode }',
  },
  defaults: {
    contentLayout: lit('full'),
    navigation: lit('rail'),
    compactNavigation: lit('drawer'),
    pending: 'false',
    resizable: 'false',
  },
  state: {
    uncontrolled: 'defaultCollapsed ?? false',
    // The small viewport's drawer, which no prop reaches: the viewport decides it.
    drawer: 'false',
    // Whether the rail's destinations fit the bar on a phone, counted from the rail in the
    // document. Until it has counted it takes them to fit, which a frame that asks for a bar does.
    fits: 'true',
    // Whether the rail has folded or opened since the shell was drawn. The recipe plays the fold's
    // motion only then, so a rail drawn folded or open does not move on its first draw.
    moved: 'false',
    // A resizable rail: the width the reader gave it, for the shell's life, until then none; a
    // drag in progress, from the pointer's first move past the press's slop; and a key held on
    // the handle. While a drag or a key changes the width the column does not ease.
    width: 'null as number | null',
    dragging: 'false',
    stepping: 'false',
  },
  derived: {
    held: 'collapsed ?? uncontrolled',
    // The bar on a phone: a foot has no place in it, and it holds one to five destinations, so any
    // other rail stays the drawer.
    wantsBar: "compactNavigation === 'bar' && !slots.sidebarFooter",
    bar: 'wantsBar && fits',
    // A navigation on top has no rail to narrow, so the collapse is kept and not drawn.
    isCollapsed: "navigation === 'rail' && held",
    say: "messages ?? { primaryNavigation: 'Primary', expandSidebar: 'Expand sidebar', collapseSidebar: 'Collapse sidebar', closeNavigation: 'Close navigation', openNavigation: 'Open navigation' }",
    toggle:
      "(): void => { const next = !held; uncontrolled = next; emit('collapsedChange', next) }",
    // The rail's handle: drawn with the rail layout, and not along the top. The engine reads the
    // rail and its bounds from the document, which the recipe draws two boxes as wide as, and
    // turns a key or a pointer into the next width. A width that widens a folded rail opens it,
    // through the toggle, so a controlled shell hears `collapsedChange`; a drag opens it once,
    // with its first width.
    handled: "resizable && navigation === 'rail'",
    railBounds: '{ least: styles.railLeast, most: styles.railMost }',
    dragTo:
      '(next: number): void => { const first = !dragging; dragging = true; width = next; if (first && held) toggle() }',
    beginDrag: '(event: PointerEvent): void => beginRailDrag(frame, event, handle, railBounds)',
    moveDrag:
      '(event: PointerEvent): void => { const next = railDragWidth(frame, event, handle); if (next !== null) dragTo(next) }',
    endDrag:
      '(event: PointerEvent): void => { const next = endRailDrag(frame, event, handle); if (next !== null) dragTo(next); dragging = false }',
    cancelDrag:
      '(event: PointerEvent): void => { endRailDrag(frame, event, handle); dragging = false }',
    // A press that was no drag folds or opens the rail; the click a drag's release makes does not.
    pressHandle: '(): void => { if (railPress(handle)) toggle() }',
    // SplitPane's keys step the width, and Enter folds or opens the rail, as a press does.
    stepRail:
      "(event: KeyboardEvent): void => { if (event.key === 'Enter') { event.preventDefault(); toggle(); return } const next = railWidthForKey(frame, event, railBounds); if (next === null) return; event.preventDefault(); stepping = true; width = next; if (held) toggle() }",
  },
  provide: { collapsed: 'isCollapsed' },
  effects: [
    { watch: 'isCollapsed', mount: false, run: 'moved = true' },
    // A page archetype inside the `page` reading surface is inset twice (React's AppShell).
    {
      watch: 'contentLayout',
      run: "watchArchetypeInPage(contentLayout === 'page' ? pageSurface : null)",
      release: 'ran()',
    },
    // A screen with no inset in the `full` content region (React's AppShell).
    {
      watch: 'contentLayout',
      run: "watchContentInset(contentLayout === 'full' ? frame : null)",
      release: 'ran()',
    },
    // Focus follows the drawer: into the rail when it opens, back to its button when it closes
    // with focus in the rail or nowhere. A page change moves it to the new page instead.
    {
      watch: 'drawer',
      mount: false,
      run: "drawer ? rail?.focus() : drawerToggle && anchorFocusReturns(drawerToggle, rail ?? null) && drawerToggle.querySelector<HTMLElement>('button')?.focus()",
    },
    // Escape closes the open drawer, unless a layer over it took the key.
    {
      listen: 'keydown',
      run: "drawer && $event.key === 'Escape' && !$event.defaultPrevented && (drawer = false)",
    },
    // A window that grows past the breakpoint has no drawer, and its button is not drawn there.
    // The observer is made once, so a close it makes does not make another inside its callback.
    {
      resize: ['drawerToggle'],
      run: "drawer && drawerToggle && window.getComputedStyle(drawerToggle).display === 'none' && (drawer = false)",
    },
    // A new page closes the drawer, as on iOS and Android, and starts at its top: the content
    // region is the frame's scroll container, which a router's scroll restoration does not reach.
    {
      watch: 'transitionKey',
      mount: false,
      run: "(drawer = false, frame?.querySelector<HTMLElement>(':scope > main')?.scrollTo({ top: 0 }))",
    },
    // A window that narrows past the breakpoint draws the rail closed, as the drawer it now is: the
    // rail was in the grid and has no drawer to close, so the slide the narrowing starts is
    // finished at once. The drawer's button is drawn exactly where the drawer exists. The effect
    // runs on mount too, and a document without the Web Animations API has no `getAnimations`.
    {
      resize: ['drawerToggle'],
      run: "!drawer && rail && drawerToggle && window.getComputedStyle(drawerToggle).display !== 'none' && rail.getAnimations?.().forEach((animation) => animation.finish())",
    },
    // A resizable rail's handle carries its value and bounds as the rail is drawn, again whenever
    // the rail or the frame changes size: a drag, a fold and the window move them.
    {
      watch: 'handled',
      resize: ['frame', 'rail'],
      run: 'handled && markRailHandle(frame, handle, railBounds)',
    },
    // The bar counts the rail's destinations, again whenever the rail's content changes.
    {
      watch: 'wantsBar',
      mutation: ['rail'],
      run: 'wantsBar && rail && (fits = railFitsBar(rail, { item: styles.navItem, label: styles.navLabel }))',
    },
    // A new page takes focus and says its title, once it is drawn. The engine follows the pages
    // from these calls: the one on mount, once every renderer has its props, names the page the
    // browser loaded, which is no arrival, and a page that loads arrives once it is drawn.
    {
      watch: '[transitionKey, pending]',
      run: "arriveAtPage(frame?.querySelector<HTMLElement>(':scope > main'), announcer, transitionKey, pending)",
      release: 'ran()',
    },
  ],
  // The spec's `agent` fence. An agent reads the collapse and the drawer, collapses and expands
  // the rail through the shell's own toggle, and opens and closes the drawer as a press on its
  // menu button does. The collapse control is not drawn below the breakpoint or with the
  // navigation on top, and the menu button is not drawn above the breakpoint, which the recipe
  // decides, so an action refuses while its control is hidden. The two controls are the shell's
  // own and are withheld; the slots' members are the app's. The app composes the rail's items as
  // children, so the destinations are read from the rail in the document, and `go` presses the
  // item, as a person's press does.
  agent: {
    on: 'rail',
    state: {
      collapsed: 'isCollapsed',
      open: 'drawer',
      destinations: 'railDestinations(rail, { item: styles.navItem, label: styles.navLabel })',
      current: 'currentRailDestination(rail, { item: styles.navItem, label: styles.navLabel })',
    },
    actions: {
      collapse: `(() => {
        if (!railToggle || window.getComputedStyle(railToggle).display === 'none')
          throw new Error('The rail has no width to change here: below the breakpoint it is a drawer, and with the navigation on top there is no rail.')
        if (!held) toggle()
      })()`,
      expand: `(() => {
        if (!railToggle || window.getComputedStyle(railToggle).display === 'none')
          throw new Error('The rail has no width to change here: below the breakpoint it is a drawer, and with the navigation on top there is no rail.')
        if (held) toggle()
      })()`,
      open: `(() => {
        if (!drawerToggle || window.getComputedStyle(drawerToggle).display === 'none')
          throw new Error('There is no drawer here: above the breakpoint the navigation is drawn beside the page or along its top, and on a phone with the bar it is the bar.')
        drawer = true
      })()`,
      close: `(() => {
        if (!drawerToggle || window.getComputedStyle(drawerToggle).display === 'none')
          throw new Error('There is no drawer here: above the breakpoint the navigation is drawn beside the page or along its top, and on a phone with the bar it is the bar.')
        drawer = false
      })()`,
      go: {
        argument: 'id',
        run: 'goToRailDestination(rail, { item: styles.navItem, label: styles.navLabel }, value)',
      },
    },
    withholds: '[railToggle, drawerToggle]',
  },
  template: el(
    'div',
    {
      part: 'root',
      class: ['shell'],
      ref: 'frame',
      attrs: {
        'data-collapsed': flag('isCollapsed'),
        'data-moved': flag('moved'),
        'data-navigation': when("navigation === 'top'", lit('top')),
        'data-bar': flag('bar'),
        'data-drawer': flag('drawer'),
        'data-resizing': flag('handled && (dragging || stepping)'),
        ...identity('AppShell'),
      },
      // The width the reader gave a resizable rail, as data: only the recipe reads it, and draws
      // it within the rail's bounds.
      geometry: {
        '--pm-app-shell-rail': 'handled && width !== null ? `${width}px` : undefined',
      },
    },
    [
      // First in the document, and drawn only while it has keyboard focus. Everything but the
      // rail and the scrim is inert while the drawer is open.
      el(
        'a',
        {
          part: 'skip',
          class: ['skip'],
          attrs: { href: lit('#content'), inert: 'drawer' },
          // The region takes `tabindex="-1"` only while it holds the focus this moves into it.
          on: { click: run("focusFromScript(frame?.querySelector<HTMLElement>(':scope > main'))") },
        },
        [text("say.skipToContent ?? 'Skip to content'")],
      ),
      // Before the rail in the document, so it is read first on every page.
      cond('slots.banner', [
        el('div', { part: 'banner', class: ['banner'], attrs: { inert: 'drawer' } }, [
          slot('banner'),
        ]),
      ]),
      // Focusable from script only, so the drawer can move focus into the landmark. With the
      // navigation on top it is the same element, which the recipe lays at the top row's start.
      el(
        'nav',
        {
          part: 'sidebar',
          class: ['sidebar'],
          ref: 'rail',
          attrs: { id: 'uid', 'aria-label': 'say.primaryNavigation', tabindex: lit('-1') },
        },
        [
          el('div', { part: 'railHead', class: ['railHead'] }, [
            cond('slots.brand', [el('div', { part: 'brand', class: ['brand'] }, [slot('brand')])]),
            el('div', { part: 'toggle', class: ['toggle'], ref: 'railToggle' }, [
              member(
                'Button',
                {
                  variant: lit('ghost'),
                  tone: lit('neutral'),
                  size: lit('sm'),
                  iconOnly: 'true',
                  icon: "isCollapsed ? 'next' : 'previous'",
                  label: 'isCollapsed ? say.expandSidebar : say.collapseSidebar',
                },
                { on: { click: run('toggle()') } },
              ),
            ]),
          ]),
          el('div', { part: 'nav', class: ['nav'] }, [slot('sidebar')]),
          cond('slots.sidebarFooter', [
            el('div', { part: 'sidebarFooter', class: ['sidebarFooter'] }, [slot('sidebarFooter')]),
          ]),
        ],
      ),
      // A resizable rail's handle, after the rail in the document, as SplitPane's divider follows
      // its start pane. The recipe lays it on the rail's end edge and does not draw it below the
      // breakpoint; the engine writes its value and bounds.
      cond('handled', [
        el('div', {
          part: 'handle',
          class: ['resize'],
          ref: 'handle',
          attrs: {
            'data-app-shell-part': lit('handle'),
            role: lit('separator'),
            tabindex: lit('0'),
            'aria-label': "say.resizeSidebar ?? 'Resize sidebar'",
            'aria-orientation': lit('vertical'),
            'aria-controls': 'uid',
            'data-state': "dragging ? 'dragging' : undefined",
          },
          on: {
            pointerdown: run('beginDrag($event)'),
            pointermove: run('moveDrag($event)'),
            pointerup: run('endDrag($event)'),
            pointercancel: run('cancelDrag($event)'),
            click: run('pressHandle()'),
            keydown: run('stepRail($event)'),
            keyup: run('stepping = false'),
            blur: run('stepping = false'),
          },
        }),
      ]),
      // A topbar with nothing in it is not drawn at frame widths, or on a phone with the bar, which
      // the recipe decides: the page draws its title, and the bar holds the app's slots.
      el('header', { part: 'topbar', class: ['topbar'], attrs: { inert: 'drawer' } }, [
        el('div', { part: 'leading', class: ['topbarSlot'] }, [
          // The drawer's button, hidden above the breakpoint by the recipe.
          el('span', { part: 'drawerToggle', class: ['drawerToggle'], ref: 'drawerToggle' }, [
            member(
              'Button',
              {
                variant: lit('ghost'),
                tone: lit('neutral'),
                size: lit('sm'),
                iconOnly: 'true',
                icon: lit('menu'),
                label: 'drawer ? say.closeNavigation : say.openNavigation',
                expanded: 'drawer',
                'aria-controls': 'uid',
              },
              { on: { click: run('drawer = !drawer') } },
            ),
          ]),
          cond('topbar?.leading !== undefined', [render('topbar?.leading')]),
        ]),
        el('div', { part: 'trailing', class: ['topbarSlot'] }, [
          cond('topbar?.trailing !== undefined', [render('topbar?.trailing')]),
        ]),
      ]),
      // A real button, so the drawer closes from the keyboard as well as from a tap beside it.
      cond('drawer', [
        el('button', {
          part: 'scrim',
          class: ['scrim'],
          attrs: { type: lit('button'), 'aria-label': 'say.closeNavigation' },
          on: { click: run('drawer = false') },
        }),
      ]),
      el(
        { expr: 'PageTransition' },
        {
          part: 'content',
          class: ['content', { name: 'transitions.page', when: 'transitionKey !== undefined' }],
          attrs: {
            as: lit('main'),
            id: lit('content'),
            // No `tabindex`: the skip link and a new page give it one while it holds the focus
            // they move into it (`focusFromScript`), so a click on the page's empty space does not
            // focus it.
            inert: 'drawer',
            transitionKey: 'transitionKey',
            pending: 'pending',
            ribbon: 'transitions.indicator',
          },
        },
        [
          cond(
            "contentLayout === 'page'",
            [el('div', { part: 'page', class: ['page'], ref: 'pageSurface' }, [slot()])],
            [slot()],
          ),
        ],
      ),
      cond('slots.dock', [
        el('div', { part: 'dock', class: ['dock'], attrs: { inert: 'drawer' } }, [slot('dock')]),
      ]),
      // Says a new page's title; empty until the first page change.
      el('div', {
        part: 'announcer',
        class: ['announcer'],
        attrs: { role: lit('status') },
        ref: 'announcer',
      }),
    ],
  ),
  parts: [
    {
      name: 'NavItem',
      public: true,
      purpose: 'a row of the rail, start-aligned, a link or a button',
      // The props are the registry's, which lists them under AppShell for the native contracts.
      defaults: { current: 'false' },
      derived: {
        initials: 'initialsOf(label)',
        navigatesHere: NAVIGATES_HERE,
        // The caller's `navigate` routes the click; without one, the application's navigation
        // does (`routeTo`); with neither, the browser follows the link.
        route: `(event: MouseEvent): void => { if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
      },
      // A collapsed rail draws only glyphs, so the label is a Tooltip there and nowhere else.
      template: cond(
        'owner.collapsed === true',
        [
          member(
            'Tooltip',
            { content: 'label', side: lit('right') },
            { slots: { default: [row] } },
          ),
        ],
        [row],
      ),
    },
    {
      name: 'NavGroup',
      public: true,
      purpose: 'a labelled section of the rail',
      props: {
        label: { type: 'string', doc: 'The section’s name, one or two words.' },
        children: { type: 'ReactNode', doc: 'NavItems.' },
      },
      // Named, not headed: the group keeps its name when the collapse hides its label.
      template: el(
        'div',
        {
          part: 'group',
          class: ['navGroup'],
          attrs: { role: lit('group'), 'aria-label': 'label' },
        },
        [el('span', { part: 'groupLabel', class: ['navGroupLabel'] }, [text('label')]), slot()],
      ),
    },
    {
      name: 'UserCard',
      public: true,
      purpose: 'the rail’s foot, showing the signed-in user',
      props: {
        name: {
          type: 'string',
          doc: 'The first line. Initials and the identity colour are derived from it.',
        },
        detail: {
          type: 'string',
          doc: 'The second line, such as an email, a role or the signed-in workspace.',
        },
        src: { type: 'string', optional: true, doc: 'The avatar image.' },
        end: {
          type: 'ReactNode',
          optional: true,
          doc: 'The control at the row’s end, by convention a Menu, hidden when collapsed.',
        },
      },
      template: el('div', { part: 'userCard', class: ['userCard'] }, [
        // Unlabelled: the name is beside it in every mode, so a label would announce it twice.
        member('Avatar', { name: 'name', src: 'src', size: lit('md') }),
        el('span', { part: 'userText', class: ['userText'] }, [
          el('span', { class: ['userName'] }, [text('name')]),
          el('span', { class: ['userDetail'] }, [text('detail')]),
        ]),
        cond('slots.end', [el('span', { part: 'userEnd', class: ['userEnd'] }, [slot('end')])]),
      ]),
    },
  ],
  states: [
    {
      name: 'default — every slot filled',
      props: { topbar: { leading: SEARCH, trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: [NAV],
        sidebarFooter: [fx('AppShellNavItem', { icon: 'user', label: 'Rowan' })],
        default: [content('The content region. A page archetype goes here.')],
      },
    },
    {
      name: 'grouped rail, with the user at its foot',
      props: { topbar: { leading: SEARCH, trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: GROUPED_NAV,
        sidebarFooter: [USER],
        default: [content('The content region. A page archetype goes here.')],
      },
    },
    {
      name: 'collapsed',
      props: { defaultCollapsed: true, topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [MARK],
        sidebar: [NAV],
        default: [
          content(
            'The rail narrows to its glyphs. Every nav item keeps its name — the labels are clipped, not unmounted, so a screen reader still hears the whole rail.',
          ),
        ],
      },
      expect: { 'data-collapsed': '' },
    },
    {
      // A row with no icon draws its label's initials in a collapsed rail, by Avatar's rule, so
      // it is not an empty tile. The open rail does not draw them.
      name: 'collapsed — a row with no icon shows its initials',
      props: { defaultCollapsed: true },
      slots: {
        brand: [MARK],
        sidebar: [
          fx('AppShellNavItem', { icon: 'inbox', label: 'Inbox' }),
          fx(
            'AppShellNavGroup',
            { label: 'Projects' },
            {
              default: [
                fx('AppShellNavItem', { label: 'Web dashboard', current: true }),
                fx('AppShellNavItem', { label: 'Platform API' }),
              ],
            },
          ),
        ],
        default: [content('The two projects have no icon, so the rail shows WD and PA.')],
      },
      expect: { 'data-collapsed': '' },
    },
    {
      // The group titles are removed, the user's two lines are clipped, and the account menu
      // leaves the tab order along with its space.
      name: 'grouped rail, collapsed — titles gone, names kept',
      props: { defaultCollapsed: true, topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [MARK],
        sidebar: GROUPED_NAV,
        sidebarFooter: [USER],
        default: [
          content(
            'A group’s title is a heading for a boundary the eye can no longer see, so it is hidden rather than clipped — the group keeps its name for a reader through `role="group"`.',
          ),
        ],
      },
      expect: { 'data-collapsed': '' },
    },
    {
      // A separator on the rail's end edge: a drag sets the rail's width, the arrow keys step it,
      // and a press or Enter folds the rail and opens it again.
      name: 'resizable — a handle on the rail’s edge, which a drag widens and a press folds',
      props: { resizable: true, topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: GROUPED_NAV,
        sidebarFooter: [USER],
        default: [
          content(
            'Drag the rail’s edge to widen or narrow it, or press it to fold the rail to its glyphs.',
          ),
        ],
      },
    },
    {
      name: 'no topbar slots — no empty band across the frame',
      slots: {
        brand: [BRAND],
        sidebar: [NAV],
        default: [
          content(
            'A topbar with nothing in it is not drawn at frame widths, so the page starts at the frame’s top. Below the breakpoint it holds the drawer’s menu button.',
          ),
        ],
      },
    },
    {
      name: 'minimal — sidebar and content, nothing else',
      slots: { sidebar: [NAV], default: [content('The least a shell can be.')] },
    },
    {
      name: 'with a banner — a notice across the frame, above the rail and the topbar',
      props: { topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: [NAV],
        banner: [
          fx(
            'Banner',
            { tone: 'warning' },
            {
              default: ['Your trial ends in 3 days.'],
              action: [
                fx('Button', {
                  variant: 'soft',
                  tone: 'accent',
                  size: 'sm',
                  label: 'Upgrade plan',
                }),
              ],
            },
          ),
        ],
        default: [
          content(
            'The rail and the content region start under the banner. Nothing scrolls under it.',
          ),
        ],
      },
    },
    {
      // A count grows past its button's end edge: the first over the slot's gap toward its
      // neighbour, the last into the bar's padding at the window's edge.
      name: 'counts in the topbar — a capped count beside a neighbour and at the edge',
      props: { topbar: { trailing: COUNTS } },
      slots: {
        brand: [BRAND],
        sidebar: [NAV],
        default: [
          content('Each count starts at its button’s centre and grows toward the end edge.'),
        ],
      },
    },
    {
      name: 'actions in the topbar — on a phone a labelled action draws its icon alone',
      props: { topbar: { trailing: ACTIONS } },
      slots: {
        brand: [BRAND],
        sidebar: [NAV],
        default: [
          content(
            'On a phone the labelled actions with an icon draw the icon alone and keep their names.',
          ),
        ],
      },
    },
    // The navigation on top: the rail's items go to `sidebar` directly, because the shell lays
    // out its own parts in the row and a Stack keeps its column.
    {
      name: 'navigation on top — the rail’s items lead the topbar',
      props: { navigation: 'top', topbar: { leading: SEARCH, trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: NAV_ITEMS,
        default: [
          content(
            'One navigation landmark, laid along the top. The content region takes the width.',
          ),
        ],
      },
      expect: { 'data-navigation': 'top' },
    },
    {
      name: 'navigation on top, grouped — a rule between the groups',
      props: { navigation: 'top', topbar: { trailing: node(ACCOUNT_MENU) } },
      slots: {
        brand: [BRAND],
        sidebar: GROUPED_NAV,
        default: [
          content(
            'Each group keeps its name for a reader through `role="group"`, and the account sits at the end of the topbar.',
          ),
        ],
      },
      expect: { 'data-navigation': 'top' },
    },
    // Below the drawer breakpoint (48rem) the rail is a drawer over the page, opened from the
    // topbar's menu button. The agent conformance law mounts both entries at a phone's width.
    {
      name: 'drawer closed — below the breakpoint, the rail behind the topbar’s menu button',
      props: { topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: [NAV],
        default: [
          content('The rail waits off screen until the menu button opens it over the page.'),
        ],
      },
    },
    {
      // No prop opens the drawer, because the viewport decides whether the rail overlays the
      // page, so the entry presses the menu button. Only this entry's banner is the info one.
      name: 'drawer open — below the breakpoint, the rail over the page and the banner',
      props: { topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: GROUPED_NAV,
        sidebarFooter: [USER],
        banner: [
          fx(
            'Banner',
            { tone: 'info' },
            { default: ['Scheduled maintenance tonight from 22:00.'] },
          ),
        ],
        default: [
          content('The drawer opens over the banner and the topbar, with the group labels.'),
        ],
      },
      presses:
        '[data-member="app-shell"]:has([data-member="banner"][data-tone="info"]) header button',
    },
    // The bar on a phone: below the drawer breakpoint the rail's own items are a bar along the
    // frame's foot, in place of the drawer, and above it the rail. A rail of more than five is the
    // drawer.
    {
      name: 'bar on a phone — the rail’s items along the frame’s foot',
      props: { compactNavigation: 'bar', topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: NAV_ITEMS,
        default: [content('Below the breakpoint the destinations are a bar under the page.')],
      },
      expect: { 'data-bar': '' },
    },
    {
      name: 'bar on a phone, grouped — the groups’ items in one bar',
      props: { compactNavigation: 'bar', topbar: { trailing: node(ACCOUNT_MENU) } },
      slots: {
        brand: [BRAND],
        sidebar: BAR_GROUPS,
        default: [
          content(
            'Each group keeps its name for a reader; the account sits at the end of the topbar.',
          ),
        ],
      },
      expect: { 'data-bar': '' },
    },
    {
      name: 'bar on a phone, too many for it — six destinations stay a drawer',
      props: { compactNavigation: 'bar', topbar: { trailing: NEW_TICKET } },
      slots: {
        brand: [BRAND],
        sidebar: SIX,
        default: [content('Six cells do not fit a phone, so the phone keeps the drawer.')],
      },
      expect: { 'data-bar': null },
    },
    // The item on its own: start-aligned, which is why it is not a ghost Button.
    {
      name: 'nav item — rest',
      part: 'NavItem',
      props: { icon: 'inbox', label: 'Inbox' },
      expect: { 'data-current': null },
    },
    {
      name: 'nav item — current',
      part: 'NavItem',
      props: { icon: 'inbox', label: 'Inbox', current: true },
      expect: { 'data-current': '', 'aria-current': 'page' },
    },
    {
      name: 'nav item — with a count',
      part: 'NavItem',
      props: { icon: 'inbox', label: 'Inbox' },
      slots: { end: [count('12')] },
    },
    { name: 'nav item — no icon', part: 'NavItem', props: { label: 'All tickets' } },
    {
      name: 'nav item — a real link, for a rail that navigates',
      part: 'NavItem',
      props: { icon: 'inbox', label: 'Inbox', href: '#inbox' },
    },
    {
      name: 'nav item — a long label truncates rather than wrapping',
      part: 'NavItem',
      props: { icon: 'archive', label: 'Escalations awaiting a second reviewer' },
    },
    // The two other parts on their own, at rail width, where truncation can be checked.
    {
      name: 'nav group — a labelled section',
      part: 'NavGroup',
      props: { label: 'Platform' },
      slots: {
        default: [
          fx('AppShellNavItem', { icon: 'inbox', label: 'Inbox', current: true }),
          fx('AppShellNavItem', { icon: 'add', label: 'New ticket' }),
        ],
      },
    },
    {
      name: 'user card — a mark, two lines and an affordance',
      part: 'UserCard',
      props: { name: 'Rowan Ellis', detail: 'rowan@relay.example' },
      slots: { end: [ACCOUNT] },
    },
    {
      name: 'user card — both lines truncate rather than wrapping the rail',
      part: 'UserCard',
      props: {
        name: 'Aleksandra Wiśniewska-Kowalczyk',
        detail: 'aleksandra.wisniewska@northwind-logistics.example',
      },
    },
  ],
})
