import { dayText, shareText, shortDayText } from '../format'
import { convert, currencyFor } from '../logic/currency'
import { budgetSummary } from '../logic/trips'
import { paths } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { BudgetView } from './emitted/BudgetView'
import { NotFound } from './NotFound'

export interface BudgetPageProps {
  tripId: string
}

/** One trip's budget, in the person's currency. Every amount is held in pounds and converted here. */
export function BudgetPage({ tripId }: BudgetPageProps) {
  const { data, state, money } = useApp()
  const trip = state.trips.find((candidate) => candidate.id === tripId)
  if (trip === undefined) {
    return <NotFound title={EXTRA.itinerary.notFoundTitle} body={EXTRA.itinerary.notFoundBody} />
  }

  const words = data.words.budget
  const extra = EXTRA.budget
  const currency = currencyFor(data.currencies, state.currency)
  const summary = budgetSummary(trip)
  const over = summary.remainingGBP < 0
  const share = trip.budgetGBP === 0 ? 0 : Math.abs(summary.remainingGBP) / trip.budgetGBP
  // A chart writes money as the rest of the app does: whole units and the currency's short
  // symbol ("¥", not "JP¥").
  const moneyFormat = {
    style: 'currency',
    currency: currency.code,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  } as const

  return (
    <BudgetView
      words={words}
      title={extra.title(trip.title)}
      description={extra.budgetOf(money(trip.budgetGBP))}
      tripHref={paths.itinerary(trip.id)}
      tripLabel={trip.title}
      stats={[
        {
          label: words.spent,
          value: money(summary.spentGBP),
          numeric: true,
          description: extra.ofBudget(money(trip.budgetGBP)),
        },
        {
          label: words.remaining,
          value: money(Math.max(summary.remainingGBP, 0)),
          numeric: true,
          description: over
            ? extra.overBy(money(-summary.remainingGBP))
            : extra.left(shareText(share)),
        },
        {
          label: words.perDay,
          value: money(summary.perDayGBP),
          numeric: true,
          description: extra.perDayOver(trip.nights),
        },
      ]}
      byDay={summary.byDay.map((day) => ({
        day: shortDayText(day.date),
        amount: Math.round(convert(day.amountGBP, currency)),
      }))}
      daySeries={[{ key: 'amount', label: extra.amountSeries }]}
      dayAxis={{ key: 'day', label: words.columns.day }}
      moneyAxis={{ label: extra.amountSeries, format: moneyFormat }}
      segments={summary.byCategory.map((entry) => ({
        key: entry.category,
        label: entry.category,
        value: Math.round(convert(entry.amountGBP, currency)),
      }))}
      centre={{ value: money(summary.spentGBP), label: words.spent }}
      moneyFormat={moneyFormat}
      columns={[
        { key: 'date', header: words.columns.day, cell: (row) => dayText(row.date) },
        { key: 'what', header: words.columns.what },
        { key: 'category', header: words.columns.category },
        {
          key: 'amountGBP',
          header: words.columns.amount,
          numeric: true,
          cell: (row) => money(row.amountGBP),
        },
      ]}
      rows={[...trip.spending].sort((a, b) => a.date.localeCompare(b.date))}
      rowId={(row) => `${row.date}-${row.what}`}
      noRows={{ icon: 'ledger', title: extra.noRowsTitle, description: extra.noRowsBody }}
    />
  )
}
