'use client'

import { useLayoutEffect, useRef } from 'react'

import { agentPress, dataFlag, Icon, memberAttr, useAgentMember } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/pricing-table.module.css'
import { Button } from '../controls/Button'
import { Link } from '../controls/Link'
import { Badge } from './Badge'
import { observeFigure } from './figure'

/**
 * A product's plans side by side on a public page
 * (`design/components/pricing-table.md`). It sits under the page's Hero. Each plan has its
 * name, its price, who it is for, what it includes and lacks, and the one action that starts
 * it.
 *
 * It is not a comparison table. A matrix of every feature against every plan
 * is a Table, whose rows a reader compares across. A PricingTable is a list of
 * offers, each read down; the plans' prices, lists and actions line up across
 * them so the eye can compare without a grid of cells. Nor is it a ChoiceCard
 * group: choosing a plan here starts something, through the plan's action, and
 * holds no value a form posts.
 *
 * Prices are strings the product has already formatted, as Stat's value is:
 * currency, the period and the tax a product states are its own decisions. A
 * price is a figure (`design/components/README.md` §14): one line that never
 * breaks inside itself, stepped down Stat's ladder where its plan is narrow.
 */

export type PricingTableHeadingLevel = 2 | 3 | 4

export interface PricingFeature {
  /** What the plan includes, in the product's words: one line. */
  label: string
  /** `false` for a line the plan lacks, drawn with a mark and read with `excludedLabel`. */
  included?: boolean
}

export interface PricingAction {
  /** The action's words: "Start free trial", "Contact sales". */
  label: string
  /** The action opens a page: it is a Link drawn as a Button. */
  href?: string
  /** The action is a command: it is a Button. Ignored when `href` is given. */
  onSelect?: () => void
}

export interface PricingPlan {
  /** Stable, unique in the table: the key, and the id an agent chooses a plan by. */
  id: string
  /** The plan's name, a heading at `headingLevel`. */
  name: string
  /** Already formatted by the product: "$29", "Free", "Custom". */
  price: string
  /** What the price is for, already formatted: "per seat per month, billed yearly". */
  period?: string
  /** Who the plan is for, in a sentence. */
  description?: string
  /** What the plan includes, in reading order, and what it lacks. */
  features?: PricingFeature[]
  /** The one action that starts the plan. */
  action?: PricingAction
  /** The plan the product recommends, at most one: drawn with an accent edge and a solid action. */
  featured?: boolean
  /** A word or two beside the name: "Most popular". The featured plan's says why it is. */
  badge?: string
  /**
   * The plan the customer is on, at most one: its badge says `currentLabel` in place of `badge`,
   * and its action is a disabled Button with the same words, whatever `action` holds.
   */
  current?: boolean
}

export interface PricingTableProps {
  /** The plans, in reading order; the featured one keeps its place. Empty renders nothing. */
  plans: PricingPlan[]
  /** The list's accessible name, such as "Plans". */
  label: string
  /** The plans' names' element: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`. Every level draws the same. */
  headingLevel?: PricingTableHeadingLevel
  /** What a screen reader hears before a line a plan lacks; default "Not included". */
  excludedLabel?: string
  /** The current plan's badge and its disabled action; default "Current plan". */
  currentLabel?: string
  /**
   * The app's router, for every action with an `href`, as on Link (`link.md` §Routing): a click
   * that would navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
}

/** The most plans drawn across: a fifth plan starts a second row of four. */
const MOST_ACROSS = 4

/** The steps a price is drawn at, largest first: Stat's value's ladder. */
const PRICE_LADDER = ['3xl', '2xl', 'xl', 'lg'] as const

/**
 * The featured plan's action is the page's primary, solid in the accent; every other plan's is
 * outlined, so the featured plan is told apart by a fill and not by colour alone.
 */
const FEATURED_LOOK = { variant: 'solid', tone: 'accent' } as const
const LOOK = { variant: 'outline', tone: 'neutral' } as const

/** The current plan's badge: a state of the customer's, apart from the product's own words. */
const CURRENT_BADGE = { variant: 'soft', tone: 'success' } as const

/** A plan a person can press: one with an action, or the current plan, whose action is disabled. */
const pressable = (plan: PricingPlan) => plan.current === true || plan.action !== undefined

export function PricingTable({
  plans,
  label,
  headingLevel = 2,
  excludedLabel = 'Not included',
  currentLabel = 'Current plan',
  onNavigate,
}: PricingTableProps) {
  // The spec's `agent` fence. A choice is a plan with an action, by the plan's own id, labelled
  // by its action's words, which are the name a person reads on the control it presses. The
  // current plan is a choice too, disabled and labelled `currentLabel`, as its Button is.
  // `choose` presses the plan's Button or Link, which the table withholds, so the routing seam,
  // `onSelect` or the browser takes it as a person's press.
  const list = useRef<HTMLUListElement>(null)
  useAgentMember({
    member: 'PricingTable',
    element: () => (plans.some(pressable) ? list.current : null),
    state: () => ({
      plans: plans
        .filter(pressable)
        .map((plan) =>
          plan.current === true
            ? { id: plan.id, label: currentLabel, disabled: true }
            : { id: plan.id, label: plan.action?.label ?? '' },
        ),
      featured: plans.find((plan) => plan.featured === true)?.id ?? null,
      current: plans.find((plan) => plan.current === true)?.id ?? null,
    }),
    actions: {
      choose: {
        argument: 'id',
        run: (id) => {
          const at = plans.findIndex((plan) => plan.id === id && plan.action !== undefined)
          if (at < 0 || plans[at]?.current === true) {
            throw new Error(`No plan a person can start has the id "${id}".`)
          }
          agentPress(list.current?.children[at]?.querySelector<HTMLElement>('a, button') ?? null)
        },
      },
    },
    withholds: () => list.current,
  })

  // Each price fitted before paint, and again when the plans, a plan's width or a web font
  // changes (`figure.ts`).
  useLayoutEffect(() => {
    const prices = Array.from(
      list.current?.querySelectorAll<HTMLElement>(`.${styles.amount}`) ?? [],
    )
    const releases = prices.map((price) => observeFigure(price, PRICE_LADDER))
    return () => {
      for (const release of releases) release()
    }
  }, [plans])

  if (plans.length === 0) return null

  const Name = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'

  return (
    // `role="list"`: WebKit drops a list's role from a `<ul>` drawn with no markers.
    <ul
      ref={list}
      className={styles.root}
      role="list"
      aria-label={label}
      data-columns={String(Math.min(plans.length, MOST_ACROSS))}
      {...memberAttr('PricingTable')}
    >
      {plans.map((plan) => {
        const featured = plan.featured === true
        const current = plan.current === true
        const features = plan.features ?? []
        return (
          <li
            key={plan.id}
            className={styles.plan}
            {...dataFlag('featured', featured)}
            {...dataFlag('current', current)}
          >
            <div className={styles.head}>
              <Name className={styles.name}>{plan.name}</Name>
              {/* The current plan's badge says so, in place of the plan's own words: to the
                  customer on it, which plan they hold matters more than why it is offered. */}
              {current ? (
                <Badge variant={CURRENT_BADGE.variant} tone={CURRENT_BADGE.tone}>
                  {currentLabel}
                </Badge>
              ) : plan.badge === undefined ? null : (
                <Badge variant={featured ? 'solid' : 'soft'} tone={featured ? 'accent' : 'neutral'}>
                  {plan.badge}
                </Badge>
              )}
            </div>

            {plan.description === undefined ? null : (
              <p className={styles.description}>{plan.description}</p>
            )}

            {/* Two blocks, so a screen reader reads the price and its period as two phrases. */}
            <p className={styles.price}>
              <span className={styles.amount}>{plan.price}</span>
              {plan.period === undefined ? null : (
                <span className={styles.period}>{plan.period}</span>
              )}
            </p>

            {features.length === 0 ? null : (
              <ul className={styles.features} role="list">
                {features.map((feature, at) => {
                  const excluded = feature.included === false
                  return (
                    // Keyed by position: lines hold no state and a plan's list is not reordered.
                    <li key={at} className={styles.feature} {...dataFlag('excluded', excluded)}>
                      {/* An included line's mark is decorative: a line in a plan's list is
                          included unless it says otherwise. A lacking line's mark is read, so
                          the words before it say what the mark shows. */}
                      <span className={styles.check}>
                        {excluded ? (
                          <Icon name="remove" size="sm" label={excludedLabel} />
                        ) : (
                          <Icon name="confirm" size="sm" />
                        )}
                      </span>
                      <span className={styles.line}>{feature.label}</span>
                    </li>
                  )
                })}
              </ul>
            )}

            {current ? (
              // The plan the customer holds cannot be started again, so its action is a
              // disabled Button that says why, whatever `action` holds, and the rows still line
              // up with the plans beside it.
              <div className={styles.action}>
                <Button
                  {...(featured ? FEATURED_LOOK : LOOK)}
                  size="lg"
                  label={currentLabel}
                  disabled
                />
              </div>
            ) : plan.action === undefined ? null : (
              <div className={styles.action}>
                {plan.action.href === undefined ? (
                  <Button
                    {...(featured ? FEATURED_LOOK : LOOK)}
                    size="lg"
                    label={plan.action.label}
                    onClick={plan.action.onSelect}
                  />
                ) : featured ? (
                  <Link
                    variant="button"
                    buttonVariant="solid"
                    tone="accent"
                    size="lg"
                    href={plan.action.href}
                    onNavigate={onNavigate}
                  >
                    {plan.action.label}
                  </Link>
                ) : (
                  <Link
                    variant="button"
                    buttonVariant="outline"
                    tone="neutral"
                    size="lg"
                    href={plan.action.href}
                    onNavigate={onNavigate}
                  >
                    {plan.action.label}
                  </Link>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
