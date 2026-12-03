import type { Component, Person, Project } from './types'

/**
 * Fernhill Labs: the twelve people who build Pilot Light, and the five projects they work in.
 * Every name is made up.
 */

const person = (
  id: string,
  name: string,
  role: string,
  team: Person['team'],
  place: string,
  about: string,
): Person => ({
  id,
  name,
  role,
  team,
  email: `${id}@fernhill.example`,
  place,
  about,
})

export const PEOPLE: Person[] = [
  person(
    'ines',
    'Ines Calloway',
    'Engineering lead',
    'Platform',
    'Lisbon',
    'Keeps the roadmap honest and the on-call rota fair.',
  ),
  person(
    'tomasz',
    'Tomasz Wren',
    'Mobile engineer',
    'Mobile',
    'Kraków',
    'Owns onboarding and everything that happens before the first reading.',
  ),
  person(
    'mireille',
    'Mireille Okafor',
    'Product designer',
    'Design',
    'Lyon',
    'Designs the mobile app and looks after the component library.',
  ),
  person(
    'priya',
    'Priya Nandakumar',
    'Backend engineer',
    'Platform',
    'Bengaluru',
    'Readings ingestion, tariffs and the billing sync.',
  ),
  person(
    'jonah',
    'Jonah Achterberg',
    'Frontend engineer',
    'Web',
    'Utrecht',
    'Charts, exports and the installer console.',
  ),
  person(
    'daniyar',
    'Daniyar Bekov',
    'Mobile engineer',
    'Mobile',
    'Almaty',
    'Device pairing, Bluetooth and the things that only fail in the field.',
  ),
  person(
    'saoirse',
    'Saoirse Flynn',
    'QA engineer',
    'Mobile',
    'Galway',
    'Release checks, the device lab and every bug with good steps.',
  ),
  person(
    'kenji',
    'Kenji Morikawa',
    'Site reliability engineer',
    'Platform',
    'Osaka',
    'Deploys, alerts and the cost of the fleet.',
  ),
  person(
    'lucia',
    'Lucía Ferrand',
    'Frontend engineer',
    'Web',
    'Valencia',
    'Accounts, permissions and the settings nobody else wants.',
  ),
  person(
    'abel',
    'Abel Mengistu',
    'Product manager',
    'Platform',
    'Addis Ababa',
    'Talks to installers every week and writes it down.',
  ),
  person(
    'hattie',
    'Hattie Lindqvist',
    'Design engineer',
    'Design',
    'Malmö',
    'Tokens, icons and the gap between the design file and the code.',
  ),
  person(
    'omar',
    'Omar Haddadin',
    'Backend engineer',
    'Platform',
    'Amman',
    'Notifications, schedules and the public API.',
  ),
]

/** The accounts the sign-in page offers, in the order it draws them. */
export const ACCOUNT_IDS = ['ines', 'tomasz', 'mireille']

const area = (id: string, name: string, children?: Component[]): Component =>
  children === undefined ? { id, name } : { id, name, children }

export const PROJECTS: Omit<Project, 'startedOn'>[] = [
  {
    id: 'mobile',
    key: 'MOB',
    name: 'Mobile app',
    summary: 'The Pilot Light app for iOS and Android: pairing a meter, reading it, and acting.',
    leadId: 'tomasz',
    memberIds: ['tomasz', 'daniyar', 'saoirse', 'mireille', 'omar', 'abel'],
    components: [
      area('mob-onboarding', 'Onboarding', [
        area('mob-signup', 'Sign-up'),
        area('mob-pairing', 'Meter pairing'),
        area('mob-permissions', 'Permissions'),
      ]),
      area('mob-home', 'Home', [
        area('mob-live', 'Live usage'),
        area('mob-history', 'History'),
        area('mob-tips', 'Tips'),
      ]),
      area('mob-alerts', 'Alerts', [
        area('mob-push', 'Push notifications'),
        area('mob-schedules', 'Quiet hours'),
      ]),
      area('mob-account', 'Account'),
    ],
  },
  {
    id: 'platform',
    key: 'API',
    name: 'Platform API',
    summary: 'Readings ingestion, tariffs, billing sync and the public API.',
    leadId: 'priya',
    memberIds: ['priya', 'kenji', 'omar', 'ines', 'abel'],
    components: [
      area('api-ingest', 'Ingestion', [
        area('api-readings', 'Readings'),
        area('api-backfill', 'Backfill'),
      ]),
      area('api-tariffs', 'Tariffs'),
      area('api-billing', 'Billing sync', [
        area('api-invoices', 'Invoices'),
        area('api-webhooks', 'Webhooks'),
      ]),
      area('api-public', 'Public API', [
        area('api-auth', 'Auth and keys'),
        area('api-limits', 'Rate limits'),
      ]),
      area('api-infra', 'Infrastructure'),
    ],
  },
  {
    id: 'web',
    key: 'WEB',
    name: 'Web dashboard',
    summary: 'The dashboard households and installers use in a browser.',
    leadId: 'jonah',
    memberIds: ['jonah', 'lucia', 'mireille', 'saoirse', 'ines', 'abel'],
    components: [
      area('web-charts', 'Charts', [area('web-usage', 'Usage'), area('web-compare', 'Comparison')]),
      area('web-exports', 'Exports'),
      area('web-console', 'Installer console', [
        area('web-fleet', 'Fleet view'),
        area('web-jobs', 'Jobs'),
      ]),
      area('web-settings', 'Settings', [
        area('web-members', 'Members'),
        area('web-billing', 'Billing'),
      ]),
    ],
  },
  {
    id: 'design',
    key: 'DSN',
    name: 'Design system',
    summary: 'Tokens, components and the icon set both apps draw from.',
    leadId: 'mireille',
    memberIds: ['mireille', 'hattie', 'jonah', 'tomasz'],
    components: [
      area('dsn-tokens', 'Tokens', [area('dsn-colour', 'Colour'), area('dsn-type', 'Type')]),
      area('dsn-components', 'Components', [
        area('dsn-forms', 'Forms'),
        area('dsn-overlays', 'Overlays'),
        area('dsn-data', 'Data display'),
      ]),
      area('dsn-icons', 'Icons'),
      area('dsn-docs', 'Documentation'),
    ],
  },
  {
    id: 'heat',
    key: 'HEAT',
    name: 'Heat pump pilot',
    summary: 'A twelve-home pilot that reads heat pumps as well as meters. Scoping starts now.',
    leadId: 'abel',
    memberIds: ['abel', 'ines', 'priya', 'daniyar'],
    components: [
      area('heat-hardware', 'Hardware'),
      area('heat-app', 'App'),
      area('heat-data', 'Data'),
    ],
  },
]

/** How long ago each project began, in days. The newest has no issues yet. */
export const PROJECT_AGE_DAYS: Record<string, number> = {
  mobile: 410,
  platform: 520,
  web: 365,
  design: 240,
  heat: 3,
}
