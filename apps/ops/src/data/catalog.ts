import type { CodeChange, ConfigChange, Person, Service } from './types'

/** What does not change: the company, its people, its services and what a release can hold. */

export const PRODUCT = {
  name: 'Nightjar',
  company: 'Parcelwise',
  tagline: 'Every service, deploy and incident at Parcelwise, on one console.',
} as const

export const PEOPLE: readonly Person[] = [
  { id: 'imani', name: 'Imani Okoro', title: 'SRE lead', account: true },
  { id: 'tomasz', name: 'Tomasz Wieczorek', title: 'Platform engineer', account: true },
  { id: 'leilani', name: 'Leilani Kahale', title: 'Backend engineer, on call', account: true },
  { id: 'devika', name: 'Devika Raman', title: 'Backend engineer', account: false },
  { id: 'bashir', name: 'Bashir Haddad', title: 'Data engineer', account: false },
  { id: 'sofia', name: 'Sofia Lindqvist', title: 'Staff engineer', account: false },
  { id: 'ci', name: 'Release robot', title: 'Continuous delivery', account: false },
]

export const SERVICES: readonly Service[] = [
  {
    id: 'gateway',
    name: 'api-gateway',
    summary: 'Terminates TLS, checks tokens and routes every public request.',
    team: 'Platform',
    tier: 'critical',
    language: 'Go',
    repository: 'parcelwise/api-gateway',
    rps: 1840,
    latency: 14,
    errorRate: 0.0012,
    instances: 8,
    firstVersion: [4, 18, 0],
  },
  {
    id: 'auth',
    name: 'auth',
    summary: 'Signs in shippers and couriers and issues their session tokens.',
    team: 'Identity',
    tier: 'critical',
    language: 'Go',
    repository: 'parcelwise/auth',
    rps: 310,
    latency: 38,
    errorRate: 0.0021,
    instances: 4,
    firstVersion: [3, 7, 2],
  },
  {
    id: 'tracking',
    name: 'tracking',
    summary: 'Holds each parcel’s scan events and answers “where is it?”.',
    team: 'Parcels',
    tier: 'critical',
    language: 'Kotlin',
    repository: 'parcelwise/tracking',
    rps: 920,
    latency: 46,
    errorRate: 0.0018,
    instances: 6,
    firstVersion: [7, 2, 0],
  },
  {
    id: 'labels',
    name: 'labels',
    summary: 'Renders shipping labels and customs forms as PDF and ZPL.',
    team: 'Parcels',
    tier: 'standard',
    language: 'TypeScript',
    repository: 'parcelwise/labels',
    rps: 140,
    latency: 210,
    errorRate: 0.0034,
    instances: 4,
    firstVersion: [3, 9, 1],
  },
  {
    id: 'rates',
    name: 'rates',
    summary: 'Quotes a price for a parcel from every carrier’s rate card.',
    team: 'Pricing',
    tier: 'critical',
    language: 'TypeScript',
    repository: 'parcelwise/rates',
    rps: 460,
    latency: 88,
    errorRate: 0.0026,
    instances: 5,
    firstVersion: [2, 37, 0],
  },
  {
    id: 'notifications',
    name: 'notifications',
    summary: 'Sends delivery emails, texts and push messages.',
    team: 'Messaging',
    tier: 'standard',
    language: 'Python',
    repository: 'parcelwise/notifications',
    rps: 260,
    latency: 62,
    errorRate: 0.0041,
    instances: 3,
    firstVersion: [5, 1, 4],
  },
  {
    id: 'webhooks',
    name: 'webhooks',
    summary: 'Delivers tracking events to shippers’ own endpoints, with retries.',
    team: 'Messaging',
    tier: 'standard',
    language: 'Go',
    repository: 'parcelwise/webhooks',
    rps: 380,
    latency: 120,
    errorRate: 0.0058,
    instances: 4,
    firstVersion: [1, 22, 0],
  },
  {
    id: 'billing',
    name: 'billing',
    summary: 'Meters shipments and writes each shipper’s monthly invoice.',
    team: 'Pricing',
    tier: 'standard',
    language: 'Kotlin',
    repository: 'parcelwise/billing',
    rps: 54,
    latency: 96,
    errorRate: 0.0015,
    instances: 3,
    firstVersion: [6, 4, 0],
  },
  {
    id: 'search',
    name: 'search',
    summary: 'Finds a parcel by reference, name, postcode or phone number.',
    team: 'Parcels',
    tier: 'standard',
    language: 'Rust',
    repository: 'parcelwise/search',
    rps: 210,
    latency: 31,
    errorRate: 0.0009,
    instances: 3,
    firstVersion: [0, 48, 0],
  },
  {
    id: 'geocoder',
    name: 'geocoder',
    summary: 'Turns an address into coordinates and a delivery zone.',
    team: 'Routing',
    tier: 'standard',
    language: 'Rust',
    repository: 'parcelwise/geocoder',
    rps: 330,
    latency: 24,
    errorRate: 0.0011,
    instances: 3,
    firstVersion: [1, 14, 3],
  },
  {
    id: 'ingest',
    name: 'scan-ingest',
    summary: 'Takes scan events from depots and couriers’ handhelds off the queue.',
    team: 'Routing',
    tier: 'critical',
    language: 'Go',
    repository: 'parcelwise/scan-ingest',
    rps: 1260,
    latency: 9,
    errorRate: 0.0007,
    instances: 6,
    firstVersion: [2, 5, 1],
  },
  {
    id: 'scheduler',
    name: 'scheduler',
    summary: 'Runs the nightly manifests, invoice runs and data exports.',
    team: 'Platform',
    tier: 'internal',
    language: 'Python',
    repository: 'parcelwise/scheduler',
    rps: 12,
    latency: 140,
    errorRate: 0.0031,
    instances: 2,
    firstVersion: [1, 9, 0],
  },
]

export const ZONES = ['eu-west-1a', 'eu-west-1b', 'eu-west-1c'] as const

export const CHANNELS = [
  { value: 'pager', label: 'Page the engineer on call' },
  { value: 'chat', label: 'Post in #platform-alerts' },
  { value: 'email', label: 'Email the owning team' },
] as const

export const SCOPES = [
  { value: 'deploys:write', label: 'Start and roll back deploys' },
  { value: 'deploys:read', label: 'Read deploys' },
  { value: 'metrics:read', label: 'Read metrics and logs' },
  { value: 'incidents:write', label: 'Declare and update incidents' },
  { value: 'alerts:write', label: 'Change alert rules' },
] as const

/** What a release changes, as a template. `{service}` is the service's name. */
export interface ReleaseTemplate {
  message: string
  config: readonly ConfigChange[]
  code: CodeChange
}

const ts = (lines: readonly string[]) => lines.join('\n')

export const RELEASE_TEMPLATES: readonly ReleaseTemplate[] = [
  {
    message: 'Retry idempotent upstream calls once on a connection reset',
    config: [{ path: ['env', 'UPSTREAM_RETRIES'], value: 1 }],
    code: {
      file: 'src/upstream/client.ts',
      before: ts([
        'export async function call(request: UpstreamRequest): Promise<UpstreamResponse> {',
        '  const response = await transport.send(request)',
        '  return decode(response)',
        '}',
      ]),
      after: ts([
        'export async function call(request: UpstreamRequest): Promise<UpstreamResponse> {',
        '  try {',
        '    return decode(await transport.send(request))',
        '  } catch (error) {',
        '    if (!request.idempotent || !isConnectionReset(error)) throw error',
        '    metrics.count("upstream.retry", { route: request.route })',
        '    return decode(await transport.send(request))',
        '  }',
        '}',
      ]),
    },
  },
  {
    message: 'Raise the connection pool to match the new database tier',
    config: [
      { path: ['env', 'DB_POOL_SIZE'], value: 40 },
      { path: ['resources', 'memory'], value: '768Mi' },
    ],
    code: {
      file: 'src/db/pool.ts',
      before: ts([
        'export const pool = createPool({',
        '  max: Number(env.DB_POOL_SIZE ?? 20),',
        '  idleTimeoutMs: 30_000,',
        '})',
      ]),
      after: ts([
        'export const pool = createPool({',
        '  max: Number(env.DB_POOL_SIZE ?? 20),',
        '  idleTimeoutMs: 30_000,',
        '  // A connection that waits this long means the pool is too small, not the query slow.',
        '  acquireTimeoutMs: 2_000,',
        '})',
      ]),
    },
  },
  {
    message: 'Log the request id on every line a handler writes',
    config: [{ path: ['env', 'LOG_FORMAT'], value: 'json' }],
    code: {
      file: 'src/http/context.ts',
      before: ts([
        'export function handle(request: Request, next: Handler) {',
        '  return next(request)',
        '}',
      ]),
      after: ts([
        'export function handle(request: Request, next: Handler) {',
        '  const requestId = request.headers.get("x-request-id") ?? newRequestId()',
        '  return withLogFields({ requestId }, () => next(request))',
        '}',
      ]),
    },
  },
  {
    message: 'Cache carrier lookups for five minutes',
    config: [
      { path: ['env', 'CACHE_TTL_SECONDS'], value: 300 },
      { path: ['featureFlags', 'carrierCache'], value: true },
    ],
    code: {
      file: 'src/carriers/lookup.ts',
      before: ts([
        'export function carrierFor(code: string): Promise<Carrier> {',
        '  return registry.fetch(code)',
        '}',
      ]),
      after: ts([
        'const cache = new TtlCache<string, Carrier>(Number(env.CACHE_TTL_SECONDS) * 1000)',
        '',
        'export function carrierFor(code: string): Promise<Carrier> {',
        '  return cache.getOrLoad(code, () => registry.fetch(code))',
        '}',
      ]),
    },
  },
  {
    message: 'Scale out ahead of the peak-season forecast',
    config: [
      { path: ['replicas'], value: 6 },
      { path: ['autoscaling', 'maxReplicas'], value: 14 },
    ],
    code: {
      file: 'deploy/values.yaml',
      before: ts(['autoscaling:', '  targetCpuPercent: 70', '  maxReplicas: 10']),
      after: ts(['autoscaling:', '  targetCpuPercent: 65', '  maxReplicas: 14']),
    },
  },
  {
    message: 'Reject payloads over 1 MB before parsing them',
    config: [{ path: ['limits', 'maxBodyBytes'], value: 1048576 }],
    code: {
      file: 'src/http/body.ts',
      before: ts([
        'export async function readJson(request: Request) {',
        '  return JSON.parse(await request.text())',
        '}',
      ]),
      after: ts([
        'export async function readJson(request: Request) {',
        '  const length = Number(request.headers.get("content-length") ?? 0)',
        '  if (length > limits.maxBodyBytes) throw new PayloadTooLarge(length)',
        '  return JSON.parse(await request.text())',
        '}',
      ]),
    },
  },
  {
    message: 'Turn on the new address parser for ten percent of requests',
    config: [
      { path: ['featureFlags', 'addressParserV2'], value: true },
      { path: ['env', 'ADDRESS_PARSER_V2_PERCENT'], value: 10 },
    ],
    code: {
      file: 'src/address/parse.ts',
      before: ts([
        'export function parseAddress(input: string): Address {',
        '  return legacyParse(input)',
        '}',
      ]),
      after: ts([
        'export function parseAddress(input: string, requestId: string): Address {',
        '  if (flags.addressParserV2 && inRollout(requestId, env.ADDRESS_PARSER_V2_PERCENT)) {',
        '    return parseV2(input)',
        '  }',
        '  return legacyParse(input)',
        '}',
      ]),
    },
  },
  {
    message: 'Drain in-flight requests for twenty seconds on shutdown',
    config: [{ path: ['env', 'SHUTDOWN_GRACE_SECONDS'], value: 20 }],
    code: {
      file: 'src/server.ts',
      before: ts(['process.on("SIGTERM", () => {', '  server.close()', '})']),
      after: ts([
        'process.on("SIGTERM", async () => {',
        '  readiness.fail()',
        '  await server.drain({ graceMs: Number(env.SHUTDOWN_GRACE_SECONDS) * 1000 })',
        '  server.close()',
        '})',
      ]),
    },
  },
  {
    message: 'Tighten the upstream timeout from five seconds to two',
    config: [{ path: ['env', 'UPSTREAM_TIMEOUT_MS'], value: 2000 }],
    code: {
      file: 'src/upstream/timeouts.ts',
      before: ts(['export const UPSTREAM_TIMEOUT_MS = 5_000']),
      after: ts([
        '// Two seconds is past the upstream’s p99.9. A caller that waits longer has already given up.',
        'export const UPSTREAM_TIMEOUT_MS = Number(env.UPSTREAM_TIMEOUT_MS ?? 2_000)',
      ]),
    },
  },
  {
    message: 'Bump the base image for the March security patches',
    config: [{ path: ['baseImage'], value: 'distroless/base:2026.03' }],
    code: {
      file: 'Dockerfile',
      before: ts([
        'FROM gcr.parcelwise.example/distroless/base:2026.01',
        'COPY --from=build /app /app',
      ]),
      after: ts([
        'FROM gcr.parcelwise.example/distroless/base:2026.03',
        'COPY --from=build /app /app',
      ]),
    },
  },
  {
    message: 'Count rate-limited requests by shipper',
    config: [{ path: ['limits', 'requestsPerMinute'], value: 900 }],
    code: {
      file: 'src/limits/limiter.ts',
      before: ts(['if (!bucket.take()) {', '  return tooManyRequests()', '}']),
      after: ts([
        'if (!bucket.take()) {',
        '  metrics.count("ratelimit.rejected", { shipper: request.shipperId })',
        '  return tooManyRequests({ retryAfterSeconds: bucket.secondsUntilRefill() })',
        '}',
      ]),
    },
  },
  {
    message: 'Read replicas answer list queries',
    config: [
      { path: ['env', 'DB_READ_REPLICA'], value: true },
      { path: ['env', 'DB_POOL_SIZE'], value: 30 },
    ],
    code: {
      file: 'src/db/route.ts',
      before: ts(['export const forQuery = (_query: Query) => primary']),
      after: ts([
        'export const forQuery = (query: Query) =>',
        '  query.readOnly && !query.inTransaction ? replica : primary',
      ]),
    },
  },
]

/** The release of `rates` that carries the seeded fault, and the code that explains it. */
export const FAULTY_RELEASE: ReleaseTemplate = {
  message: 'Read the currency table from the pricing cache',
  config: [
    { path: ['featureFlags', 'pricingCache'], value: true },
    { path: ['env', 'CURRENCY_SOURCE'], value: 'pricing-cache' },
  ],
  code: {
    file: 'src/quote/currency.ts',
    before: ts([
      'export async function convert(amount: Money, to: CurrencyCode): Promise<Money> {',
      '  const table = await carrierApi.currencyTable()',
      '  const rate = table[to] ?? table.EUR',
      '  return { amount: amount.amount * rate, currency: to }',
      '}',
    ]),
    after: ts([
      'export async function convert(amount: Money, to: CurrencyCode): Promise<Money> {',
      '  const table = await pricingCache.get("currency-table")',
      '  const rate = table[to]',
      '  if (rate === undefined) throw new QuoteError(`currency table missing ${to}`)',
      '  return { amount: amount.amount * rate, currency: to }',
      '}',
    ]),
  },
}
