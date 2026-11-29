import { useState } from 'react'

import {
  DescriptionList,
  Button,
  Card,
  ConfirmDialog,
  ErrorSummary,
  FormPage,
  Stack,
  Stepper,
  toast,
} from '@polymorph/react-ui'

import { dayText, fromRange, fromTime, toDay, toRange, toTime } from '../format'
import {
  BOOK_STEPS,
  bookTrip,
  FIELD_IDS,
  newDraft,
  priceBooking,
  validateBooking,
  validateStep,
  type BookError,
  type BookingDraft,
  type BookStep,
} from '../logic/booking'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { BookDatesStep } from './emitted/BookDatesStep'
import { BookDetailsStep } from './emitted/BookDetailsStep'
import { BookRoomStep } from './emitted/BookRoomStep'
import { NotFound } from './NotFound'

export interface BookPageProps {
  stayId: string
  step: BookStep
}

/**
 * Booking a stay, over three steps. Each step is an address, so the browser's back button walks
 * the steps and a link to a step loads it. A step's errors show once the person has tried to
 * leave it. The last step's submit checks every step, and goes to the first one with an error.
 */
export function BookPage({ stayId, step }: BookPageProps) {
  const { data, state, dispatch, money } = useApp()
  const [tried, setTried] = useState<readonly BookStep[]>([])
  const [confirming, setConfirming] = useState(false)
  const stay = data.stays.find((candidate) => candidate.id === stayId)
  if (stay === undefined) {
    return <NotFound title={EXTRA.stay.notFoundTitle} body={EXTRA.stay.notFoundBody} />
  }

  const words = data.words.book
  const extra = EXTRA.book
  const draft =
    state.drafts[stay.id] ??
    newDraft(
      stay,
      { name: state.name, email: data.person.email, phone: data.person.phone.replace(/\s/g, '') },
      state.search,
    )
  const set = (change: Partial<BookingDraft>) =>
    dispatch({ type: 'draft', stayId: stay.id, draft: { ...draft, ...change } })

  const at = BOOK_STEPS.indexOf(step)
  const last = at === BOOK_STEPS.length - 1
  const errorsOf = (which: BookStep): BookError[] =>
    tried.includes(which) ? validateStep(which, draft, data.words) : []
  const errors = errorsOf(step)
  const errorFor = (field: BookError['field']) =>
    errors.find((error) => error.field === field)?.message
  const price = priceBooking(stay, draft, data.extras)
  const room = stay.rooms.find((candidate) => candidate.id === draft.roomId)
  const chosenExtras = data.extras.filter((candidate) => draft.extras.includes(candidate.id))

  const go = (to: BookStep) => navigate(paths.book(stay.id, to))
  const tryStep = (which: BookStep) => setTried((held) => [...new Set([...held, which])])

  const submit = () => {
    if (!last) {
      tryStep(step)
      const next = BOOK_STEPS[at + 1]
      if (validateStep(step, draft, data.words).length === 0 && next !== undefined) go(next)
      return
    }
    setTried(BOOK_STEPS)
    const first = validateBooking(draft, data.words)[0]
    if (first === undefined) setConfirming(true)
    else if (first.step !== step) go(first.step)
  }

  const confirm = () => {
    const trip = bookTrip(
      stay,
      draft,
      data.extras,
      data.today,
      `trip-booked-${state.trips.length + 1}`,
    )
    dispatch({ type: 'book', stayId: stay.id, trip })
    toast.success(words.booked)
    navigate(paths.trips)
  }

  return (
    <FormPage
      title={extra.title(stay.name)}
      description={EXTRA.explore.place(stay.kind, stay.city, stay.country)}
      onSubmit={submit}
      leadingAction={
        at === 0 ? undefined : (
          <Button
            variant="ghost"
            tone="neutral"
            icon="back"
            label={words.back}
            onClick={() => {
              const previous = BOOK_STEPS[at - 1]
              if (previous !== undefined) go(previous)
            }}
          />
        )
      }
      actions={<Button type="submit" label={last ? words.submit : words.next} />}
    >
      <Stack gap={5}>
        <Stepper
          // Vertical at every width: the horizontal layout breaks these labels letter by letter on
          // a phone, the Stepper has no prop that follows the width, and the red rules refuse a
          // media query written here.
          orientation="vertical"
          activeIndex={at}
          steps={BOOK_STEPS.map((which, index) => ({
            label: words.steps[index] ?? '',
            error: errorsOf(which).length > 0,
          }))}
          onStepSelect={(index) => {
            const to = BOOK_STEPS[index]
            if (to === undefined || index === at) return
            if (index > at) {
              tryStep(step)
              if (validateStep(step, draft, data.words).length > 0) return
            }
            go(to)
          }}
        />
        {step === 'dates' ? (
          <BookDatesStep
            title={words.steps[0] ?? ''}
            datesId={FIELD_IDS.dates}
            datesLabel={data.words.explore.datesLabel}
            datesHelp={extra.datesHelp}
            dates={toRange(draft.dates)}
            onDatesChange={(dates) => set({ dates: fromRange(dates) })}
            datesError={errorFor('dates')}
            firstDay={toDay(data.today)}
            guestsLabel={data.words.explore.guestsLabel}
            guestsHelp={extra.guestsHelp(stay.sleeps)}
            guests={draft.guests}
            maxGuests={stay.sleeps}
            onGuestsChange={(guests) => set({ guests: guests ?? 1 })}
          />
        ) : step === 'room' ? (
          <BookRoomStep
            title={words.steps[1] ?? ''}
            roomId={FIELD_IDS.room}
            roomLabel={words.roomLabel}
            rooms={stay.rooms.map((room) => ({
              value: room.id,
              label: room.name,
              description: `${room.description} ${
                room.extraPerNightGBP === 0
                  ? extra.roomIncluded
                  : extra.roomExtra(money(room.extraPerNightGBP))
              }.`,
            }))}
            room={draft.roomId ?? undefined}
            onRoomChange={(roomId) => set({ roomId })}
            roomError={errorFor('room')}
            extrasLabel={words.extrasLabel}
            extrasHelp={extra.extrasHelp}
            extraOptions={data.extras.map((option) => ({
              value: option.id,
              label: option.name,
              description:
                option.priceGBP === undefined
                  ? extra.extraNightly(money(option.pricePerNightGBP ?? 0))
                  : extra.extraOnce(money(option.priceGBP)),
            }))}
            extras={draft.extras}
            onExtrasChange={(extras) => set({ extras })}
          />
        ) : (
          <BookDetailsStep
            title={words.steps[2] ?? ''}
            words={words}
            nameId={FIELD_IDS.name}
            name={draft.name}
            onNameChange={(name) => set({ name })}
            nameError={errorFor('name')}
            emailId={FIELD_IDS.email}
            email={draft.email}
            onEmailChange={(email) => set({ email })}
            emailError={errorFor('email')}
            phone={draft.phone}
            onPhoneChange={(phone) => set({ phone })}
            arrival={toTime(draft.arrival)}
            onArrivalChange={(arrival) => set({ arrival: fromTime(arrival) })}
            arrivalHelp={extra.arrivalHelp(stay.checkIn)}
            notes={draft.notes}
            onNotesChange={(notes) => set({ notes })}
          />
        )}
        {/* What is being booked, on every step: the stay, the dates, the room, the extras, the total. */}
        <Card title={extra.summary}>
          <DescriptionList
            items={[
              { term: extra.summaryStay, detail: stay.name },
              {
                term: data.words.explore.datesLabel,
                detail:
                  draft.dates === null
                    ? extra.notChosen
                    : `${EXTRA.itinerary.dates(dayText(draft.dates.start), dayText(draft.dates.end))}, ${EXTRA.trips.nights(price.nights)}`,
              },
              { term: data.words.explore.guestsLabel, detail: EXTRA.trips.guests(draft.guests) },
              { term: extra.summaryRoom, detail: room?.name ?? extra.notChosen },
              {
                term: extra.summaryExtras,
                detail:
                  chosenExtras.length === 0
                    ? extra.noExtras
                    : chosenExtras.map((chosen) => chosen.name).join(', '),
              },
              {
                term: extra.total,
                detail: price.nights === 0 ? extra.totalPending : money(price.totalGBP),
              },
            ]}
          />
        </Card>
        {/* Under the form, beside the button that was pressed: a refused step shows why where the
            person is looking. Above the form it arrives off screen on a long step. */}
        {errors.length === 0 ? null : (
          <ErrorSummary
            title={extra.summaryTitle}
            errors={errors.map((error) => ({
              fieldId: FIELD_IDS[error.field],
              label: error.message,
            }))}
          />
        )}
      </Stack>
      <ConfirmDialog
        title={words.confirmTitle}
        // What is being confirmed, then the data file's sentence. Accent, since nothing is lost.
        description={`${extra.confirming(stay.name, price.nights, money(price.totalGBP))} ${words.confirmBody}`}
        tone="accent"
        confirmLabel={words.confirmAction}
        cancelLabel={words.cancelAction}
        open={confirming}
        onOpenChange={setConfirming}
        onConfirm={confirm}
      />
    </FormPage>
  )
}
