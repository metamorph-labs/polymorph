import { useState } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import {
  Alert,
  Badge,
  Button,
  Card,
  CodeBlock,
  Combobox,
  ConfirmDialog,
  CopyButton,
  Dialog,
  EmptyState,
  FormField,
  Grid,
  Heading,
  Inline,
  InlineEdit,
  Meter,
  ModeSwitch,
  PasswordInput,
  SectionNav,
  SegmentedControl,
  Select,
  SettingsPage,
  SettingsRow,
  Stack,
  Switch,
  Table,
  TagInput,
  Text,
  toast,
} from '@polymorph/react-ui'

import { COUNTRIES } from '../data/countries'
import { PLANS, chargeFor, isUpgrade, monthlyPrice, planOf } from '../data/plans'
import { sampleFor } from '../data/seed'
import type { Account, Currency, Density, Period, PlanId } from '../data/types'
import { dayOf, dayText, longDay, money } from '../format'
import { renewsOn } from '../logic/billing'
import { allowance, clientOf, stateOf, totalOf } from '../logic/invoices'
import { MIN_LENGTH, digest, strengthOf } from '../logic/password'
import { isEmail, normalEmail } from '../logic/validate'
import { PasswordField } from '../parts/PasswordField'
import { Checkout } from '../product/Checkout'
import { navigate, paths } from '../router'
import { accountByEmail, useAccount, useStore } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { ACCOUNT, APP, DASHBOARD } from '../words/app'
import { ENTRY } from '../words/entry'

export type AccountSection = 'profile' | 'security' | 'plan' | 'appearance' | 'data'

const SECTIONS: readonly AccountSection[] = ['profile', 'security', 'plan', 'appearance', 'data']
const CURRENCIES: readonly Currency[] = ['EUR', 'GBP', 'USD']
const TERMS = [7, 14, 30, 45, 60]

/** Every invoice as CSV: one row an invoice, with a quoted client name. */
export function invoicesCsv(account: Account, today: string): string {
  const head = 'number,client,issued,due,status,total'
  const rows = account.invoices.map((invoice) =>
    [
      invoice.number,
      `"${(clientOf(account, invoice.clientId)?.name ?? '').replaceAll('"', '""')}"`,
      invoice.issued,
      invoice.due,
      stateOf(invoice, today),
      totalOf(invoice).toFixed(2),
    ].join(','),
  )
  return [head, ...rows].join('\n')
}

function Profile() {
  const words = ACCOUNT.profile
  const { state, dispatch } = useStore()
  const account = useAccount()
  const [emailFault, setEmailFault] = useState<string | undefined>(undefined)
  const patch = (change: Partial<Account>) => {
    dispatch({ type: 'account/patch', patch: change })
    toast.success(words.saved, { durationMs: 2500 })
  }
  const business = (change: Partial<Account['business']>) =>
    patch({ business: { ...account.business, ...change } })
  const prefer = (change: Partial<Account['preferences']>) =>
    patch({ preferences: { ...account.preferences, ...change } })
  const edit = words.edit
  const paid = account.plan !== 'free'

  return (
    <>
      <SettingsRow.Group title={words.you}>
        <SettingsRow
          label={words.name.label}
          description={words.name.description}
          control={
            <InlineEdit
              label={words.name.label}
              value={account.name}
              required
              maxLength={80}
              messages={edit}
              onCommit={(name) => patch({ name: name.trim() })}
            />
          }
        />
        <SettingsRow
          label={words.email.label}
          description={words.email.description}
          control={
            <InlineEdit
              label={words.email.label}
              value={account.email}
              required
              maxLength={120}
              error={emailFault}
              messages={edit}
              onEditingChange={() => setEmailFault(undefined)}
              onCommit={(raw) => {
                const email = normalEmail(raw)
                if (email === account.email) return
                if (!isEmail(email)) {
                  setEmailFault(words.email.invalid)
                  return
                }
                if (accountByEmail(state, email) !== undefined) {
                  setEmailFault(words.email.taken)
                  return
                }
                setEmailFault(undefined)
                patch({ email })
              }}
            />
          }
        />
        <SettingsRow
          label={words.role.label}
          description={words.role.description}
          control={
            <InlineEdit
              label={words.role.label}
              value={account.role}
              placeholder={words.role.placeholder}
              maxLength={60}
              messages={edit}
              onCommit={(role) => patch({ role: role.trim() })}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.business}>
        <SettingsRow
          label={words.businessName.label}
          description={words.businessName.description}
          control={
            <InlineEdit
              label={words.businessName.label}
              value={account.business.name}
              placeholder={words.businessName.placeholder}
              maxLength={80}
              messages={edit}
              onCommit={(name) => business({ name: name.trim() })}
            />
          }
        />
        <SettingsRow
          label={words.country.label}
          description={words.country.description}
          control={
            <Combobox
              size="sm"
              aria-label={words.country.label}
              options={COUNTRIES.map((country) => ({ value: country.code, label: country.name }))}
              value={account.business.country}
              onChange={(country) => {
                if (country !== null) business({ country })
              }}
            />
          }
        />
        <SettingsRow
          label={words.currency.label}
          description={words.currency.description}
          control={
            <Select
              size="sm"
              aria-label={words.currency.label}
              options={CURRENCIES.map((currency) => ({ value: currency, label: currency }))}
              value={account.business.currency}
              onChange={(currency) => {
                if (currency !== null) business({ currency: currency as Currency })
              }}
            />
          }
        />
        <SettingsRow
          label={words.terms.label}
          description={words.terms.description}
          control={
            <Select
              size="sm"
              aria-label={words.terms.label}
              options={TERMS.map((days) => ({ value: String(days), label: `${days} days` }))}
              value={String(account.business.terms)}
              onChange={(days) => {
                if (days !== null) business({ terms: Number(days) })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.team}>
        <SettingsRow
          label={words.invites.label}
          description={words.invites.description}
          control={
            <TagInput
              aria-label={words.invites.label}
              value={account.invites}
              validate={(raw) => (isEmail(raw) ? null : words.email.invalid)}
              onChange={(invites) => patch({ invites: invites.map(normalEmail) })}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.reminders}>
        <SettingsRow
          label={words.remindersOn.label}
          description={paid ? words.remindersOn.description : words.remindersLocked}
          control={
            <Switch
              aria-label={words.remindersOn.label}
              disabled={!paid}
              checked={paid && account.preferences.reminders}
              onCheckedChange={(reminders) => prefer({ reminders })}
            />
          }
        />
        <SettingsRow
          label={words.weekly.label}
          description={words.weekly.description}
          control={
            <Switch
              aria-label={words.weekly.label}
              checked={account.preferences.weeklySummary}
              onCheckedChange={(weeklySummary) => prefer({ weeklySummary })}
            />
          }
        />
      </SettingsRow.Group>
    </>
  )
}

function Security() {
  const words = ACCOUNT.security
  const { dispatch } = useStore()
  const account = useAccount()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const has = account.secret !== null

  const currentFault = !has
    ? undefined
    : current === ''
      ? words.current.missing
      : digest(current) !== account.secret
        ? words.current.wrong
        : undefined
  const nextFault =
    next.length < MIN_LENGTH
      ? ENTRY.signUp.fields.password.short
      : strengthOf(next).score < 2
        ? ENTRY.signUp.fields.password.weak
        : has && digest(next) === account.secret
          ? words.same
          : undefined

  const change = () => {
    setSubmitted(true)
    if (currentFault !== undefined || nextFault !== undefined) return
    dispatch({ type: 'account/secret', accountId: account.id, secret: digest(next) })
    setCurrent('')
    setNext('')
    setSubmitted(false)
    toast.success(words.changed, { durationMs: 4000 })
  }

  return (
    <>
      <Card>
        <Stack gap={5}>
          <Heading level={2}>{words.password}</Heading>
          {has ? null : (
            <Alert tone="info" title={words.provider.title}>
              {words.provider.body}
            </Alert>
          )}
          {has ? (
            <FormField
              label={words.current.label}
              required
              error={submitted ? currentFault : undefined}
            >
              <PasswordInput
                name="current-password"
                autoComplete="current-password"
                toggleLabel={ENTRY.password.show}
                value={current}
                onChange={setCurrent}
              />
            </FormField>
          ) : null}
          <PasswordField
            id="account-new-password"
            label={words.next}
            value={next}
            onChange={setNext}
            error={submitted ? nextFault : undefined}
          />
          <Inline>
            <Button label={has ? words.change : words.add} onClick={change} />
          </Inline>
        </Stack>
      </Card>
      <SettingsRow.Group title={words.session}>
        <SettingsRow
          label={words.signedIn(account.email)}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.signOut}
              onClick={() => {
                dispatch({ type: 'session/end' })
                navigate(paths.signIn)
                toast({ title: APP.toasts.signedOut, durationMs: 3000 })
              }}
            />
          }
        />
      </SettingsRow.Group>
    </>
  )
}

function Plan() {
  const words = ACCOUNT.plan
  const { dispatch, now } = useStore()
  const account = useAccount()
  const [period, setPeriod] = useState<Period>(account.period)
  const [buying, setBuying] = useState<PlanId | null>(null)
  const [lowering, setLowering] = useState<PlanId | null>(null)
  const plan = planOf(account.plan)
  const renews = renewsOn(account)
  const left = allowance(account, now())
  const receipts = [...account.receipts].reverse()
  const price = (id: PlanId, on: Period) =>
    id === 'free'
      ? words.free
      : words.price(
          money(chargeFor(planOf(id), on), 'EUR', true),
          on === 'yearly' ? words.perYear : words.perMonth,
        )

  return (
    <>
      <Card>
        <Stack gap={4}>
          <Heading level={2}>{words.on(plan.name)}</Heading>
          <Text>{price(account.plan, account.period)}</Text>
          {renews === null ? null : (
            <Text size="sm" tone="secondary">
              {words.renews(longDay(renews))}
            </Text>
          )}
          {left === null ? null : (
            <Meter
              label={words.usage}
              value={left.used}
              max={left.limit}
              warning={left.limit - 1}
              danger={left.limit}
              valueText={DASHBOARD.allowance.text(left.used, left.limit)}
              messages={{
                warning: DASHBOARD.allowance.warning,
                danger: DASHBOARD.allowance.danger,
              }}
            />
          )}
        </Stack>
      </Card>
      <Stack gap={4}>
        <Inline gap={4} align="center" justify="between" wrap>
          <Heading level={2}>{words.change}</Heading>
          <SegmentedControl
            size="sm"
            label={words.period}
            value={period}
            onChange={(value) => setPeriod(value as Period)}
            options={[
              { value: 'monthly', label: words.monthly },
              { value: 'yearly', label: words.yearly },
            ]}
          />
        </Inline>
        <Grid columns={3} gap={4}>
          {PLANS.map((each) => {
            const yours = each.id === account.plan
            const samePeriod = each.id === 'free' || period === account.period
            return (
              <Card key={each.id}>
                <Stack gap={3}>
                  <Inline gap={2} align="center" wrap>
                    <Heading level={3}>{each.name}</Heading>
                    {yours ? <Badge tone="accent">{words.yours}</Badge> : null}
                  </Inline>
                  <Text size="sm">
                    {each.id === 'free'
                      ? words.free
                      : `${money(monthlyPrice(each, period), 'EUR', true)} ${words.perMonthShort}`}
                  </Text>
                  <Inline>
                    {yours && samePeriod ? null : yours ? (
                      <Button
                        variant="outline"
                        tone="neutral"
                        size="sm"
                        label={words.switchPeriod(
                          (period === 'yearly' ? words.yearly : words.monthly).toLowerCase(),
                        )}
                        onClick={() => setBuying(each.id)}
                      />
                    ) : isUpgrade(account.plan, each.id) ? (
                      <Button
                        size="sm"
                        label={words.upgrade(each.name)}
                        onClick={() => setBuying(each.id)}
                      />
                    ) : (
                      <Button
                        variant="outline"
                        tone="neutral"
                        size="sm"
                        label={words.downgrade(each.name)}
                        onClick={() => setLowering(each.id)}
                      />
                    )}
                  </Inline>
                </Stack>
              </Card>
            )
          })}
        </Grid>
      </Stack>
      <Card title={words.receipts.title}>
        {receipts.length === 0 ? (
          <EmptyState
            icon="document"
            title={words.receipts.none.title}
            headingLevel={3}
            description={words.receipts.none.description}
          />
        ) : (
          <Table label={words.receipts.caption} caption={words.receipts.caption}>
            <Table.Head>
              <Table.Row>
                <Table.Header>{words.receipts.date}</Table.Header>
                <Table.Header>{words.receipts.plan}</Table.Header>
                <Table.Header>{words.receipts.period}</Table.Header>
                <Table.Header numeric>{words.receipts.amount}</Table.Header>
                <Table.Header>{words.receipts.reference}</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {receipts.slice(0, 12).map((receipt) => (
                <Table.Row key={receipt.id}>
                  <Table.Cell>{dayText(dayOf(receipt.at))}</Table.Cell>
                  <Table.Cell>{planOf(receipt.plan).name}</Table.Cell>
                  <Table.Cell>
                    {receipt.amount === 0
                      ? words.receipts.trial
                      : receipt.period === 'yearly'
                        ? words.yearly
                        : words.monthly}
                  </Table.Cell>
                  <Table.Cell numeric>{money(receipt.amount, 'EUR')}</Table.Cell>
                  <Table.Cell>
                    <Inline gap={2} align="center">
                      <Text size="sm">{receipt.id}</Text>
                      <CopyButton
                        size="sm"
                        value={receipt.id}
                        label={words.receipts.copy(receipt.id)}
                        copiedLabel={words.receipts.copied}
                      />
                    </Inline>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Card>
      {buying === null ? null : (
        <Checkout
          plan={buying}
          period={period}
          open
          onOpenChange={(open) => {
            if (!open) setBuying(null)
          }}
          onDone={() => setBuying(null)}
        />
      )}
      <ConfirmDialog
        open={lowering !== null}
        onOpenChange={(open) => {
          if (!open) setLowering(null)
        }}
        tone="accent"
        title={words.down.title(planOf(lowering ?? 'free').name)}
        description={words.down.description(
          lowering === 'solo' ? words.down.toSolo : words.down.toFree,
        )}
        confirmLabel={words.down.confirm}
        onConfirm={() => {
          if (lowering === null) return
          dispatch({
            type: 'plan/change',
            plan: lowering,
            period: lowering === 'free' ? account.period : period,
            receipt: null,
          })
          toast.success(words.down.done(planOf(lowering).name), { durationMs: 4000 })
        }}
      />
    </>
  )
}

function Appearance() {
  const words = ACCOUNT.appearance
  const { dispatch } = useStore()
  const account = useAccount()
  const prefer = (change: Partial<Account['preferences']>) =>
    dispatch({
      type: 'account/patch',
      patch: { preferences: { ...account.preferences, ...change } },
    })

  return (
    <>
      <SettingsRow.Group title={words.look}>
        <SettingsRow
          label={words.mode.label}
          description={words.mode.description}
          control={<ModeSwitch size="sm" label={words.modes.label} messages={words.modes} />}
        />
        <SettingsRow
          label={words.system.label}
          description={words.system.description}
          control={
            <Select
              size="sm"
              aria-label={words.system.label}
              options={[...THEMES]}
              value={account.preferences.system ?? currentTheme()}
              onChange={(system) => {
                if (system === null) return
                prefer({ system })
                void chooseTheme(system)
              }}
            />
          }
        />
        <SettingsRow
          label={words.density.label}
          description={words.density.description}
          control={
            <SegmentedControl
              size="sm"
              label={words.density.label}
              value={account.preferences.density ?? 'system'}
              onChange={(value) => {
                const density = value === 'system' ? null : (value as Density)
                prefer({ density })
                setDensityDefault(density)
              }}
              options={(['system', 'compact', 'standard', 'comfortable'] as const).map((value) => ({
                value,
                label: words.densities[value],
              }))}
            />
          }
        />
      </SettingsRow.Group>
      <Text size="sm" tone="secondary">
        {words.note}
      </Text>
    </>
  )
}

function Data() {
  const words = ACCOUNT.data
  const { dispatch, now, reset } = useStore()
  const account = useAccount()
  const [exporting, setExporting] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const at = now()

  return (
    <>
      <SettingsRow.Group title={words.yours}>
        <SettingsRow
          label={words.export.label}
          description={words.export.description}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.export.action}
              onClick={() => setExporting(true)}
            />
          }
        />
        <SettingsRow
          label={words.sample.label}
          description={words.sample.description}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.sample.action}
              onClick={() => {
                dispatch({ type: 'account/patch', patch: sampleFor(account, at) })
                toast.success(words.sample.done, { durationMs: 4000 })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.demo}>
        <SettingsRow
          label={words.reset.label}
          description={words.reset.description}
          control={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              label={words.reset.action}
              onClick={() => setResetting(true)}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.danger}>
        <SettingsRow
          label={words.delete.label}
          description={words.delete.description}
          control={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              label={words.delete.action}
              onClick={() => setDeleting(true)}
            />
          }
        />
      </SettingsRow.Group>
      <Dialog
        open={exporting}
        onOpenChange={setExporting}
        title={words.export.title}
        size="lg"
        footer={<Button label={words.export.close} onClick={() => setExporting(false)} />}
      >
        {account.invoices.length === 0 ? (
          <Text>{words.export.empty}</Text>
        ) : (
          <CodeBlock
            label={words.export.title}
            copyable
            copyLabel={words.export.copy}
            copiedLabel={words.export.copied}
          >
            {invoicesCsv(account, dayOf(at))}
          </CodeBlock>
        )}
      </Dialog>
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        tone="danger"
        title={words.reset.title}
        description={words.reset.body}
        confirmLabel={words.reset.confirm}
        onConfirm={() => {
          reset()
          navigate(paths.signIn)
          toast.success(words.reset.done, { durationMs: 4000 })
        }}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        tone="danger"
        title={words.delete.title}
        description={words.delete.body}
        confirmWith={account.email}
        confirmWithLabel={words.delete.confirmWith(account.email)}
        confirmWithError={words.delete.mismatch}
        confirmLabel={words.delete.confirm}
        onConfirm={() => {
          dispatch({ type: 'account/delete' })
          navigate(paths.home)
          toast.success(words.delete.done, { durationMs: 4000 })
        }}
      />
    </>
  )
}

/**
 * The account: who the person is, how they sign in, what they pay, how Fennel looks and what
 * they can take away or remove. Each section has its own address.
 */
export function AccountPage({ section }: { section: AccountSection }) {
  const words = ACCOUNT
  return (
    <SettingsPage title={words.title} description={words.description}>
      <SectionNav
        label={words.nav.label}
        current={paths.account(section)}
        items={SECTIONS.map((each) => ({ label: words.nav[each], href: paths.account(each) }))}
      />
      {section === 'profile' ? <Profile /> : null}
      {section === 'security' ? <Security /> : null}
      {section === 'plan' ? <Plan /> : null}
      {section === 'appearance' ? <Appearance /> : null}
      {section === 'data' ? <Data /> : null}
    </SettingsPage>
  )
}
