import {
  cond,
  describeMember,
  each,
  el,
  emit,
  flag,
  identity,
  js,
  lit,
  member,
  run,
  text,
  type Node,
} from '../dsl'
import { FIGURE_DERIVED } from '../figure'

const choose = js('() => {}')

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    period: 'for ever',
    description: 'For one person trying it out.',
    features: [
      { label: 'Three projects' },
      { label: 'Community support' },
      { label: 'Single sign-on', included: false },
    ],
    action: { label: 'Start for free', onSelect: choose },
  },
  {
    id: 'team',
    name: 'Team',
    price: '$12',
    period: 'per seat per month',
    description: 'For a team that ships together.',
    features: [
      { label: 'Unlimited projects' },
      { label: 'Priority support' },
      { label: 'Version history for a year' },
      { label: 'Single sign-on', included: false },
    ],
    action: { label: 'Start a trial', onSelect: choose },
    featured: true,
    badge: 'Most popular',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    description: 'For an organisation with its own rules.',
    features: [
      { label: 'Everything in Team' },
      { label: 'Single sign-on' },
      { label: 'A named account manager' },
    ],
    action: { label: 'Contact sales', onSelect: choose },
  },
]

/** The customer is on Free, and the product recommends Team. */
const ON_FREE = PLANS.map((plan) => (plan.id === 'free' ? { ...plan, current: true } : plan))

/** The customer is on Team, the plan the product recommends. */
const ON_TEAM = PLANS.map((plan) => (plan.id === 'team' ? { ...plan, current: true } : plan))

/** The same plans with actions that open pages. */
const LINKED = PLANS.map((plan) => ({
  ...plan,
  action: { label: plan.action.label, href: `#${plan.id}` },
}))

/** A fourth plan, so the table draws four across or two by two. */
const FOUR = [
  ...PLANS.slice(0, 2),
  {
    id: 'business',
    name: 'Business',
    price: '$24',
    period: 'per seat per month',
    description: 'For several teams.',
    features: [{ label: 'Everything in Team' }, { label: 'Audit log' }],
    action: { label: 'Start a trial', onSelect: choose },
  },
  PLANS[2],
]

/** Plans that leave out every part that is not required, one part each. */
const SPARSE = [
  { id: 'basic', name: 'Basic', price: '$5' },
  {
    id: 'plus',
    name: 'Plus',
    price: '$9',
    period: 'per month',
    features: [{ label: 'Everything in Basic' }, { label: 'Exports' }],
    action: { label: 'Choose Plus', onSelect: choose },
  },
]

/** Long names, a long unbroken price, a long period and long lines beside short ones. */
const LONG = [
  {
    id: 'starter',
    name: 'Starter',
    price: '$9',
    period: 'per month',
    features: [{ label: 'Five projects' }],
    action: { label: 'Start', onSelect: choose },
  },
  {
    id: 'professional',
    name: 'Professional services and consulting partnership',
    price: '¥1,234,567,890',
    period: 'per seat per month, billed yearly, before the tax your country charges',
    description:
      'For an agency that builds for several clients at once and needs every one of them kept apart.',
    features: [
      {
        label:
          'Unlimited client workspaces, each with its own members, its own billing and its own audit log',
      },
      { label: 'Supercalifragilisticexpialidociously-long-feature-name' },
    ],
    action: { label: 'Talk to the partnerships team', onSelect: choose },
    featured: true,
    badge: 'Recommended for agencies',
  },
]

/**
 * A Link drawn as a Button for an action with `href`, in the look `look` names. It is handed the
 * caller's router only while the caller listens for `navigate`, so without one the Link takes
 * the application's navigation or leaves the click to the browser, as its own seam does.
 */
const linkAction = (look: { buttonVariant: string; tone: string }): Node =>
  cond(
    'listening.navigate',
    [
      member(
        'Link',
        {
          variant: lit('button'),
          buttonVariant: lit(look.buttonVariant),
          tone: lit(look.tone),
          size: lit('lg'),
          href: 'plan.action.href',
        },
        {
          on: { navigate: emit('navigate', { args: ['$event'] }) },
          slots: { default: [text('plan.action.label')] },
        },
      ),
    ],
    [
      member(
        'Link',
        {
          variant: lit('button'),
          buttonVariant: lit(look.buttonVariant),
          tone: lit(look.tone),
          size: lit('lg'),
          href: 'plan.action.href',
        },
        { slots: { default: [text('plan.action.label')] } },
      ),
    ],
  )

/** A Button for an action with `onSelect`, in the look `look` names. */
const buttonAction = (look: { variant: string; tone: string }): Node =>
  member(
    'Button',
    {
      variant: lit(look.variant),
      tone: lit(look.tone),
      size: lit('lg'),
      label: 'plan.action.label',
    },
    { on: { click: run('plan.action?.onSelect?.()') } },
  )

/**
 * The current plan's action: a disabled Button that says `currentLabel`, in the plan's look, so
 * it cannot start the plan the customer holds and the rows still line up.
 */
const currentAction = (look: { variant: string; tone: string }): Node =>
  member('Button', {
    variant: lit(look.variant),
    tone: lit(look.tone),
    size: lit('lg'),
    label: 'currentLabel',
    disabled: 'true',
  })

/** A plan a person can press, as an expression over `planEntry`: one with an action, or the current plan. */
const PRESSABLE = '(planEntry.current === true || planEntry.action !== undefined)'

/**
 * PricingTable (`design/components/pricing-table.md`): a product's plans side by
 * side, each read down, whose prices, feature lists and actions line up across
 * the plans through a subgrid. A price is a figure, fitted as Stat's value is.
 * The featured plan has an accent edge, a solid action and its badge. Each
 * plan's action is a Button, or a Link drawn as one with `href`; the table
 * withholds them from an agent and lists its plans in their place. The
 * current plan's badge says `currentLabel` in place of its own, and its action
 * is a disabled Button with those words. An empty table renders nothing.
 */
export default describeMember({
  member: 'PricingTable',
  dir: 'structure',
  recipe: 'structure/pricing-table',
  types: {
    PricingTableHeadingLevel: "NonNullable<PricingTableProps['headingLevel']>",
    PricingFeature: '{ label: string; included?: boolean }',
    PricingAction: '{ label: string; href?: string; onSelect?: () => void }',
    PricingPlan:
      '{ id: string; name: string; price: string; period?: string; description?: string; features?: PricingFeature[]; action?: PricingAction; featured?: boolean; badge?: string; current?: boolean }',
  },
  defaults: {
    headingLevel: '2',
    excludedLabel: lit('Not included'),
    currentLabel: lit('Current plan'),
  },
  derived: {
    ...FIGURE_DERIVED,
    // Each price is a figure on Stat's ladder (`../figure.ts`): fitted when it is drawn, and
    // again when its plan's width changes or a web font loads.
    observePrices:
      "(priceList: HTMLElement | null | undefined): (() => void) => { const priceReleases = Array.from(priceList?.querySelectorAll<HTMLElement>('.' + styles.amount) ?? []).map((priceElement) => observeFigure(priceElement, ['3xl', '2xl', 'xl', 'lg'])); return () => { for (const priceRelease of priceReleases) priceRelease() } }",
  },
  effects: [{ watch: '[list, plans]', run: 'observePrices(list)', release: 'ran()' }],
  // The spec's `agent` fence. A choice is a plan with an action, by the plan's own id, labelled
  // by its action's words, the name a person reads on the control it presses. The current plan is
  // a choice too, disabled and labelled `currentLabel`, as its Button is. `choose` presses the
  // plan's Button or Link, which the table withholds. Its element is the list only while a plan
  // is a choice.
  agent: {
    on: 'list',
    element: `plans.some((planEntry) => ${PRESSABLE}) ? list : null`,
    state: {
      plans: `plans.filter((planEntry) => ${PRESSABLE}).map((planEntry) => planEntry.current === true ? { id: planEntry.id, label: currentLabel, disabled: true } : { id: planEntry.id, label: planEntry.action?.label ?? '' })`,
      featured: 'plans.find((planEntry) => planEntry.featured === true)?.id ?? null',
      current: 'plans.find((planEntry) => planEntry.current === true)?.id ?? null',
    },
    actions: {
      choose: {
        argument: 'id',
        run: `(() => {
          const planAt = plans.findIndex((planEntry) => planEntry.id === value && planEntry.action !== undefined)
          if (planAt < 0 || plans[planAt]?.current === true) throw new Error('No plan a person can start has the id "' + value + '".')
          agentPress(list?.children[planAt]?.querySelector('a, button') ?? null)
        })()`,
      },
    },
    withholds: 'list',
  },
  template: cond('plans.length > 0', [
    el(
      'ul',
      {
        ref: 'list',
        class: ['root'],
        // WebKit drops a list's role from a `<ul>` drawn with no markers.
        attrs: {
          role: lit('list'),
          'aria-label': 'label',
          'data-columns': 'String(Math.min(plans.length, 4))',
          ...identity('PricingTable'),
        },
      },
      [
        each('plans', 'plan', 'plan.id', [
          el(
            'li',
            {
              part: 'plan',
              class: ['plan'],
              attrs: {
                'data-featured': flag('plan.featured === true'),
                'data-current': flag('plan.current === true'),
              },
            },
            [
              el('div', { part: 'head', class: ['head'] }, [
                el(
                  // The element and the level are the same number, as on Heading.
                  { expr: "headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'" },
                  { part: 'name', class: ['name'] },
                  [text('plan.name')],
                ),
                // The current plan's badge says so, in place of the plan's own words.
                cond(
                  'plan.current === true',
                  [
                    member(
                      'Badge',
                      { variant: lit('soft'), tone: lit('success') },
                      { slots: { default: [text('currentLabel')] } },
                    ),
                  ],
                  'plan.badge !== undefined',
                  [
                    cond(
                      'plan.featured === true',
                      [
                        member(
                          'Badge',
                          { variant: lit('solid'), tone: lit('accent') },
                          { slots: { default: [text('plan.badge')] } },
                        ),
                      ],
                      [
                        member(
                          'Badge',
                          { variant: lit('soft'), tone: lit('neutral') },
                          { slots: { default: [text('plan.badge')] } },
                        ),
                      ],
                    ),
                  ],
                ),
              ]),
              cond('plan.description !== undefined', [
                el('p', { part: 'description', class: ['description'] }, [
                  text('plan.description'),
                ]),
              ]),
              // Two blocks, so a screen reader reads the price and its period as two phrases.
              el('p', { part: 'price', class: ['price'] }, [
                el('span', { part: 'amount', class: ['amount'] }, [text('plan.price')]),
                cond('plan.period !== undefined', [
                  el('span', { part: 'period', class: ['period'] }, [text('plan.period')]),
                ]),
              ]),
              cond('(plan.features ?? []).length > 0', [
                el('ul', { part: 'features', class: ['features'], attrs: { role: lit('list') } }, [
                  // Keyed by position: lines hold no state and a plan's list is not reordered.
                  each(
                    'plan.features ?? []',
                    'line',
                    'lineAt',
                    [
                      el(
                        'li',
                        {
                          part: 'feature',
                          class: ['feature'],
                          attrs: { 'data-excluded': flag('line.included === false') },
                        },
                        [
                          // An included line's mark is decorative; a lacking line's is read.
                          el('span', { part: 'check', class: ['check'] }, [
                            cond(
                              'line.included === false',
                              [
                                member('Icon', {
                                  name: lit('remove'),
                                  size: lit('sm'),
                                  label: 'excludedLabel',
                                }),
                              ],
                              [member('Icon', { name: lit('confirm'), size: lit('sm') })],
                            ),
                          ]),
                          el('span', { part: 'line', class: ['line'] }, [text('line.label')]),
                        ],
                      ),
                    ],
                    'lineAt',
                  ),
                ]),
              ]),
              cond(
                // The plan the customer holds cannot be started again: a disabled Button says why.
                'plan.current === true',
                [
                  el('div', { part: 'action', class: ['action'] }, [
                    cond(
                      'plan.featured === true',
                      [currentAction({ variant: 'solid', tone: 'accent' })],
                      [currentAction({ variant: 'outline', tone: 'neutral' })],
                    ),
                  ]),
                ],
                'plan.action !== undefined',
                [
                  el('div', { part: 'action', class: ['action'] }, [
                    // The featured plan's action is solid; every other plan's is outlined.
                    cond(
                      'plan.action?.href === undefined && plan.featured === true',
                      [buttonAction({ variant: 'solid', tone: 'accent' })],
                      'plan.action?.href === undefined',
                      [buttonAction({ variant: 'outline', tone: 'neutral' })],
                      'plan.featured === true',
                      [linkAction({ buttonVariant: 'solid', tone: 'accent' })],
                      [linkAction({ buttonVariant: 'outline', tone: 'neutral' })],
                    ),
                  ]),
                ],
              ),
            ],
          ),
        ]),
      ],
    ),
  ]),
  states: [
    {
      name: 'three plans — the middle one featured',
      props: { plans: PLANS, label: 'Plans' },
      expect: { 'aria-label': 'Plans', 'data-columns': '3' },
    },
    {
      name: 'actions that open pages',
      props: { plans: LINKED, label: 'Plans' },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'two plans',
      props: { plans: PLANS.slice(0, 2), label: 'Plans' },
      expect: { 'data-columns': '2' },
    },
    {
      name: 'four plans',
      props: { plans: FOUR, label: 'Plans' },
      expect: { 'data-columns': '4' },
    },
    {
      name: 'optional parts left out — no badge, description, period, features or action',
      props: { plans: SPARSE, label: 'Plans' },
      expect: { 'data-columns': '2' },
    },
    {
      name: 'long copy',
      props: { plans: LONG, label: 'Plans' },
      expect: { 'data-columns': '2' },
    },
    {
      name: 'names at level 3',
      props: { plans: PLANS, label: 'Plans', headingLevel: 3 },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'the current plan, beside the featured one',
      props: { plans: ON_FREE, label: 'Plans' },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'the current plan is the featured one',
      props: { plans: ON_TEAM, label: 'Plans' },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'empty — the page leaves the section out',
      props: { plans: [], label: 'Plans' },
      rendersNothing: true,
    },
  ],
})
