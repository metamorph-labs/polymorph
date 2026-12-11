import { type ComponentStates } from '@polymorph/react'
import { PricingTable, type PricingPlan } from './PricingTable'

/** States fixture, from `design/components/pricing-table.md`'s States table. */

const choose = () => {}

const PLANS: PricingPlan[] = [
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

/** The same plans with actions that open pages. */
const LINKED: PricingPlan[] = PLANS.map((plan) => ({
  ...plan,
  action: { label: plan.action?.label ?? '', href: `#${plan.id}` },
}))

/** A fourth plan, so the table draws four across or two by two. */
const FOUR: PricingPlan[] = [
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
  PLANS[2] as PricingPlan,
]

/** Plans that leave out every part that is not required, one part each. */
const SPARSE: PricingPlan[] = [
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
const LONG: PricingPlan[] = [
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

/** The customer is on Free, and the product recommends Team. */
const ON_FREE: PricingPlan[] = PLANS.map((plan) =>
  plan.id === 'free' ? { ...plan, current: true } : plan,
)

/** The customer is on Team, the plan the product recommends. */
const ON_TEAM: PricingPlan[] = PLANS.map((plan) =>
  plan.id === 'team' ? { ...plan, current: true } : plan,
)

export const states: ComponentStates = {
  component: 'PricingTable',

  entries: [
    {
      name: 'three plans — the middle one featured',
      render: () => <PricingTable plans={PLANS} label="Plans" />,
      expect: { 'aria-label': 'Plans', 'data-columns': '3' },
    },
    {
      name: 'actions that open pages',
      render: () => <PricingTable plans={LINKED} label="Plans" />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'two plans',
      render: () => <PricingTable plans={PLANS.slice(0, 2)} label="Plans" />,
      expect: { 'data-columns': '2' },
    },
    {
      name: 'four plans',
      render: () => <PricingTable plans={FOUR} label="Plans" />,
      expect: { 'data-columns': '4' },
    },
    {
      name: 'optional parts left out — no badge, description, period, features or action',
      render: () => <PricingTable plans={SPARSE} label="Plans" />,
      expect: { 'data-columns': '2' },
    },
    {
      name: 'long copy',
      render: () => <PricingTable plans={LONG} label="Plans" />,
      expect: { 'data-columns': '2' },
    },
    {
      name: 'names at level 3',
      render: () => <PricingTable plans={PLANS} label="Plans" headingLevel={3} />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'the current plan, beside the featured one',
      render: () => <PricingTable plans={ON_FREE} label="Plans" />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'the current plan is the featured one',
      render: () => <PricingTable plans={ON_TEAM} label="Plans" />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'empty — the page leaves the section out',
      render: () => <PricingTable plans={[]} label="Plans" />,
      rendersNothing: true,
    },
  ],

  // Every state is a prop's: the featured plan, the current plan and a line a plan lacks are
  // attributes a plan sets.
  requiredSelectors: [],
}
