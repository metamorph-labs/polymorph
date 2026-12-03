import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

import {
  Button,
  ConfirmDialog,
  DatePicker,
  Dialog,
  FormField,
  NumberInput,
  Select,
  Stack,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import { isOpen, LOST_REASONS, type Deal, type LostReason, type OpenStage } from '../data/types'
import { FORMAT } from '../format'
import { navigate, paths } from '../router'
import { nextDealId, type DealDraft } from '../state/state'
import { useApp } from '../state/store'
import {
  COMMON,
  DEAL,
  FORECAST_LABEL,
  LOSE,
  REASON_LABEL,
  REMOVE,
  STAGE_LABEL,
  WIN,
} from '../words'
import { calendarOf, dayOfCalendar } from './dates'
import { DealForm } from './DealForm'

export interface DealActions {
  /** Opens the form on a deal, or on a new one that starts with `preset`. */
  edit: (dealId: string | null, preset?: Partial<DealDraft>) => void
  win: (dealId: string) => void
  lose: (dealId: string) => void
  /** Asks, then deletes. `after` runs once the deals are gone. */
  remove: (dealIds: readonly string[], after?: () => void) => void
  move: (dealIds: readonly string[], stage: OpenStage) => void
  setForecast: (dealId: string, forecast: Deal['forecast']) => void
}

const Context = createContext<DealActions | null>(null)

export function useDealActions(): DealActions {
  const actions = useContext(Context)
  if (actions === null) throw new Error('sales: useDealActions outside DealActionsProvider')
  return actions
}

type Open =
  | { kind: 'form'; dealId: string | null; preset: Partial<DealDraft>; serial: number }
  | { kind: 'win'; dealId: string }
  | { kind: 'lose'; dealId: string }
  | { kind: 'remove'; dealIds: readonly string[]; after?: () => void }
  | null

/**
 * What can be done to a deal from any page: the form, winning, losing, deleting and moving. Each
 * change says what it did in a toast that can undo it, by putting back the deals as they were.
 */
export function DealActionsProvider({ children }: { children: ReactNode }) {
  const { state, dispatch, today, me } = useApp()
  const [open, setOpen] = useState<Open>(null)
  const dealOf = (id: string) => state.deals.find((deal) => deal.id === id)

  /** Says what happened, with the way back to the deals and activity as they are now. */
  const said = (title: string) => {
    const before = { deals: state.deals, activities: state.activities }
    const id = toast({
      title,
      tone: 'success',
      durationMs: 8000,
      action: {
        label: COMMON.undo,
        onClick: () => {
          dispatch({ type: 'restore', ...before })
          toast.dismiss(id)
        },
      },
    })
  }

  // The four openers only set what is open, so they are the same function on every draw and a
  // key handler can hold one.
  const edit = useCallback<DealActions['edit']>((dealId, preset = {}) => {
    setOpen({ kind: 'form', dealId, preset, serial: Date.now() })
  }, [])
  const win = useCallback<DealActions['win']>((dealId) => setOpen({ kind: 'win', dealId }), [])
  const lose = useCallback<DealActions['lose']>((dealId) => setOpen({ kind: 'lose', dealId }), [])
  const remove = useCallback<DealActions['remove']>(
    (dealIds, after) => setOpen({ kind: 'remove', dealIds, after }),
    [],
  )
  // The other two are made on each draw, so each reads the deals as they are when it is called.
  const actions: DealActions = {
    edit,
    win,
    lose,
    remove,
    move: (dealIds, stage) => {
      const moved = dealIds.map(dealOf).filter((deal) => deal !== undefined)
      const first = moved[0]
      if (first === undefined) return
      const reopened = moved.length === 1 && !isOpen(first)
      said(
        reopened
          ? DEAL.said.reopened(first.name)
          : moved.length === 1
            ? DEAL.said.moved(first.name, STAGE_LABEL[stage])
            : DEAL.said.movedMany(moved.length, STAGE_LABEL[stage]),
      )
      dispatch({ type: 'move', ids: dealIds, stage, today })
    },
    setForecast: (dealId, forecast) => {
      const deal = dealOf(dealId)
      if (deal === undefined || deal.forecast === forecast) return
      said(DEAL.said.forecast(deal.name, FORECAST_LABEL[forecast]))
      dispatch({ type: 'forecast', id: dealId, forecast })
    },
  }

  const close = () => setOpen(null)
  const target =
    open !== null && 'dealId' in open && open.dealId !== null ? dealOf(open.dealId) : undefined
  const removing =
    open?.kind === 'remove' ? open.dealIds.map(dealOf).filter((deal) => deal !== undefined) : []

  return (
    <Context.Provider value={actions}>
      {children}
      {open?.kind === 'form' ? (
        <DealForm
          key={open.serial}
          deal={target ?? null}
          preset={open.preset}
          onClose={close}
          onSave={(draft) => {
            if (target === undefined) {
              const id = nextDealId(state)
              said(DEAL.said.created(draft.name))
              dispatch({ type: 'createDeal', draft, today })
              navigate(paths.deal(id))
            } else {
              said(DEAL.said.saved(draft.name))
              dispatch({ type: 'editDeal', id: target.id, draft, today })
            }
            close()
          }}
        />
      ) : null}
      {open?.kind === 'win' && target !== undefined ? (
        <WinDialog
          deal={target}
          onClose={close}
          onConfirm={(value, day) => {
            said(DEAL.said.won(target.name, FORMAT.money(value)))
            dispatch({ type: 'win', id: target.id, value, day })
            close()
          }}
        />
      ) : null}
      {open?.kind === 'lose' && target !== undefined ? (
        <LoseDialog
          deal={target}
          onClose={close}
          onConfirm={(reason, note) => {
            said(DEAL.said.lost(target.name))
            dispatch({ type: 'lose', id: target.id, reason, note, day: today, byId: me.id })
            close()
          }}
        />
      ) : null}
      <ConfirmDialog
        open={open?.kind === 'remove'}
        onOpenChange={(next) => {
          if (!next) close()
        }}
        tone="danger"
        title={REMOVE.title(removing.length, removing[0]?.name ?? '')}
        description={REMOVE.body}
        confirmLabel={REMOVE.confirm}
        cancelLabel={COMMON.cancel}
        onConfirm={() => {
          if (open?.kind !== 'remove') return
          said(
            removing.length === 1
              ? DEAL.said.deleted(removing[0]?.name ?? '')
              : DEAL.said.deletedMany(removing.length),
          )
          dispatch({ type: 'delete', ids: open.dealIds })
          open.after?.()
          close()
        }}
      />
    </Context.Provider>
  )
}

interface WinDialogProps {
  deal: Deal
  onClose: () => void
  onConfirm: (value: number, day: number) => void
}

function WinDialog({ deal, onClose, onConfirm }: WinDialogProps) {
  const { today } = useApp()
  const [value, setValue] = useState<number | null>(deal.value)
  const [day, setDay] = useState<number | null>(today)
  // The faults as the last attempt found them, so the buttons hold still while a field is put right.
  const [shown, setShown] = useState<{ value?: string; day?: string }>({})
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={WIN.title(deal.name)}
      description={WIN.description}
      closeLabel={COMMON.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={COMMON.cancel} onClick={onClose} />
          <Button
            icon="confirm"
            label={WIN.confirm}
            onClick={() => {
              setShown({
                ...(value === null || value <= 0 ? { value: WIN.valueError } : {}),
                ...(day === null ? { day: WIN.dayError } : {}),
              })
              if (value !== null && value > 0 && day !== null) onConfirm(value, day)
            }}
          />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={WIN.value} error={shown.value} required>
          <NumberInput value={value} onChange={setValue} min={0} step={500} prefix="$" />
        </FormField>
        <FormField label={WIN.day} error={shown.day} required>
          <DatePicker
            locale={FORMAT.locale}
            value={day === null ? null : calendarOf(day)}
            maxValue={calendarOf(today)}
            onChange={(next) => setDay(next === null ? null : dayOfCalendar(next))}
          />
        </FormField>
      </Stack>
    </Dialog>
  )
}

interface LoseDialogProps {
  deal: Deal
  onClose: () => void
  onConfirm: (reason: LostReason, note: string) => void
}

function LoseDialog({ deal, onClose, onConfirm }: LoseDialogProps) {
  const [reason, setReason] = useState<LostReason | null>(null)
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={LOSE.title(deal.name)}
      description={LOSE.description}
      closeLabel={COMMON.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={COMMON.cancel} onClick={onClose} />
          <Button
            variant="solid"
            tone="danger"
            label={LOSE.confirm}
            onClick={() => {
              setTried(true)
              if (reason !== null) onConfirm(reason, note)
            }}
          />
        </>
      }
    >
      <Stack gap={4}>
        <FormField
          label={LOSE.reason}
          error={tried && reason === null ? LOSE.reasonError : undefined}
          required
        >
          <Select
            options={LOST_REASONS.map((option) => ({
              value: option,
              label: REASON_LABEL[option],
            }))}
            placeholder={LOSE.reasonPlaceholder}
            value={reason}
            onChange={(next) => setReason(next as LostReason | null)}
          />
        </FormField>
        <FormField label={LOSE.note}>
          <Textarea value={note} onChange={setNote} placeholder={LOSE.notePlaceholder} rows={3} />
        </FormField>
      </Stack>
    </Dialog>
  )
}
