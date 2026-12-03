import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  ChoiceCard,
  Combobox,
  ErrorSummary,
  FormField,
  FormPage,
  Grid,
  Heading,
  Inline,
  Input,
  Link,
  NumberInput,
  RadioGroup,
  SegmentedControl,
  Select,
  Stack,
  Stepper,
  TagInput,
  Text,
  toast,
} from '@polymorph/react-ui'

import { COUNTRIES } from '../data/countries'
import { PLANS, monthlyPrice, planOf } from '../data/plans'
import type { BusinessKind, Currency, Invoice, Period, PlanId } from '../data/types'
import { addDays, dayOf, money } from '../format'
import { nextNumber } from '../logic/invoices'
import { isEmail, makeId, normalEmail } from '../logic/validate'
import { Checkout } from '../product/Checkout'
import { navigate, paths } from '../router'
import { useAccount, useStore } from '../state/store'
import { APP, SETUP } from '../words/app'

interface Fault {
  fieldId: string
  label: string
}

const FIRST_ID = 'inv-first'
const LAST = SETUP.steps.length - 1

/**
 * The first-run setup: five steps inside the product, each saved when the person continues. The
 * step reached is kept on the account, so leaving and coming back, in this sitting or the next,
 * opens the same step. A reached step can be gone back to from the strip above the form.
 */
export function SetupPage() {
  const words = SETUP
  const { dispatch, now, random } = useStore()
  const account = useAccount()
  const [step, setStep] = useState(Math.min(account.setup.step, LAST))
  const [submitted, setSubmitted] = useState(false)

  const [name, setName] = useState(account.name)
  const [role, setRole] = useState(account.role)

  const [business, setBusiness] = useState(account.business.name)
  const [kind, setKind] = useState<BusinessKind>(account.business.kind)
  const [country, setCountry] = useState<string | null>(account.business.country)
  const [currency, setCurrency] = useState<Currency>(account.business.currency)
  const [terms, setTerms] = useState(account.business.terms)

  const first = account.invoices.find((invoice) => invoice.id === FIRST_ID)
  const firstClient = account.clients.find((client) => client.id === first?.clientId)
  const [client, setClient] = useState(firstClient?.name ?? '')
  const [work, setWork] = useState(first?.lines[0]?.description ?? '')
  const [amount, setAmount] = useState<number | null>(first?.lines[0]?.rate ?? null)

  const [invites, setInvites] = useState<string[]>(account.invites)

  const [plan, setPlan] = useState<PlanId>(
    account.plan !== 'free' ? account.plan : (account.setup.pendingPlan ?? 'free'),
  )
  const [period, setPeriod] = useState<Period>(account.period)
  const [paying, setPaying] = useState(false)

  const faultsOf = (at: number): Fault[] => {
    const faults: Fault[] = []
    if (at === 0) {
      if (name.trim() === '') faults.push({ fieldId: 'setup-name', label: words.you.name.missing })
      if (role.trim() === '') faults.push({ fieldId: 'setup-role', label: words.you.role.missing })
    }
    if (at === 1) {
      if (business.trim() === '')
        faults.push({ fieldId: 'setup-business', label: words.business.name.missing })
      if (country === null)
        faults.push({ fieldId: 'setup-country', label: words.business.country.missing })
    }
    if (at === 2) {
      if (client.trim() === '')
        faults.push({ fieldId: 'setup-client', label: words.invoice.client.missing })
      if (work.trim() === '')
        faults.push({ fieldId: 'setup-work', label: words.invoice.work.missing })
      if (amount === null || amount <= 0)
        faults.push({ fieldId: 'setup-amount', label: words.invoice.amount.missing })
    }
    return faults
  }
  const faults = submitted ? faultsOf(step) : []
  const faultOf = (fieldId: string) => faults.find((fault) => fault.fieldId === fieldId)?.label

  const reach = (next: number, finished = account.setup.finished) => ({
    ...account.setup,
    step: Math.max(account.setup.step, next),
    finished,
  })

  /** Writes the current step to the account. Returns false when the step has faults. */
  const save = (): boolean => {
    if (faultsOf(step).length > 0) {
      setSubmitted(true)
      return false
    }
    const at = now()
    switch (step) {
      case 0:
        dispatch({
          type: 'account/patch',
          patch: { name: name.trim(), role: role.trim(), setup: reach(1) },
        })
        break
      case 1:
        dispatch({
          type: 'account/patch',
          patch: {
            business: {
              name: business.trim(),
              kind,
              country: country ?? account.business.country,
              currency,
              terms,
            },
            setup: reach(2),
          },
        })
        break
      case 2: {
        const clientId = firstClient?.id ?? makeId('cl', random(), at)
        dispatch({
          type: 'client/save',
          client: {
            id: clientId,
            name: client.trim(),
            contact: firstClient?.contact ?? '',
            email: firstClient?.email ?? '',
            city: firstClient?.city ?? '',
          },
        })
        const today = dayOf(at)
        const invoice: Invoice = {
          id: FIRST_ID,
          number: first?.number ?? nextNumber(account.invoices, today),
          clientId,
          issued: first?.issued ?? today,
          due: first?.due ?? addDays(today, account.business.terms),
          lines: [{ description: work.trim(), quantity: 1, rate: amount ?? 0 }],
          note: first?.note ?? '',
          status: first?.status ?? 'draft',
          sentAt: first?.sentAt ?? null,
          paidAt: first?.paidAt ?? null,
          events: first?.events ?? [{ at, kind: 'created' }],
        }
        dispatch({ type: 'invoice/save', invoice })
        dispatch({ type: 'account/patch', patch: { setup: reach(3) } })
        break
      }
      case 3:
        dispatch({ type: 'account/patch', patch: { invites, setup: reach(4) } })
        break
    }
    setSubmitted(false)
    return true
  }

  const finish = () => {
    dispatch({
      type: 'account/patch',
      patch: { setup: { step: LAST, finished: true, pendingPlan: null } },
    })
    toast.success(APP.toasts.setupDone, { durationMs: 4000 })
    navigate(paths.dashboard)
  }

  const submit = () => {
    if (step < LAST) {
      if (save()) setStep(step + 1)
      return
    }
    if (plan === account.plan && (plan === 'free' || period === account.period)) {
      finish()
      return
    }
    if (plan === 'free') {
      dispatch({ type: 'plan/change', plan: 'free', period: 'monthly', receipt: null })
      finish()
      return
    }
    setPaying(true)
  }

  const later = () => {
    if (step < LAST && faultsOf(step).length === 0) save()
    toast({ title: APP.toasts.setupLater, durationMs: 4000 })
    navigate(paths.dashboard)
  }

  const invoiceMade = first !== undefined
  const symbol = account.business.currency

  return (
    <FormPage
      title={words.title}
      description={words.description}
      onSubmit={submit}
      leadingAction={
        account.setup.finished ? undefined : (
          <Button variant="ghost" tone="neutral" label={words.later} onClick={later} />
        )
      }
      actions={
        <>
          <Button type="submit" label={step === LAST ? words.finish : words.next} />
          {step === 2 || step === 3 ? (
            <Button
              variant="outline"
              tone="neutral"
              label={words.skip}
              onClick={() => {
                dispatch({ type: 'account/patch', patch: { setup: reach(step + 1) } })
                setSubmitted(false)
                setStep(step + 1)
              }}
            />
          ) : null}
          {step > 0 ? (
            <Button
              variant="ghost"
              tone="neutral"
              icon="back"
              label={words.back}
              onClick={() => {
                setSubmitted(false)
                setStep(step - 1)
              }}
            />
          ) : null}
        </>
      }
    >
      <Stack gap={5}>
        <Stepper
          steps={words.steps.map((each, index) => ({
            ...each,
            error: submitted && index === step && faults.length > 0,
          }))}
          activeIndex={step}
          onStepSelect={(index) => {
            if (index > Math.max(account.setup.step, step)) return
            setSubmitted(false)
            setStep(index)
          }}
          spoken={({ position, count, state }) =>
            words.spoken(position, count, words.states[state] ?? state)
          }
        />
        {faults.length > 1 ? (
          <ErrorSummary title={words.summary(faults.length)} errors={faults} />
        ) : null}

        {step === 0 ? (
          <Card title={words.you.title}>
            <Stack gap={5}>
              <FormField
                id="setup-name"
                label={words.you.name.label}
                description={words.you.name.description}
                required
                error={faultOf('setup-name')}
              >
                <Input name="name" autoComplete="name" value={name} onChange={setName} />
              </FormField>
              <FormField
                id="setup-role"
                label={words.you.role.label}
                description={words.you.role.description}
                required
                error={faultOf('setup-role')}
              >
                <Input
                  name="role"
                  autoComplete="organization-title"
                  value={role}
                  onChange={setRole}
                />
              </FormField>
            </Stack>
          </Card>
        ) : null}

        {step === 1 ? (
          <Card title={words.business.title}>
            <Stack gap={5}>
              <FormField
                id="setup-business"
                label={words.business.name.label}
                description={words.business.name.description}
                required
                error={faultOf('setup-business')}
              >
                <Input
                  name="organization"
                  autoComplete="organization"
                  value={business}
                  onChange={setBusiness}
                />
              </FormField>
              <FormField id="setup-kind" label={words.business.kind.label}>
                <RadioGroup
                  name="kind"
                  options={words.business.kind.options}
                  value={kind}
                  onChange={(value) => setKind(value as BusinessKind)}
                />
              </FormField>
              <FormField
                id="setup-country"
                label={words.business.country.label}
                description={words.business.country.description}
                required
                error={faultOf('setup-country')}
              >
                <Combobox
                  name="country"
                  placeholder={words.business.country.placeholder}
                  emptyMessage={words.business.country.empty}
                  options={COUNTRIES.map((each) => ({ value: each.code, label: each.name }))}
                  value={country}
                  onChange={(value) => {
                    setCountry(value)
                    const found = COUNTRIES.find((each) => each.code === value)
                    if (found !== undefined) setCurrency(found.currency)
                  }}
                />
              </FormField>
              <Grid columns={2} gap={4}>
                <FormField
                  id="setup-currency"
                  label={words.business.currency.label}
                  description={words.business.currency.description}
                >
                  <Select
                    name="currency"
                    options={[
                      { value: 'EUR', label: 'EUR (€)' },
                      { value: 'GBP', label: 'GBP (£)' },
                      { value: 'USD', label: 'USD ($)' },
                    ]}
                    value={currency}
                    onChange={(value) => {
                      if (value !== null) setCurrency(value as Currency)
                    }}
                  />
                </FormField>
                <FormField
                  id="setup-terms"
                  label={words.business.terms.label}
                  description={words.business.terms.description}
                >
                  <Select
                    name="terms"
                    options={words.business.terms.options}
                    value={String(terms)}
                    onChange={(value) => {
                      if (value !== null) setTerms(Number(value))
                    }}
                  />
                </FormField>
              </Grid>
            </Stack>
          </Card>
        ) : null}

        {step === 2 ? (
          <Card title={words.invoice.title}>
            <Stack gap={5}>
              <Text tone="secondary">{words.invoice.lede}</Text>
              {invoiceMade ? (
                <Alert tone="success">{words.invoice.made(first.number)}</Alert>
              ) : null}
              <FormField
                id="setup-client"
                label={words.invoice.client.label}
                description={words.invoice.client.description}
                required
                error={faultOf('setup-client')}
              >
                <Input value={client} onChange={setClient} />
              </FormField>
              <FormField
                id="setup-work"
                label={words.invoice.work.label}
                description={words.invoice.work.description}
                required
                error={faultOf('setup-work')}
              >
                <Input value={work} onChange={setWork} />
              </FormField>
              <FormField
                id="setup-amount"
                label={words.invoice.amount.label}
                required
                error={faultOf('setup-amount')}
              >
                <NumberInput
                  min={0}
                  step={50}
                  format={{ style: 'currency', currency: symbol }}
                  value={amount}
                  onChange={setAmount}
                />
              </FormField>
            </Stack>
          </Card>
        ) : null}

        {step === 3 ? (
          <Card title={words.team.title}>
            <Stack gap={5}>
              <Text tone="secondary">{words.team.lede}</Text>
              <FormField
                id="setup-invites"
                label={words.team.emails.label}
                description={words.team.emails.description}
              >
                <TagInput
                  name="invites"
                  placeholder={words.team.emails.placeholder}
                  value={invites}
                  onChange={(values) => setInvites(values.map(normalEmail))}
                  validate={(raw) =>
                    !isEmail(raw)
                      ? words.team.emails.invalid
                      : normalEmail(raw) === account.email
                        ? words.team.emails.own
                        : null
                  }
                  removeLabel={words.team.emails.remove}
                  countLabel={({ count }) => words.team.emails.count(count)}
                  removedLabel={words.team.emails.removed}
                />
              </FormField>
              <Text size="sm" tone="secondary">
                {words.team.seats(planOf(plan).name, planOf(plan).seats)}
              </Text>
            </Stack>
          </Card>
        ) : null}

        {step === 4 ? (
          <Card title={words.plan.title}>
            <Stack gap={5}>
              <Text tone="secondary">{words.plan.lede}</Text>
              <Stack gap={2}>
                <Heading level={3}>{words.plan.period}</Heading>
                <Inline>
                  <SegmentedControl
                    label={words.plan.period}
                    value={period}
                    onChange={(value) => setPeriod(value as Period)}
                    options={[
                      { value: 'monthly', label: words.plan.monthly },
                      { value: 'yearly', label: words.plan.yearly },
                    ]}
                  />
                </Inline>
              </Stack>
              <ChoiceCard
                mode="single"
                label={words.plan.choice}
                columns={3}
                value={plan}
                onChange={(value) => setPlan(value as PlanId)}
                options={PLANS.map((each) => ({
                  value: each.id,
                  label:
                    each.monthly === 0
                      ? each.name
                      : `${each.name}, ${words.plan.price(money(monthlyPrice(each, period), 'EUR', true))}`,
                  description: words.plan.describe[each.id],
                }))}
              />
              <Inline>
                <Link href={paths.pricing}>{words.plan.compare}</Link>
              </Inline>
            </Stack>
          </Card>
        ) : null}
      </Stack>
      <Checkout
        plan={plan}
        period={period}
        open={paying}
        onOpenChange={setPaying}
        onDone={finish}
      />
    </FormPage>
  )
}
