import { toast } from '@polymorph/react-ui'

import type { Account, Invoice } from '../data/types'
import { dayOf } from '../format'
import { clientOf, nextNumber } from '../logic/invoices'
import { makeId } from '../logic/validate'
import { useStore } from '../state/store'
import { INVOICE, INVOICES } from '../words/app'

const SHORT = 4000
const UNDO = 7000

/**
 * What can be done to an invoice, each with the notice that says it happened. A screen calls
 * these, so the same act reads the same wherever it starts.
 */
export function useInvoiceActs(account: Account) {
  const { dispatch, now, random } = useStore()
  const nameOf = (invoice: Invoice) => clientOf(account, invoice.clientId)?.name ?? ''

  const send = (invoice: Invoice, quiet = false) => {
    const at = now()
    dispatch({
      type: 'invoice/save',
      invoice: {
        ...invoice,
        status: 'sent',
        sentAt: at,
        events: [...invoice.events, { at, kind: 'sent' }],
      },
    })
    if (!quiet) toast.success(INVOICE.toasts.sent(nameOf(invoice)), { durationMs: 5000 })
  }

  const markPaid = (invoice: Invoice, quiet = false) => {
    const at = now()
    dispatch({
      type: 'invoice/save',
      invoice: {
        ...invoice,
        status: 'paid',
        paidAt: at,
        events: [...invoice.events, { at, kind: 'paid' }],
      },
    })
    if (!quiet) toast.success(INVOICE.toasts.paid, { durationMs: SHORT })
  }

  const reopen = (invoice: Invoice) => {
    const at = now()
    dispatch({
      type: 'invoice/save',
      invoice: {
        ...invoice,
        status: 'sent',
        paidAt: null,
        events: [...invoice.events, { at, kind: 'reopened' }],
      },
    })
    toast.success(INVOICE.toasts.reopened, { durationMs: SHORT })
  }

  const remind = (invoice: Invoice) => {
    const at = now()
    dispatch({
      type: 'invoice/save',
      invoice: { ...invoice, events: [...invoice.events, { at, kind: 'reminded' }] },
    })
    toast.success(INVOICE.toasts.reminded(nameOf(invoice)), { durationMs: SHORT })
  }

  /** A new draft with the same client, lines and note, issued today. */
  const duplicate = (invoice: Invoice): Invoice => {
    const at = now()
    const today = dayOf(at)
    const copy: Invoice = {
      ...invoice,
      id: makeId('inv', random(), at),
      number: nextNumber(account.invoices, today),
      issued: today,
      due: new Date(
        new Date(`${today}T00:00:00.000Z`).getTime() + account.business.terms * 86_400_000,
      )
        .toISOString()
        .slice(0, 10),
      status: 'draft',
      sentAt: null,
      paidAt: null,
      events: [{ at, kind: 'created' }],
    }
    dispatch({ type: 'invoice/save', invoice: copy })
    toast.success(INVOICE.toasts.duplicated(copy.number), { durationMs: SHORT })
    return copy
  }

  /** Deletes drafts, and offers to put them back. */
  const removeDrafts = (invoices: readonly Invoice[]) => {
    const held = invoices
      .filter((invoice) => invoice.status === 'draft')
      .map((invoice) => ({ invoice, index: account.invoices.indexOf(invoice) }))
      .sort((a, b) => a.index - b.index)
    if (held.length === 0) return
    for (const { invoice } of held) dispatch({ type: 'invoice/remove', id: invoice.id })
    toast({
      title:
        held.length === 1
          ? INVOICE.toasts.deleted(held[0]!.invoice.number)
          : INVOICES.bulk.deleted(held.length),
      durationMs: UNDO,
      action: {
        label: INVOICES.undo,
        onClick: () => {
          for (const { invoice, index } of held) {
            dispatch({ type: 'invoice/restore', invoice, index })
          }
        },
      },
    })
  }

  return { send, markPaid, reopen, remind, duplicate, removeDrafts }
}
