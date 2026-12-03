import type { Person, Region } from './types'

/**
 * The made-up people of Corvane's sales team. The first three are the stand-in accounts the
 * sign-in page offers. A rep's quota is set by the seed from what the rep has closed.
 */
export const PEOPLE: readonly Person[] = [
  { id: 'mara', name: 'Mara Oyelaran', title: 'VP Sales', role: 'lead', region: 'na', quota: 0 },
  {
    id: 'tobias',
    name: 'Tobias Lindqvist',
    title: 'Account executive, EMEA',
    role: 'rep',
    region: 'emea',
    quota: 0,
  },
  {
    id: 'priya',
    name: 'Priya Raghunathan',
    title: 'Sales operations',
    role: 'ops',
    region: 'na',
    quota: 0,
  },
  {
    id: 'amara',
    name: 'Amara Nwosu',
    title: 'Account executive, EMEA',
    role: 'rep',
    region: 'emea',
    quota: 0,
  },
  {
    id: 'caleb',
    name: 'Caleb Whitford',
    title: 'Account executive, North America',
    role: 'rep',
    region: 'na',
    quota: 0,
  },
  {
    id: 'hannah',
    name: 'Hannah Brooks',
    title: 'Account executive, North America',
    role: 'rep',
    region: 'na',
    quota: 0,
  },
  {
    id: 'jordan',
    name: 'Jordan Pike',
    title: 'Account executive, North America',
    role: 'rep',
    region: 'na',
    quota: 0,
  },
  {
    id: 'kenji',
    name: 'Kenji Watanabe',
    title: 'Account executive, APAC',
    role: 'rep',
    region: 'apac',
    quota: 0,
  },
  {
    id: 'liang',
    name: 'Liang Zhao',
    title: 'Account executive, APAC',
    role: 'rep',
    region: 'apac',
    quota: 0,
  },
  {
    id: 'ines',
    name: 'Inês Carvalho',
    title: 'Account executive, LATAM',
    role: 'rep',
    region: 'latam',
    quota: 0,
  },
]

/** The accounts the sign-in page offers, in its order. */
export const SIGN_IN_IDS: readonly string[] = ['mara', 'tobias', 'priya']

export const ACCOUNT_NAMES: Record<Region, readonly (readonly [name: string, city: string])[]> = {
  na: [
    ['Ostrander Mills', 'Duluth'],
    ['Halvorsen Freight', 'Minneapolis'],
    ['Kestrel Haulage', 'Denver'],
    ['Pinecrest Logistics', 'Portland'],
    ['Bluewater Drayage', 'Long Beach'],
    ['Tallgrass Transport', 'Omaha'],
    ['Cobalt Ridge Carriers', 'Salt Lake City'],
    ['Northgate Parcel', 'Toronto'],
    ['Ironwood Intermodal', 'Memphis'],
    ['Sable Creek Trucking', 'Tulsa'],
    ['Marlowe & Finch Cartage', 'Boston'],
    ['Redfern Cold Chain', 'Fresno'],
    ['Lakeshore Linehaul', 'Cleveland'],
    ['Summit Pass Freight', 'Calgary'],
    ['Greyfield Express', 'Atlanta'],
    ['Harbor & Vine Distribution', 'Savannah'],
  ],
  emea: [
    ['Aldersgate Spedition', 'Hamburg'],
    ['Fjordline Cargo', 'Bergen'],
    ['Brunnmark Transport', 'Malmö'],
    ['Castellane Logistique', 'Lyon'],
    ['Veldhuis Koeltransport', 'Rotterdam'],
    ['Marlin Quay Shipping', 'Cork'],
    ['Thistledown Couriers', 'Glasgow'],
    ['Navarro Carga', 'Zaragoza'],
    ['Ostrava Rail Freight', 'Ostrava'],
    ['Lindholm Åkeri', 'Gothenburg'],
    ['Corbiere Air Cargo', 'Liège'],
    ['Ashdown Pallet Network', 'Leeds'],
    ['Tiberis Trasporti', 'Bologna'],
  ],
  apac: [
    ['Kurosawa Unyu', 'Osaka'],
    ['Harbour Lantern Freight', 'Hong Kong'],
    ['Tasman Reach Haulage', 'Auckland'],
    ['Sundari Express', 'Chennai'],
    ['Jade River Logistics', 'Guangzhou'],
    ['Minato Cold Storage', 'Yokohama'],
    ['Wattlebrook Carriers', 'Adelaide'],
    ['Lotus Gate Forwarding', 'Bangkok'],
    ['Peninsula Parcelworks', 'Penang'],
  ],
  latam: [
    ['Andina Carga', 'Quito'],
    ['Río Claro Transportes', 'Santiago'],
    ['Pampa Sur Logística', 'Rosario'],
    ['Cordillera Express', 'Medellín'],
    ['Litoral Fretes', 'Santos'],
    ['Sierra Verde Cargo', 'Guadalajara'],
  ],
}

export const INDUSTRIES: readonly string[] = [
  'Road freight',
  'Cold chain',
  'Parcel and last mile',
  'Ports and drayage',
  'Rail and intermodal',
  'Air cargo',
]

export const FIRST_NAMES: readonly string[] = [
  'Astrid',
  'Mateo',
  'Yuki',
  'Nadia',
  'Oluwaseun',
  'Clara',
  'Henrik',
  'Anjali',
  'Tomás',
  'Freya',
  'Idris',
  'Marisol',
  'Declan',
  'Mei',
  'Lucía',
  'Bastien',
  'Thandiwe',
  'Emil',
  'Farah',
  'Gareth',
  'Hyun-woo',
  'Paloma',
  'Viktor',
  'Zainab',
]

export const LAST_NAMES: readonly string[] = [
  'Halloran',
  'Okafor',
  'Bergström',
  'Tanaka',
  'Villaseñor',
  'Dunmore',
  'Achterberg',
  'Iyer',
  'Castellanos',
  'Whitlock',
  'Rahimi',
  'Sørensen',
  'Mbeki',
  'Fontaine',
  'Kowalczyk',
  'Nakamura',
  'Prescott',
  'Abara',
  'Lindahl',
  'Quintero',
]

export const CONTACT_TITLES: readonly string[] = [
  'Head of Operations',
  'Fleet Manager',
  'Chief Financial Officer',
  'Dispatch Lead',
  'IT Director',
  'Procurement Manager',
  'Managing Director',
  'Network Planning Lead',
]

/** What Corvane sells, as a deal is named for it. */
export const PRODUCTS: readonly string[] = [
  'Dispatch suite',
  'Route planner',
  'Telematics add-on',
  'Carrier portal',
  'Yard scheduling',
  'Seat expansion',
  'Renewal',
  'Proof-of-delivery app',
]

export const NEXT_STEPS: readonly string[] = [
  'Send the revised quote',
  'Book the technical review',
  'Walk the dispatch team through the pilot',
  'Chase the signed order form',
  'Confirm the security questionnaire',
  'Agree the rollout dates',
  'Share the reference call notes',
  'Get procurement the vendor form',
  'Demo the driver app to operations',
  'Follow up on the pricing question',
]

export const ACTIVITY_TEXTS = {
  call: [
    'Called {name}. They want the rollout before peak season.',
    'Discovery call with {name}: 140 trucks on paper manifests today.',
    'Pricing call. {name} asked for a three-year option.',
    'Checked in with {name}; the budget is approved in principle.',
    'Call with {name} about the integration with their warehouse system.',
  ],
  email: [
    'Sent {name} the proposal and the reference list.',
    'Emailed the security answers to {name}.',
    'Followed up with {name} on the open quote.',
    '{name} replied: legal has two changes to the terms.',
    'Sent the pilot summary to {name} and the wider team.',
  ],
  meeting: [
    'On-site demo for {name} and the dispatch leads. It went well.',
    'Technical review with their IT team. No blockers.',
    'Workshop with {name}: mapped their lanes into the route planner.',
    'Quarterly review with {name}; they raised driver adoption.',
    'Met {name} and the finance lead to walk through the pricing.',
  ],
  note: [
    'Champion is {name}. The finance lead still needs convincing.',
    'A competitor quoted lower, with no telematics.',
    'They are comparing us with their in-house tool.',
    'Decision goes to the board at the end of the month.',
    '{name} is moving teams; get an introduction to the successor.',
  ],
} as const
