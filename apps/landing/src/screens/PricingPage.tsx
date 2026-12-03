import { Icon } from '@polymorph/react'
import {
  Accordion,
  Badge,
  Button,
  Card,
  Grid,
  Heading,
  Hero,
  Inline,
  Link,
  Popover,
  SegmentedControl,
  Stack,
  Table,
  Text,
} from '@polymorph/react-ui'

import { FAQS } from '../content/site'
import { COMPARISON, PLANS, chargeFor, monthlyPrice, type Cell } from '../data/plans'
import type { Period } from '../data/types'
import { money } from '../format'
import { paths } from '../router'
import { useStore } from '../state/store'
import { PRICING } from '../words/site'

function CellMark({ cell }: { cell: Cell }) {
  if (cell === true) return <Icon name="confirm" label={PRICING.compare.included} />
  if (cell === false) return <Icon name="remove" label={PRICING.compare.notIncluded} />
  return <Text size="sm">{cell}</Text>
}

/**
 * The pricing page: the billing period, three plans, every feature by plan, and the questions
 * people ask before paying. The period a visitor chooses is kept, and the sign-up carries the
 * plan they pressed.
 */
export function PricingPage() {
  const { state, dispatch } = useStore()
  const period = state.site.period
  const words = PRICING
  const rows = COMPARISON.reduce((count, group) => count + group.rows.length, 0)

  return (
    <Stack gap={8}>
      <Stack gap={5}>
        <Hero title={words.title} lede={words.lede} />
        <Inline gap={4} align="center" wrap>
          <SegmentedControl
            label={words.period.label}
            value={period}
            onChange={(value) => dispatch({ type: 'site/period', period: value as Period })}
            options={[
              { value: 'monthly', label: words.period.monthly },
              { value: 'yearly', label: words.period.yearly },
            ]}
          />
          <Badge tone={period === 'yearly' ? 'success' : 'neutral'}>{words.saving}</Badge>
        </Inline>
      </Stack>

      <Grid columns={3} gap={5} align="stretch">
        {PLANS.map((plan) => {
          const copy = words.plans[plan.id]
          const price = monthlyPrice(plan, period)
          return (
            <Card key={plan.id} as="section">
              <Stack gap={5}>
                <Stack gap={2}>
                  <Inline gap={3} justify="between" align="center">
                    <Heading level={2}>{plan.name}</Heading>
                    {plan.id === 'solo' ? <Badge tone="accent">{words.popular}</Badge> : null}
                  </Inline>
                  <Text tone="secondary">{copy.for}</Text>
                </Stack>
                <Stack gap={1}>
                  <Inline gap={2} align="baseline">
                    <Heading level={3}>
                      {price === 0 ? words.free : money(price, 'EUR', true)}
                    </Heading>
                    {price === 0 ? null : <Text tone="secondary">{words.perMonth}</Text>}
                  </Inline>
                  <Text size="sm" tone="secondary">
                    {price === 0
                      ? words.forever
                      : period === 'yearly'
                        ? words.billedYearly(money(chargeFor(plan, period), 'EUR', true))
                        : words.billedMonthly}
                  </Text>
                </Stack>
                <Link
                  variant="button"
                  buttonVariant={plan.id === 'solo' ? 'solid' : 'outline'}
                  href={paths.signUp(plan.id)}
                >
                  {copy.action}
                </Link>
                <Stack as="ul" gap={2}>
                  {copy.points.map((point) => (
                    <li key={point}>
                      <Inline gap={2} align="start">
                        <Icon name="confirm" size="sm" />
                        <Text size="sm">{point}</Text>
                      </Inline>
                    </li>
                  ))}
                </Stack>
              </Stack>
            </Card>
          )
        })}
      </Grid>

      <Stack as="section" gap={4}>
        <Stack gap={2}>
          <Heading level={2}>{words.compare.title}</Heading>
          <Text tone="secondary">{words.compare.lede(rows)}</Text>
        </Stack>
        <Card patch={{ p: 0 }}>
          <Table label={words.compare.caption} caption={words.compare.caption} stickyHeader>
            <Table.Head>
              <Table.Row>
                <Table.Header>{words.compare.feature}</Table.Header>
                {PLANS.map((plan) => (
                  <Table.Header key={plan.id}>{plan.name}</Table.Header>
                ))}
              </Table.Row>
            </Table.Head>
            {COMPARISON.map((group) => (
              <Table.Body key={group.title}>
                <Table.Row>
                  <Table.Cell>
                    <Heading level={3}>{group.title}</Heading>
                  </Table.Cell>
                  <Table.Cell />
                  <Table.Cell />
                  <Table.Cell />
                </Table.Row>
                {group.rows.map((row) => (
                  <Table.Row key={row.feature}>
                    <Table.Cell>
                      <Inline gap={1} align="center">
                        <Text size="sm">{row.feature}</Text>
                        {row.about === undefined ? null : (
                          <Popover
                            label={row.feature}
                            trigger={
                              <Button
                                variant="ghost"
                                tone="neutral"
                                size="sm"
                                iconOnly
                                icon="help"
                                label={words.compare.about(row.feature)}
                              />
                            }
                          >
                            <Stack gap={2}>
                              <Heading level={4}>{row.feature}</Heading>
                              <Text size="sm">{row.about}</Text>
                            </Stack>
                          </Popover>
                        )}
                      </Inline>
                    </Table.Cell>
                    {PLANS.map((plan) => (
                      <Table.Cell key={plan.id}>
                        <CellMark cell={row.cells[plan.id]} />
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))}
              </Table.Body>
            ))}
          </Table>
        </Card>
      </Stack>

      <Stack as="section" gap={4}>
        <Heading level={2}>{words.faq.title}</Heading>
        <Accordion
          type="single"
          collapsible
          defaultValue={FAQS[0]?.id}
          headingLevel={3}
          items={FAQS.map((faq) => ({
            value: faq.id,
            label: faq.question,
            content: <Text>{faq.answer}</Text>,
          }))}
        />
        <Inline gap={2} align="center">
          <Text tone="secondary">{words.faq.more}</Text>
          <Link href={paths.contact}>{words.faq.contact}</Link>
        </Inline>
      </Stack>
    </Stack>
  )
}
