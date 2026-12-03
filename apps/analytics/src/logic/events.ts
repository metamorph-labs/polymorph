import {
  CHANNELS,
  COUNTRIES,
  DEVICES,
  FEATURES,
  LAUNCH_CHANNEL,
  NAME_FIRST,
  NAME_SECOND,
  PLANS,
} from '../data/catalog'
import type { Account, Dataset, Event } from '../data/types'
import { random, type Random } from './random'
import { DAY_MINUTES, weekdayOf } from './time'

/**
 * The seeded event stream: two years of Ferrule's accounts and what they did, ending the day
 * before `seedDay`. The same seed day gives the same stream, so nothing is stored but the day.
 *
 * The stream has a shape a growth team would recognise. Sign-ups grow over the two years, fall at
 * weekends, dip in summer and at the year's end, and triple for five days at the launch. For one
 * week, the outage, fewer accounts finish setting up, the ones that have use the product less,
 * and more paying accounts leave.
 */

export const DAYS = 730
const LAUNCH_AGO = 150
const LAUNCH_DAYS = 5
const OUTAGE_AGO = 60
const OUTAGE_DAYS = 7

const SIGNUP = 0
const ACTIVATE = 1
const FEATURE = 2
const UPGRADE = 3
const DOWNGRADE = 4
const CHURN = 5

const WEEKDAY_WEIGHT = [0.45, 1.15, 1.25, 1.2, 1.1, 0.95, 0.5]
const CHANNEL_ACTIVATION = [0.66, 0.5, 0.74, 0.68, 0.62, 0.44, 0.52]
const CHANNEL_WEIGHTS = CHANNELS.map((channel) => channel.weight)
const COUNTRY_WEIGHTS = COUNTRIES.map((country) => country.weight)
const DEVICE_WEIGHTS = DEVICES.map((device) => device.weight)
const SIGNUP_PLAN_WEIGHTS = [72, 19, 7, 2]
const SEAT_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 40, 60, 90, 140, 220]

/** How a plan uses the features: the larger plans lean on automations, integrations and the API. */
const FEATURE_WEIGHTS: readonly (readonly number[])[] = [
  [44, 34, 6, 8, 6, 2],
  [36, 28, 12, 12, 9, 3],
  [28, 20, 18, 14, 13, 7],
  [22, 14, 20, 16, 16, 12],
]

/** The share of the year's mean a day of the year has: lower in high summer and at its end. */
function season(dayOfYear: number): number {
  const summer = Math.exp(-(((dayOfYear - 215) / 26) ** 2)) * 0.22
  const yearEnd = Math.exp(-(((dayOfYear - 358) / 9) ** 2)) * 0.4
  const newYear = Math.exp(-(((dayOfYear - 14) / 12) ** 2)) * 0.18
  return 1 - summer - yearEnd + newYear
}

function dayOfYear(day: number): number {
  const date = new Date(day * 86_400_000)
  return Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000)
}

function companyName(draw: Random, taken: Set<string>): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const first = NAME_FIRST[draw.between(0, NAME_FIRST.length - 1)] ?? 'Alder'
    const second = NAME_SECOND[draw.between(0, NAME_SECOND.length - 1)] ?? 'Works'
    const name =
      attempt < 8
        ? `${first} ${second}`
        : `${first} & ${NAME_FIRST[draw.between(0, NAME_FIRST.length - 1)] ?? 'Finch'} ${second}`
    if (!taken.has(name)) {
      taken.add(name)
      return name
    }
  }
  const name = `Ferrule customer ${taken.size + 1}`
  taken.add(name)
  return name
}

const priceOf = (plan: number, seats: number): number => (PLANS[plan]?.seatPrice ?? 0) * seats

/** Builds the stream that ends the day before `seedDay`. */
export function generate(seedDay: number): Dataset {
  const draw = random('tidemark')
  const lastDay = seedDay - 1
  const firstDay = lastDay - DAYS + 1
  const launchDay = seedDay - LAUNCH_AGO
  const outageDay = seedDay - OUTAGE_AGO
  const inOutage = (day: number) => day >= outageDay && day < outageDay + OUTAGE_DAYS
  const inLaunch = (day: number) => day >= launchDay && day < launchDay + LAUNCH_DAYS

  const accounts: Account[] = []
  const events: Event[] = []
  const names = new Set<string>()

  const push = (
    account: Account,
    minute: number,
    type: number,
    feature: number,
    device: number,
    amount = 0,
    fromPlan = account.plan,
    prev = account.mrr,
  ) => {
    events.push({
      t: minute,
      a: account.index,
      type,
      plan: account.plan,
      device,
      feature,
      amount,
      fromPlan,
      prev,
    })
  }

  /** A minute of a day, mostly in working hours. */
  const minuteIn = (day: number) => {
    const hour = draw.chance(0.8) ? draw.between(7, 19) : draw.between(0, 23)
    return day * DAY_MINUTES + hour * 60 + draw.between(0, 59)
  }

  for (let day = firstDay; day <= lastDay; day += 1) {
    const age = (day - firstDay) / DAYS
    const growth = 1.6 + age * age * 5.4 + age * 1.4
    const mean =
      growth *
      (WEEKDAY_WEIGHT[weekdayOf(day)] ?? 1) *
      season(dayOfYear(day)) *
      (inLaunch(day) ? 3.1 : 1)
    const count = draw.around(mean)

    for (let nth = 0; nth < count; nth += 1) {
      const fromLaunch = inLaunch(day) && draw.chance(0.6)
      const channel = fromLaunch ? LAUNCH_CHANNEL : draw.weighted(CHANNEL_WEIGHTS)
      const device = draw.weighted(DEVICE_WEIGHTS)
      const plan = draw.weighted(SIGNUP_PLAN_WEIGHTS)
      const seats =
        SEAT_STEPS[
          Math.min(SEAT_STEPS.length - 1, Math.floor(draw.next() ** 2.4 * SEAT_STEPS.length))
        ] ?? 1
      const account: Account = {
        index: accounts.length,
        id: `a-${1001 + accounts.length}`,
        name: companyName(draw, names),
        country: draw.weighted(COUNTRY_WEIGHTS),
        channel,
        device,
        seats: plan === 0 ? Math.min(seats, 10) : Math.max(seats, 2),
        signupMinute: minuteIn(day),
        activatedMinute: null,
        plan,
        mrr: 0,
        churned: false,
      }
      accounts.push(account)
      account.mrr = priceOf(plan, account.seats)
      push(account, account.signupMinute, SIGNUP, -1, device, account.mrr, 0, 0)
      live(account, day)
    }
  }

  /** Everything an account does after it signs up. */
  function live(account: Account, signupDay: number) {
    const activation =
      (CHANNEL_ACTIVATION[account.channel] ?? 0.6) *
      (account.plan > 0 ? 1.25 : 1) *
      (inOutage(signupDay) ? 0.45 : 1)
    if (!draw.chance(Math.min(0.97, activation))) return
    const activatedDay = signupDay + Math.floor(draw.next() ** 2 * 7)
    if (activatedDay > lastDay) return
    account.activatedMinute = Math.max(account.signupMinute + 9, minuteIn(activatedDay))
    push(account, account.activatedMinute, ACTIVATE, -1, account.device)

    // How keen the account is: the share of days it opens the product. Most are light users.
    const keen = 0.03 + draw.next() ** 2.8 * 0.6
    // A free account drifts away after a while. A paying one stays until it cancels.
    let quietAfter =
      account.plan === 0 ? activatedDay + 20 + Math.floor(draw.next() ** 1.6 * 420) : Infinity
    let upgradeDay =
      account.plan < 3 && draw.chance(account.plan === 0 ? 0.2 + keen * 0.4 : 0.3)
        ? activatedDay + draw.between(5, 80)
        : Infinity

    for (let day = activatedDay; day <= lastDay; day += 1) {
      if (day > quietAfter) return
      const outage = inOutage(day)

      if (day === upgradeDay) {
        const before = account.mrr
        const from = account.plan
        account.plan = Math.min(3, account.plan + (draw.chance(0.25) ? 2 : 1))
        if (draw.chance(0.4)) account.seats += draw.between(1, 6)
        account.mrr = priceOf(account.plan, account.seats)
        push(
          account,
          minuteIn(day),
          UPGRADE,
          -1,
          account.device,
          account.mrr - before,
          from,
          before,
        )
        quietAfter = Infinity
        upgradeDay = account.plan < 3 && draw.chance(0.35) ? day + draw.between(40, 200) : Infinity
      }

      if (account.plan > 0) {
        // A paying account leaves at a few percent a month, and four times that in the outage.
        const leave = (0.045 / 30) * (outage ? 5 : 1) * (1.4 - keen)
        if (draw.chance(leave)) {
          const before = account.mrr
          const from = account.plan
          account.mrr = 0
          account.churned = true
          push(account, minuteIn(day), CHURN, -1, account.device, -before, from, before)
          return
        }
        if (account.plan > 1 && draw.chance(0.0006)) {
          const before = account.mrr
          const from = account.plan
          account.plan -= 1
          account.mrr = priceOf(account.plan, account.seats)
          push(
            account,
            minuteIn(day),
            DOWNGRADE,
            -1,
            account.device,
            account.mrr - before,
            from,
            before,
          )
        }
      }

      const weekday = WEEKDAY_WEIGHT[weekdayOf(day)] ?? 1
      if (!draw.chance(Math.min(0.95, keen * weekday * (outage ? 0.4 : 1)))) continue
      const uses = 1 + (draw.chance(keen) ? 1 : 0) + (draw.chance(keen * 0.5) ? 1 : 0)
      for (let nth = 0; nth < uses; nth += 1) {
        const device = draw.chance(0.78) ? account.device : draw.weighted(DEVICE_WEIGHTS)
        const feature = draw.weighted(FEATURE_WEIGHTS[account.plan] ?? FEATURE_WEIGHTS[0] ?? [])
        // A use on the day an account signs up comes after the sign-up.
        push(account, Math.max(minuteIn(day), account.signupMinute + 1), FEATURE, feature, device)
      }
    }
  }

  events.sort((one, other) => one.t - other.t || one.type - other.type)
  const byAccount: Event[][] = accounts.map(() => [])
  for (const event of events) byAccount[event.a]?.push(event)

  return { accounts, events, byAccount, firstDay, lastDay, launchDay, outageDay }
}

export const TYPE = { SIGNUP, ACTIVATE, FEATURE, UPGRADE, DOWNGRADE, CHURN } as const
export { FEATURES }
