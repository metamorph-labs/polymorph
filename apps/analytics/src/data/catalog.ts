/**
 * What the seeded data is made of: Ferrule's plans and features, where its accounts come from,
 * and the people who use Tidemark. Every index in an event or an account points into these lists,
 * so the order of a list is part of the data.
 */

export const PRODUCT = { name: 'Tidemark', measured: 'Ferrule' } as const

export interface Plan {
  key: string
  label: string
  /** US cents a seat a month. */
  seatPrice: number
}

export const PLANS: readonly Plan[] = [
  { key: 'free', label: 'Free', seatPrice: 0 },
  { key: 'starter', label: 'Starter', seatPrice: 800 },
  { key: 'team', label: 'Team', seatPrice: 1500 },
  { key: 'business', label: 'Business', seatPrice: 2800 },
]

export interface Named {
  key: string
  label: string
  /** How often the seeded data draws it, against the others in its list. */
  weight: number
}

export const COUNTRIES: readonly Named[] = [
  { key: 'us', label: 'United States', weight: 30 },
  { key: 'gb', label: 'United Kingdom', weight: 11 },
  { key: 'de', label: 'Germany', weight: 10 },
  { key: 'in', label: 'India', weight: 9 },
  { key: 'br', label: 'Brazil', weight: 7 },
  { key: 'ca', label: 'Canada', weight: 6 },
  { key: 'fr', label: 'France', weight: 6 },
  { key: 'au', label: 'Australia', weight: 5 },
  { key: 'jp', label: 'Japan', weight: 4 },
  { key: 'nl', label: 'Netherlands', weight: 4 },
  { key: 'mx', label: 'Mexico', weight: 3 },
  { key: 'ae', label: 'United Arab Emirates', weight: 2 },
  { key: 'ba', label: 'Bosnia and Herzegovina', weight: 1 },
  { key: 'vc', label: 'Saint Vincent and the Grenadines', weight: 0.2 },
]

/** The index of the channel that exists only during the launch. */
export const LAUNCH_CHANNEL = 6

export const CHANNELS: readonly Named[] = [
  { key: 'organic', label: 'Organic search', weight: 30 },
  { key: 'paid', label: 'Paid search', weight: 18 },
  { key: 'referral', label: 'Referral', weight: 16 },
  { key: 'content', label: 'Content and newsletter', weight: 14 },
  { key: 'partner', label: 'Partner marketplace', weight: 9 },
  { key: 'social', label: 'Social', weight: 8 },
  { key: 'launch', label: 'Launch week', weight: 0 },
]

export const DEVICES: readonly Named[] = [
  { key: 'desktop', label: 'Desktop', weight: 62 },
  { key: 'mobile', label: 'Mobile', weight: 30 },
  { key: 'tablet', label: 'Tablet', weight: 8 },
]

export const FEATURES: readonly Named[] = [
  { key: 'boards', label: 'Boards', weight: 34 },
  { key: 'docs', label: 'Docs', weight: 24 },
  { key: 'automations', label: 'Automations', weight: 14 },
  { key: 'reports', label: 'Reports', weight: 12 },
  { key: 'integrations', label: 'Integrations', weight: 10 },
  { key: 'api', label: 'API', weight: 6 },
]

export interface Person {
  id: string
  name: string
  title: string
}

/** The stand-in accounts. All three work on Ferrule's growth team. */
export const PEOPLE: readonly Person[] = [
  { id: 'noor', name: 'Noor Castellanos', title: 'Head of growth' },
  { id: 'tobias', name: 'Tobias Lindqvist', title: 'Product analyst' },
  { id: 'amara', name: 'Amara Okonkwo-Reyes', title: 'Lifecycle marketer' },
]

/** The halves a company name is drawn from. */
export const NAME_FIRST: readonly string[] = [
  'Alder',
  'Amber',
  'Anvil',
  'Aster',
  'Basalt',
  'Birch',
  'Bramble',
  'Brine',
  'Cedar',
  'Cinder',
  'Clover',
  'Cobble',
  'Copper',
  'Coral',
  'Corvid',
  'Dapple',
  'Delta',
  'Dune',
  'Ember',
  'Fable',
  'Fallow',
  'Fennel',
  'Fjord',
  'Flax',
  'Gable',
  'Garnet',
  'Glade',
  'Hazel',
  'Heron',
  'Hollow',
  'Indigo',
  'Juniper',
  'Kelp',
  'Kiln',
  'Lark',
  'Laurel',
  'Linden',
  'Loom',
  'Marlow',
  'Meadow',
  'Mica',
  'Moss',
  'Nettle',
  'Oriel',
  'Osier',
  'Otter',
  'Pewter',
  'Pippin',
  'Quarry',
  'Quill',
  'Rook',
  'Rowan',
  'Saffron',
  'Sable',
  'Sorrel',
  'Spindle',
  'Tansy',
  'Thistle',
  'Tinder',
  'Umber',
  'Vesper',
  'Wicker',
  'Willow',
  'Wren',
  'Yarrow',
  'Zephyr',
]

export const NAME_SECOND: readonly string[] = [
  'Analytics',
  'Architects',
  'Bakery',
  'Bikes',
  'Books',
  'Brewing',
  'Capital',
  'Clinic',
  'Collective',
  'Consulting',
  'Dairy',
  'Design',
  'Dynamics',
  'Editions',
  'Energy',
  'Fabrication',
  'Films',
  'Foods',
  'Freight',
  'Games',
  'Gardens',
  'Health',
  'Homes',
  'Instruments',
  'Kitchens',
  'Labs',
  'Legal',
  'Logistics',
  'Makers',
  'Media',
  'Mobility',
  'Outfitters',
  'Partners',
  'Pharmacy',
  'Press',
  'Records',
  'Robotics',
  'Schools',
  'Software',
  'Studio',
  'Supply',
  'Systems',
  'Travel',
  'Ventures',
  'Works',
]
