import { useState } from 'react'

import { parseDate, type CalendarDate } from '@internationalized/date'
import {
  Button,
  Combobox,
  ConfirmDialog,
  DatePicker,
  Drawer,
  ErrorSummary,
  FormField,
  Grid,
  Heading,
  Inline,
  Input,
  NumberInput,
  Separator,
  Stack,
  Text,
  Textarea,
} from '@polymorph/react-ui'

import type { Account, Client, Invoice, Line } from '../data/types'
import { addDays, dayOf, money } from '../format'
import { nextNumber, totalOf } from '../logic/invoices'
import { makeId } from '../logic/validate'
import { useStore } from '../state/store'
import { EDITOR } from '../words/app'

interface DraftLine {
  key: string
  description: string
  quantity: number | null
  rate: number | null
}

interface Draft {
  clientId: string | null
  clientText: string
  issued: CalendarDate | null
  due: CalendarDate | null
  lines: DraftLine[]
  note: string
}

export interface EditorFault {
  fieldId: string
  label: string
}

const blankLine = (key: string): DraftLine => ({ key, description: '', quantity: 1, rate: null })

function draftFrom(account: Account, invoice: Invoice | null, today: string): Draft {
  if (invoice === null) {
    return {
      clientId: null,
      clientText: '',
      issued: parseDate(today),
      due: parseDate(addDays(today, account.business.terms)),
      lines: [blankLine('l0')],
      note: '',
    }
  }
  return {
    clientId: invoice.clientId,
    clientText: account.clients.find((client) => client.id === invoice.clientId)?.name ?? '',
    issued: parseDate(invoice.issued),
    due: parseDate(invoice.due),
    lines: invoice.lines.map((line, index) => ({ key: `l${index}`, ...line })),
    note: invoice.note,
  }
}

/** What stops a draft from being saved, each fault with the field it belongs to. */
export function editorFaults(draft: Draft): EditorFault[] {
  const words = EDITOR
  const faults: EditorFault[] = []
  if (draft.clientId === null && draft.clientText.trim() === '') {
    faults.push({ fieldId: 'invoice-client', label: words.client.missing })
  }
  if (draft.issued === null) faults.push({ fieldId: 'invoice-issued', label: words.issued.missing })
  if (draft.due === null) faults.push({ fieldId: 'invoice-due', label: words.due.missing })
  else if (draft.issued !== null && draft.due.compare(draft.issued) < 0) {
    faults.push({ fieldId: 'invoice-due', label: words.due.early })
  }
  draft.lines.forEach((line, index) => {
    if (line.description.trim() === '') {
      faults.push({ fieldId: `invoice-line-${line.key}`, label: words.lines.missing(index + 1) })
    } else if ((line.quantity ?? 0) <= 0 || (line.rate ?? 0) <= 0) {
      faults.push({ fieldId: `invoice-rate-${line.key}`, label: words.lines.zero(index + 1) })
    }
  })
  return faults
}

export interface InvoiceEditorProps {
  account: Account
  /** The invoice being changed, or null for a new one. */
  invoice: Invoice | null
  onClose: () => void
  onSaved: (invoice: Invoice, created: boolean) => void
}

/**
 * The invoice form, in a drawer over whatever page asked for it. A client is picked or named: a
 * new name becomes a client when the invoice is saved. Closing a changed form asks first.
 */
export function InvoiceEditor({ account, invoice, onClose, onSaved }: InvoiceEditorProps) {
  const words = EDITOR
  const { dispatch, now, random } = useStore()
  const today = dayOf(now())
  const [draft, setDraft] = useState<Draft>(() => draftFrom(account, invoice, today))
  const [dirty, setDirty] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [asking, setAsking] = useState(false)
  const [count, setCount] = useState(draft.lines.length)
  const faults = submitted ? editorFaults(draft) : []
  const faultOf = (fieldId: string) => faults.find((fault) => fault.fieldId === fieldId)?.label
  const currency = account.business.currency

  const change = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch })
    setDirty(true)
  }
  const changeLine = (key: string, patch: Partial<DraftLine>) =>
    change({ lines: draft.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) })

  const lines: Line[] = draft.lines.map((line) => ({
    description: line.description.trim(),
    quantity: line.quantity ?? 0,
    rate: line.rate ?? 0,
  }))

  const save = () => {
    setSubmitted(true)
    if (editorFaults(draft).length > 0 || draft.issued === null || draft.due === null) return
    const at = now()
    let clientId = draft.clientId
    if (clientId === null) {
      const name = draft.clientText.trim()
      const held = account.clients.find(
        (client) => client.name.toLowerCase() === name.toLowerCase(),
      )
      if (held === undefined) {
        const client: Client = {
          id: makeId('cl', random(), at),
          name,
          contact: '',
          email: '',
          city: '',
        }
        dispatch({ type: 'client/save', client })
        clientId = client.id
      } else {
        clientId = held.id
      }
    }
    const saved: Invoice =
      invoice === null
        ? {
            id: makeId('inv', random(), at),
            number: nextNumber(account.invoices, today),
            clientId,
            issued: draft.issued.toString(),
            due: draft.due.toString(),
            lines,
            note: draft.note.trim(),
            status: 'draft',
            sentAt: null,
            paidAt: null,
            events: [{ at, kind: 'created' }],
          }
        : {
            ...invoice,
            clientId,
            issued: draft.issued.toString(),
            due: draft.due.toString(),
            lines,
            note: draft.note.trim(),
            events: [...invoice.events, { at, kind: 'edited' }],
          }
    dispatch({ type: 'invoice/save', invoice: saved })
    onSaved(saved, invoice === null)
  }

  const close = () => {
    if (dirty) setAsking(true)
    else onClose()
  }

  return (
    <>
      <Drawer
        open
        size="lg"
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title={invoice === null ? words.new : words.edit(invoice.number)}
        description={words.description}
        closeLabel={words.close}
        footer={
          <>
            <Button variant="outline" tone="neutral" label={words.cancel} onClick={close} />
            <Button label={invoice === null ? words.save : words.saveChanges} onClick={save} />
          </>
        }
      >
        <Stack gap={5}>
          {faults.length === 0 ? null : (
            <ErrorSummary title={words.summary(faults.length)} errors={faults} />
          )}
          <FormField
            id="invoice-client"
            label={words.client.label}
            description={words.client.description}
            required
            error={faultOf('invoice-client')}
          >
            <Combobox
              name="client"
              allowsCustomValue
              placeholder={words.client.placeholder}
              emptyMessage={words.client.empty}
              options={account.clients.map((client) => ({
                value: client.id,
                label: client.name,
                description: client.city,
              }))}
              value={draft.clientId}
              inputValue={draft.clientText}
              onChange={(value) => {
                const picked = account.clients.find((client) => client.id === value)
                change({ clientId: value, clientText: picked?.name ?? draft.clientText })
              }}
              onInputChange={(text) => {
                const picked = account.clients.find((client) => client.id === draft.clientId)
                change({
                  clientText: text,
                  clientId: picked?.name === text ? draft.clientId : null,
                })
              }}
            />
          </FormField>
          <Grid columns={2} gap={4}>
            <FormField
              id="invoice-issued"
              label={words.issued.label}
              required
              error={faultOf('invoice-issued')}
            >
              <DatePicker
                name="issued"
                value={draft.issued}
                onChange={(value) => change({ issued: value })}
              />
            </FormField>
            <FormField
              id="invoice-due"
              label={words.due.label}
              required
              error={faultOf('invoice-due')}
            >
              <DatePicker
                name="due"
                value={draft.due}
                onChange={(value) => change({ due: value })}
              />
            </FormField>
          </Grid>
          <Separator />
          <Stack gap={4}>
            <Heading level={3}>{words.lines.title}</Heading>
            {draft.lines.map((line, index) => (
              <Stack key={line.key} gap={3}>
                <FormField
                  id={`invoice-line-${line.key}`}
                  label={`${words.lines.line(index + 1)}: ${words.lines.description.toLowerCase()}`}
                  required
                  error={faultOf(`invoice-line-${line.key}`)}
                >
                  <Input
                    value={line.description}
                    onChange={(value) => changeLine(line.key, { description: value })}
                  />
                </FormField>
                <Inline gap={3} align="end" wrap>
                  <FormField id={`invoice-quantity-${line.key}`} label={words.lines.quantity}>
                    <NumberInput
                      min={0}
                      step={1}
                      value={line.quantity}
                      onChange={(value) => changeLine(line.key, { quantity: value })}
                    />
                  </FormField>
                  <FormField
                    id={`invoice-rate-${line.key}`}
                    label={words.lines.rate}
                    error={faultOf(`invoice-rate-${line.key}`)}
                  >
                    <NumberInput
                      min={0}
                      step={10}
                      format={{ style: 'currency', currency }}
                      value={line.rate}
                      onChange={(value) => changeLine(line.key, { rate: value })}
                    />
                  </FormField>
                  {draft.lines.length > 1 ? (
                    <Button
                      variant="ghost"
                      tone="neutral"
                      iconOnly
                      icon="remove"
                      label={words.lines.remove(index + 1)}
                      onClick={() =>
                        change({ lines: draft.lines.filter((other) => other.key !== line.key) })
                      }
                    />
                  ) : null}
                </Inline>
              </Stack>
            ))}
            <Inline>
              <Button
                variant="outline"
                tone="neutral"
                icon="add"
                label={words.lines.add}
                onClick={() => {
                  change({ lines: [...draft.lines, blankLine(`l${count}`)] })
                  setCount(count + 1)
                }}
              />
            </Inline>
          </Stack>
          <Separator />
          <Inline gap={3} justify="between" align="center">
            <Text>{words.total}</Text>
            <Heading level={3}>{money(totalOf({ lines }), currency)}</Heading>
          </Inline>
          <FormField
            id="invoice-note"
            label={words.note.label}
            description={words.note.description}
          >
            <Textarea rows={3} value={draft.note} onChange={(value) => change({ note: value })} />
          </FormField>
        </Stack>
      </Drawer>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        tone="danger"
        title={words.discard.title}
        description={words.discard.description}
        confirmLabel={words.discard.confirm}
        cancelLabel={words.discard.cancel}
        onConfirm={onClose}
      />
    </>
  )
}
