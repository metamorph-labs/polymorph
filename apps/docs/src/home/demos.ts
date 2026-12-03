/**
 * The demo applications the landing page shows, one entry for each app under `apps/` that is a
 * product of its own.
 *
 * `system` is the system the app opens in, from its `theme.config.ts`, and `palette` is that
 * system's own. `demos.test.ts` holds both to their sources, and holds the list to the apps that
 * exist. `image` is a picture of one of the app's screens after sign-in, in `public/demos/`.
 */
export interface Demo {
  /** The app's directory under `apps/`. */
  app: string
  /** The product's name, as the app's own title has it. */
  name: string
  /** What kind of product it is, in a few words. */
  kind: string
  /** What a person does in it, in one sentence. */
  purpose: string
  system: string
  palette: string
  image: string
  /** What the picture shows, for a reader who cannot see it. */
  alt: string
}

export const DEMOS: readonly Demo[] = [
  {
    app: 'ops',
    name: 'Nightjar',
    kind: 'Operations console',
    purpose: 'Watch services, deploys and incidents through the night shift.',
    system: 'terminal',
    palette: 'petrol',
    image: '/demos/ops.jpg',
    alt: 'A dark, dense console with service health figures, a traffic chart and a table of services.',
  },
  {
    app: 'studio',
    name: 'Fernlight',
    kind: 'Media studio',
    purpose: 'Keep a picture library and plan the next episode of a show.',
    system: 'pop',
    palette: 'orchid',
    image: '/demos/studio.jpg',
    alt: 'A soft pink picture library: search and filters above a grid of patterned pictures.',
  },
  {
    app: 'wiki',
    name: 'Brindle',
    kind: 'Team wiki',
    purpose: 'Write things down, follow pages and answer comment threads.',
    system: 'journal',
    palette: 'umber',
    image: '/demos/wiki.jpg',
    alt: 'A warm paper-toned wiki page: a runbook with headings, commands and a list of its sections.',
  },
  {
    app: 'analytics',
    name: 'Tidemark',
    kind: 'Product analytics',
    purpose: 'Read sign-ups, activation and revenue, and build a report from them.',
    system: 'flint',
    palette: 'cobalt',
    image: '/demos/analytics.jpg',
    alt: 'A blue-tinted analytics overview with four headline figures, a trend chart and goals.',
  },
  {
    app: 'scheduler',
    name: 'Linden Desk',
    kind: 'Clinic front desk',
    purpose: 'Run the day’s diary, the waiting room and the rota for a group of clinics.',
    system: 'dew',
    palette: 'verdigris',
    image: '/demos/scheduler.jpg',
    alt: 'A calm teal front-desk page with the day’s visit counts and each practitioner’s appointments.',
  },
  {
    app: 'landing',
    name: 'Fennel',
    kind: 'Marketing site',
    purpose: 'Sell an invoicing product: features, prices, stories and a sign-up.',
    system: 'press',
    palette: 'carmine',
    image: '/demos/landing.jpg',
    alt: 'A marketing page with a large serif headline in a sharp, printed style and a product preview.',
  },
  {
    app: 'research',
    name: 'Understory',
    kind: 'AI research workspace',
    purpose: 'Gather sources for a project and work through them in a conversation.',
    system: 'pebble',
    palette: 'azure',
    image: '/demos/research.jpg',
    alt: 'A research conversation: an answer drawn from sources, a request the assistant asked leave to send, and the box to ask more.',
  },
  {
    app: 'mail',
    name: 'Sorrel',
    kind: 'Mail client',
    purpose: 'Read, label, snooze and answer a busy inbox from the keyboard.',
    system: 'desktop',
    palette: 'azure',
    image: '/demos/mail.jpg',
    alt: 'A mail client with a folder list, an inbox of conversations and one conversation open beside it.',
  },
  {
    app: 'sales',
    name: 'Plumbline',
    kind: 'Sales dashboard',
    purpose: 'Follow revenue against target, work the pipeline and call the quarter’s forecast.',
    system: 'harbor',
    palette: 'ember',
    image: '/demos/sales.jpg',
    alt: 'A sales overview with four figures, a chart of revenue against target and a list of deals that need attention.',
  },
  {
    app: 'tracker',
    name: 'Cairn',
    kind: 'Issue tracker',
    purpose: 'Plan a cycle, triage issues and move work across a board.',
    system: 'pastel',
    palette: 'amethyst',
    image: '/demos/tracker.jpg',
    alt: 'An issue tracker’s board in soft violet: four columns of issue cards by status.',
  },
  {
    app: 'sales',
    name: 'Plumbline',
    kind: 'Sales dashboard',
    purpose: 'Follow revenue against target, work the pipeline and read the forecast.',
    system: 'pastel',
    palette: 'amethyst',
    image: '/demos/sales.jpg',
    alt: 'A sales overview with four headline figures, a revenue chart against target and deals that need attention.',
  },
  {
    app: 'trips',
    name: 'Outbound',
    kind: 'Trip planner',
    purpose: 'Find a place to stay, plan the trip and ask an assistant along the way.',
    system: 'plain',
    palette: 'neutral',
    image: '/demos/trips.jpg',
    alt: 'A black-and-white trip planner with search filters above illustrated cards of places to stay.',
  },
]
