import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  DescriptionList,
  DetailPage,
  EmptyState,
  Inline,
  Kbd,
  Link,
  Menu,
  Stack,
  Table,
  Text,
  Timeline,
  type MenuEntry,
  type TimelineEvent,
} from '@polymorph/react-ui'

import type { InvoiceEvent } from '../data/types'
import { dayOf, daysBetween, dayText, longDay, money } from '../format'
import { clientOf, stateOf, totalOf } from '../logic/invoices'
import { useKeys } from '../parts/keys'
import { StatusBadge } from '../parts/StatusBadge'
import { useInvoiceActs } from '../product/acts'
import { useProduct } from '../product/ProductShell'
import { navigate, paths } from '../router'
import { useAccount, useStore } from '../state/store'
import { APP, INVOICE, INVOICES } from '../words/app'

const ICONS: Record<InvoiceEvent['kind'], TimelineEvent['icon']> = {
  created: 'document',
  edited: 'edit',
  sent: 'send',
  reminded: 'notification',
  paid: 'success',
  reopened: 'refresh',
}

/**
 * One invoice: its lines, its details and what happened to it. What can be done depends on its
 * state: a draft is sent, a sent invoice is marked as paid, and only a draft is deleted. E, S and
 * P edit, send and mark as paid while no field or overlay has the keys.
 */
export function InvoicePage({ id }: { id: string }) {
  const words = INVOICE
  const { dispatch, now } = useStore()
  const account = useAccount()
  const product = useProduct()
  const acts = useInvoiceActs(account)
  const [deleting, setDeleting] = useState(false)
  const invoice = account.invoices.find((each) => each.id === id)
  const today = dayOf(now())

  useKeys((key) => {
    if (invoice === undefined) return false
    if (key === 'e' && invoice.status !== 'paid') {
      product.edit(invoice)
      return true
    }
    if (key === 's' && invoice.status === 'draft') {
      acts.send(invoice)
      return true
    }
    if (key === 'p' && invoice.status === 'sent') {
      acts.markPaid(invoice)
      return true
    }
    return false
  })

  if (invoice === undefined) {
    return (
      <DetailPage
        title={INVOICES.title}
        backLabel={words.back}
        onBack={() => navigate(paths.invoices())}
      >
        <EmptyState
          icon="search"
          title={APP.missing.title}
          headingLevel={2}
          description={APP.missing.body}
          action={
            <Link variant="button" href={paths.invoices()}>
              {APP.missing.action}
            </Link>
          }
        />
      </DetailPage>
    )
  }

  const client = clientOf(account, invoice.clientId)
  const currency = account.business.currency
  const state = stateOf(invoice, today)
  const late = state === 'overdue' ? daysBetween(invoice.due, today) : 0

  const more: MenuEntry[] = [
    {
      label: words.actions.duplicate,
      icon: 'copy',
      onSelect: () => navigate(paths.invoice(acts.duplicate(invoice).id)),
    },
  ]
  if (invoice.status === 'sent') {
    more.push(
      { label: words.actions.remind, icon: 'notification', onSelect: () => acts.remind(invoice) },
      {
        label: words.actions.unsend,
        icon: 'undo',
        onSelect: () => {
          dispatch({
            type: 'invoice/save',
            invoice: {
              ...invoice,
              status: 'draft',
              sentAt: null,
              events: [...invoice.events, { at: now(), kind: 'edited' }],
            },
          })
        },
      },
    )
  }
  if (invoice.status === 'paid') {
    more.push({ label: words.actions.reopen, icon: 'undo', onSelect: () => acts.reopen(invoice) })
  }
  if (invoice.status === 'draft') {
    more.push({
      label: words.actions.delete,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => setDeleting(true),
    })
  }

  return (
    <>
      <DetailPage
        title={words.title(invoice.number)}
        backLabel={words.back}
        onBack={() => navigate(paths.invoices())}
        meta={
          <Inline gap={3} align="center" wrap>
            <StatusBadge state={state} />
            <Text size="sm" tone="secondary">
              {client?.name ?? ''}
            </Text>
            <Text size="sm" tone="secondary">
              {money(totalOf(invoice), currency)}
            </Text>
          </Inline>
        }
        actions={
          <>
            {invoice.status === 'draft' ? (
              <Button icon="send" label={words.actions.send} onClick={() => acts.send(invoice)} />
            ) : null}
            {invoice.status === 'sent' ? (
              <Button
                icon="success"
                label={words.actions.paid}
                onClick={() => acts.markPaid(invoice)}
              />
            ) : null}
            {invoice.status === 'paid' ? null : (
              <Button
                variant="outline"
                tone="neutral"
                icon="edit"
                label={words.actions.edit}
                onClick={() => product.edit(invoice)}
              />
            )}
            <Menu
              align="end"
              trigger={
                <Button
                  variant="outline"
                  tone="neutral"
                  iconOnly
                  icon="overflow"
                  label={words.actions.more}
                />
              }
              items={more}
            />
          </>
        }
        aside={
          <Stack gap={5}>
            <Card title={words.details.title}>
              <DescriptionList
                items={[
                  { term: words.details.client, detail: client?.name ?? '' },
                  { term: words.details.contact, detail: client?.contact || client?.email || '–' },
                  { term: words.details.issued, detail: longDay(invoice.issued) },
                  { term: words.details.due, detail: longDay(invoice.due) },
                  {
                    term: words.details.sent,
                    detail:
                      invoice.sentAt === null
                        ? words.details.notYet
                        : longDay(dayOf(invoice.sentAt)),
                  },
                  {
                    term: words.details.paid,
                    detail:
                      invoice.paidAt === null
                        ? words.details.notYet
                        : longDay(dayOf(invoice.paidAt)),
                  },
                ]}
              />
            </Card>
            <Card title={words.history.title}>
              <Timeline
                label={words.history.label}
                events={[...invoice.events].reverse().map((event) => ({
                  title: words.history[event.kind],
                  time: dayText(dayOf(event.at)),
                  icon: ICONS[event.kind],
                  tone: event.kind === 'paid' ? 'success' : undefined,
                }))}
              />
            </Card>
          </Stack>
        }
      >
        <Stack gap={6}>
          {state === 'overdue' ? (
            <Alert
              tone="warning"
              title={words.overdueTitle}
              action={
                <Button
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  label={words.actions.remind}
                  onClick={() => acts.remind(invoice)}
                />
              }
            >
              {words.overdue(late)}
            </Alert>
          ) : null}
          <Card title={words.lines.title}>
            <Table label={words.lines.caption} caption={words.lines.caption}>
              <Table.Head>
                <Table.Row>
                  <Table.Header>{words.lines.description}</Table.Header>
                  <Table.Header numeric>{words.lines.quantity}</Table.Header>
                  <Table.Header numeric>{words.lines.rate}</Table.Header>
                  <Table.Header numeric>{words.lines.amount}</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {invoice.lines.map((line, index) => (
                  <Table.Row key={index}>
                    <Table.Cell>{line.description}</Table.Cell>
                    <Table.Cell numeric>{line.quantity}</Table.Cell>
                    <Table.Cell numeric>{money(line.rate, currency)}</Table.Cell>
                    <Table.Cell numeric>{money(line.quantity * line.rate, currency)}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
              <Table.Foot>
                <Table.Row>
                  <Table.Cell>{words.lines.total}</Table.Cell>
                  <Table.Cell />
                  <Table.Cell />
                  <Table.Cell numeric>{money(totalOf(invoice), currency)}</Table.Cell>
                </Table.Row>
              </Table.Foot>
            </Table>
          </Card>
          {invoice.note === '' ? null : (
            <Card title={words.note}>
              <Text>{invoice.note}</Text>
            </Card>
          )}
          {invoice.status === 'paid' ? null : (
            <Inline gap={4} align="center" wrap>
              <Text size="sm" tone="secondary">
                {words.keys}
              </Text>
              <Inline gap={2} align="center">
                <Kbd>E</Kbd>
                <Text size="sm">{words.actions.edit}</Text>
              </Inline>
              {invoice.status === 'draft' ? (
                <Inline gap={2} align="center">
                  <Kbd>S</Kbd>
                  <Text size="sm">{words.actions.send}</Text>
                </Inline>
              ) : (
                <Inline gap={2} align="center">
                  <Kbd>P</Kbd>
                  <Text size="sm">{words.actions.paid}</Text>
                </Inline>
              )}
            </Inline>
          )}
        </Stack>
      </DetailPage>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        tone="danger"
        title={words.delete.title(invoice.number)}
        description={words.delete.description}
        confirmLabel={words.delete.confirm}
        onConfirm={() => {
          acts.removeDrafts([invoice])
          navigate(paths.invoices())
        }}
      />
    </>
  )
}
