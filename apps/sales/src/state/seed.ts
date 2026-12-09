import {
  ACCOUNT_NAMES,
  ACTIVITY_TEXTS,
  CONTACT_TITLES,
  FIRST_NAMES,
  INDUSTRIES,
  LAST_NAMES,
  NEXT_STEPS,
  PEOPLE,
  PRODUCTS,
} from '../data/catalog'
import {
  ACTIVITY_KINDS,
  LOST_REASONS,
  OPEN_STAGES,
  REGIONS,
  SOURCES,
  type Account,
  type Activity,
  type Contact,
  type Day,
  type Deal,
  type Forecast,
  type OpenStage,
  type Person,
  type StageChange,
} from '../data/types'
import { dayOfMs } from '../logic/days'
import { quarterOf } from '../logic/period'
import { random, type Random } from '../logic/random'
import { DEFAULT_SETTINGS, STATE_VERSION, type AppState } from './state'

/** How far back the seeded deals begin, in days. */
const HISTORY_DAYS = 545

/** The two deals the product's own notes name. Their ids never change. */
export const SHOWCASE_DEAL_ID = 'd-1001'
export const FAILING_DEAL_ID = 'd-1002'

const pick = <Item>(rng: Random, items: readonly Item[]): Item =>
  items[rng.between(0, items.length - 1)] as Item

const emailOf = (name: string, account: string): string => {
  const plain = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[^a-zA-Z ]/g, '')
      .toLowerCase()
  const [first = '', last = ''] = plain(name).split(' ')
  return `${first}.${last}@${plain(account).split(' ').slice(0, 2).join('')}.example`
}

/** The share of a deal's cycle at which it enters each open stage. */
const ENTERS: readonly number[] = [0, 0.2, 0.45, 0.75]

function historyTo(created: Day, cycle: number, stage: OpenStage, until: Day): StageChange[] {
  const reached = OPEN_STAGES.indexOf(stage)
  return OPEN_STAGES.slice(0, reached + 1).map((name, index) => ({
    stage: name,
    day: Math.min(until, created + Math.round(cycle * (ENTERS[index] ?? 0))),
  }))
}

/** The stream of numbers the seeded deals are drawn from. */
const STREAM = 'plumbline:14'

/**
 * The demo's data, made from a moment and a fixed stream of numbers. Every date is set from
 * today, so the same deals stand at the same distance from today on every load: the open ones
 * close in the weeks ahead and the closed ones reach back a year and a half.
 */
export function seedState(now: number, stream = STREAM): AppState {
  const today = dayOfMs(now)
  const rng = random(stream)
  const reps = PEOPLE.filter((person) => person.role === 'rep')

  const accounts: Account[] = []
  const contacts: Contact[] = []
  for (const region of REGIONS) {
    const owners = reps.filter((rep) => rep.region === region)
    ACCOUNT_NAMES[region].forEach(([name, city], index) => {
      const id = `a-${String(accounts.length + 1).padStart(2, '0')}`
      accounts.push({
        id,
        name,
        industry: pick(rng, INDUSTRIES),
        region,
        city,
        employees: rng.between(4, 90) * 25,
        ownerId: (owners[index % owners.length] as Person).id,
        since: today - rng.between(200, 1500),
      })
      const count = rng.between(2, 4)
      for (let made = 0; made < count; made += 1) {
        const person = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`
        contacts.push({
          id: `c-${contacts.length + 1}`,
          accountId: id,
          name: person,
          title: CONTACT_TITLES[(index + made * 3) % CONTACT_TITLES.length] as string,
          email: emailOf(person, name),
        })
      }
    })
  }
  const contactsOf = (accountId: string) =>
    contacts.filter((contact) => contact.accountId === accountId)

  const deals: Deal[] = []
  const activities: Activity[] = []
  const log = (deal: Deal, from: Day, to: Day, count: number, last: Day | null) => {
    const people = contactsOf(deal.accountId)
    const days = Array.from({ length: count }, () => rng.between(from, Math.max(from, to)))
    if (last !== null) days.push(Math.max(from, last))
    days.sort((one, other) => one - other)
    for (const day of days) {
      const kind = pick(rng, ACTIVITY_KINDS)
      const contact = pick(rng, people)
      activities.push({
        id: `v-${activities.length + 1}`,
        dealId: deal.id,
        day,
        kind,
        text: pick(rng, ACTIVITY_TEXTS[kind]).replace('{name}', contact.name.split(' ')[0] ?? ''),
        byId: deal.ownerId,
      })
    }
  }

  // An account's deals take the products in turn, so no two of its deals share a name.
  const named = new Map<string, number>()
  const nameFor = (account: string): string => {
    const made = named.get(account) ?? 0
    named.set(account, made + 1)
    const round = Math.floor(made / PRODUCTS.length)
    const product = PRODUCTS[(made + account.length) % PRODUCTS.length] as string
    return `${account}: ${product}${round === 0 ? '' : `, round ${round + 1}`}`
  }

  reps.forEach((rep, repIndex) => {
    const mine = accounts.filter((account) => account.ownerId === rep.id)
    const skill = 0.3 + ((repIndex * 7) % 8) * 0.028
    const count = 68 + rng.between(0, 8)
    for (let made = 0; made < count; made += 1) {
      const account = pick(rng, mine)
      const value = Math.round((6_000 * 2 ** (rng.next() * 3.7)) / 500) * 500
      const created = today - rng.between(2, HISTORY_DAYS)
      const cycle = 20 + rng.between(0, 40) + Math.round(value / 1200)
      const planned = created + cycle
      const people = contactsOf(account.id)
      const base = {
        id: `d-${1003 + deals.length}`,
        name: nameFor(account.name),
        accountId: account.id,
        ownerId: rep.id,
        value,
        created,
        source: SOURCES[rng.weighted([5, 4, 2, 2, 1])] ?? 'inbound',
        contactIds: people.slice(0, rng.between(1, 2)).map((contact) => contact.id),
      }
      let deal: Deal
      if (planned < today && !(created > today - 150 && rng.chance(0.12))) {
        if (rng.chance(skill)) {
          deal = {
            ...base,
            stage: 'won',
            forecast: 'commit',
            close: planned,
            nextStep: '',
            nextStepDay: null,
            lostReason: null,
            history: [
              ...historyTo(created, cycle, 'negotiation', planned),
              { stage: 'won', day: planned },
            ],
          }
        } else {
          const at = rng.weighted([3, 4, 3, 2])
          const share = (ENTERS[at] ?? 0) + rng.next() * 0.2 + 0.05
          const close = created + Math.max(1, Math.round(cycle * share))
          deal = {
            ...base,
            stage: 'lost',
            forecast: 'pipeline',
            close,
            nextStep: '',
            nextStepDay: null,
            lostReason: pick(rng, LOST_REASONS),
            history: [
              ...historyTo(created, cycle, OPEN_STAGES[at] ?? 'lead', close),
              { stage: 'lost', day: close },
            ],
          }
        }
        log(deal, created, deal.close, rng.between(1, 5), null)
      } else {
        const overdue = planned < today
        const progress = overdue ? 0.9 : (today - created) / cycle
        const stage: OpenStage =
          progress < 0.2
            ? 'lead'
            : progress < 0.45
              ? 'qualified'
              : progress < 0.75
                ? 'proposal'
                : 'negotiation'
        const forecast: Forecast =
          stage === 'negotiation'
            ? rng.chance(0.4)
              ? 'commit'
              : 'best'
            : stage === 'proposal'
              ? rng.chance(0.5)
                ? 'best'
                : 'pipeline'
              : 'pipeline'
        deal = {
          ...base,
          stage,
          forecast,
          close: overdue ? today - rng.between(1, 18) : planned,
          nextStep: pick(rng, NEXT_STEPS),
          nextStepDay: today + (rng.chance(0.14) ? rng.between(-3, 0) : rng.between(1, 12)),
          lostReason: null,
          history: historyTo(created, cycle, stage, today),
        }
        const last = rng.chance(0.85) ? today - rng.between(0, 11) : today - rng.between(16, 40)
        log(deal, created, today, rng.between(1, 4), last)
      }
      deals.push(deal)
    }
  })

  // The deal the first-minute path wins: a large one closing today, with its next step due.
  const fjordline = accounts.find((account) => account.name === 'Fjordline Cargo') as Account
  const showcase: Deal = {
    id: SHOWCASE_DEAL_ID,
    name: 'Fjordline Cargo: Network rollout',
    accountId: fjordline.id,
    ownerId: 'tobias',
    value: 184_000,
    stage: 'negotiation',
    forecast: 'commit',
    created: today - 74,
    close: today,
    source: 'referral',
    nextStep: 'Collect the signed order form',
    nextStepDay: today,
    contactIds: contactsOf(fjordline.id)
      .slice(0, 2)
      .map((contact) => contact.id),
    lostReason: null,
    history: [
      { stage: 'lead', day: today - 74 },
      { stage: 'qualified', day: today - 61 },
      { stage: 'proposal', day: today - 38 },
      { stage: 'negotiation', day: today - 12 },
    ],
  }
  fjordline.ownerId = 'tobias'
  // The deal whose activity fails to load once, so the error state can be seen.
  const ostrander = accounts.find((account) => account.name === 'Ostrander Mills') as Account
  const failing: Deal = {
    id: FAILING_DEAL_ID,
    name: 'Ostrander Mills: Fleet rollout',
    accountId: ostrander.id,
    ownerId: ostrander.ownerId,
    value: 96_000,
    stage: 'proposal',
    forecast: 'best',
    created: today - 41,
    close: today + 23,
    source: 'outbound',
    nextStep: 'Walk the dispatch team through the pilot',
    nextStepDay: today + 3,
    contactIds: contactsOf(ostrander.id)
      .slice(0, 1)
      .map((contact) => contact.id),
    lostReason: null,
    history: [
      { stage: 'lead', day: today - 41 },
      { stage: 'qualified', day: today - 30 },
      { stage: 'proposal', day: today - 9 },
    ],
  }
  deals.unshift(showcase, failing)
  log(showcase, showcase.created, today - 2, 5, today - 1)
  log(failing, failing.created, today - 3, 3, today - 2)

  // A quota a little above what each rep closed in a quarter over the last four whole quarters.
  const thisQuarter = quarterOf(today, DEFAULT_SETTINGS.fiscalStart)
  const from = quarterOf(thisQuarter.start - 280, DEFAULT_SETTINGS.fiscalStart).start
  const people = PEOPLE.map((person) => {
    if (person.role !== 'rep') return { ...person }
    const closed = deals
      .filter(
        (deal) =>
          deal.ownerId === person.id &&
          deal.stage === 'won' &&
          deal.close >= from &&
          deal.close < thisQuarter.start,
      )
      .reduce((sum, deal) => sum + deal.value, 0)
    const quota = Math.max(
      150_000,
      Math.round(((closed / 4) * (0.95 + rng.next() * 0.15)) / 5000) * 5000,
    )
    return { ...person, quota }
  })

  return {
    version: STATE_VERSION,
    seededAt: now,
    accountId: null,
    people,
    accounts,
    contacts,
    deals,
    activities,
    serial: 0,
    settings: DEFAULT_SETTINGS,
    period: { preset: 'quarter', custom: null, compare: true },
    pipeline: {
      view: 'board',
      query: '',
      ownerId: null,
      region: null,
      closing: 'any',
      health: 'any',
    },
    forecast: 'this',
  }
}
