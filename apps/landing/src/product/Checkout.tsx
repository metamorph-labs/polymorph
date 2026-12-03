import { useState } from 'react'

import {
  Alert,
  Button,
  Checkbox,
  DescriptionList,
  Dialog,
  Inline,
  Spinner,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import { chargeFor, planOf } from '../data/plans'
import type { Period, PlanId } from '../data/types'
import { addDays, dayOf, longDay, money } from '../format'
import { hasTrial, receiptFor } from '../logic/billing'
import { makeId } from '../logic/validate'
import { useAccount, useStore } from '../state/store'
import { CHECKOUT } from '../words/app'

export interface CheckoutProps {
  plan: PlanId
  period: Period
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called once the plan has started. */
  onDone?: () => void
}

/**
 * The stand-in checkout for a paid plan. It takes no card and says so: the person reads what
 * would be charged and when, ticks that they understood, and the plan starts.
 */
export function Checkout({ plan, period, open, onOpenChange, onDone }: CheckoutProps) {
  const words = CHECKOUT
  const { dispatch, now, random, pace } = useStore()
  const account = useAccount()
  const [agreed, setAgreed] = useState(false)
  const [missing, setMissing] = useState(false)
  const [working, setWorking] = useState(false)
  const chosen = planOf(plan)
  const trial = hasTrial(account)
  const charge = chargeFor(chosen, period)
  const today = dayOf(now())

  const start = () => {
    if (!agreed) {
      setMissing(true)
      return
    }
    setWorking(true)
    window.setTimeout(() => {
      const at = now()
      dispatch({
        type: 'plan/change',
        plan,
        period,
        receipt: receiptFor(plan, period, at, makeId('RC', random(), at).toUpperCase(), trial),
      })
      setWorking(false)
      setAgreed(false)
      onOpenChange(false)
      toast.success(words.started(chosen.name), { durationMs: 4000 })
      onDone?.()
    }, pace.workMs)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!working) onOpenChange(next)
      }}
      title={words.title(chosen.name)}
      description={words.description}
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label={words.cancel}
            disabled={working}
            onClick={() => onOpenChange(false)}
          />
          <Button label={words.start(chosen.name)} loading={working} onClick={start} />
        </>
      }
    >
      <Stack gap={5}>
        <Alert tone="info" title={words.noCard.title}>
          {words.noCard.body}
        </Alert>
        <DescriptionList
          orientation="horizontal"
          items={[
            { term: words.rows.plan, detail: chosen.name },
            { term: words.rows.period, detail: period === 'yearly' ? words.yearly : words.monthly },
            { term: words.rows.today, detail: money(trial ? 0 : charge, 'EUR') },
            ...(trial
              ? [
                  { term: words.rows.renews, detail: longDay(addDays(today, 30)) },
                  {
                    term: words.rows.then,
                    detail: words.thenText(
                      money(charge, 'EUR'),
                      period === 'yearly' ? words.perYear : words.perMonth,
                    ),
                  },
                ]
              : []),
          ]}
        />
        <Stack gap={2}>
          <Checkbox
            id="checkout-agree"
            label={words.agree}
            invalid={missing && !agreed}
            aria-describedby={missing && !agreed ? 'checkout-agree-error' : undefined}
            checked={agreed}
            onCheckedChange={(checked) => {
              setAgreed(checked === true)
              setMissing(false)
            }}
          />
          {missing && !agreed ? (
            <span id="checkout-agree-error">
              <Text size="sm">{words.agreeMissing}</Text>
            </span>
          ) : null}
        </Stack>
        {working ? (
          <Inline gap={3} align="center">
            <Spinner label={words.working} />
            <Text size="sm" tone="secondary">
              {words.working}
            </Text>
          </Inline>
        ) : null}
      </Stack>
    </Dialog>
  )
}
