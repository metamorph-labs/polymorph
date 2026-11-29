import { useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Countdown,
  DescriptionList,
  Dialog,
  Heading,
  Inline,
  Link,
  List,
  MasterDetailPage,
  QRCode,
  Stack,
  Text,
  Timeline,
  toast,
  type IconRole,
} from '@polymorph/react-ui'

import type { ItemKind, Trip, TripItem } from '../data/types'
import { dayText } from '../format'
import { daysAndHours, departure, isPast, itemsByDay } from '../logic/trips'
import { useNow } from '../now'
import { navigate as go, paths, useNavigate } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { NotFound } from './NotFound'
import { STATUS_TONE } from './TripsPage'

const KIND_ICON: Record<ItemKind, IconRole> = {
  flight: 'send',
  stay: 'home',
  activity: 'favorite',
  food: 'time',
  train: 'delivery',
}

interface BookingProps {
  trip: Trip
  item: TripItem
}

/** One booking: when and what, its delay, its ticket as a QR code, the way to cancel it, and the rest of its day. */
function Booking({ trip, item }: BookingProps) {
  const { data, dispatch } = useApp()
  const [cancelling, setCancelling] = useState(false)
  const words = data.words.itinerary
  const extra = EXTRA.itinerary
  const others = trip.items.filter((other) => other.date === item.date && other.id !== item.id)

  return (
    <Stack gap={5} p={5}>
      <Stack gap={2}>
        <Inline gap={2} align="center" wrap>
          <Badge variant="outline" icon={KIND_ICON[item.kind]}>
            {extra.kinds[item.kind]}
          </Badge>
          {item.delay === undefined ? null : (
            <Badge tone="warning">{data.words.trips.statuses.delayed}</Badge>
          )}
        </Inline>
        <Heading level={2}>{item.title}</Heading>
      </Stack>
      {item.delay === undefined ? null : (
        <Alert tone="warning" title={extra.delayTitle(item.delay.minutes)}>
          {item.delay.message}
        </Alert>
      )}
      <DescriptionList
        items={[
          { term: extra.when, detail: `${dayText(item.date)}, ${item.time}` },
          { term: extra.what, detail: item.detail },
          ...(item.ticket === undefined ? [] : [{ term: words.ticket, detail: item.ticket }]),
        ]}
      />
      <Inline gap={3} wrap>
        {item.ticket === undefined ? null : (
          <Dialog
            title={extra.ticketFor(item.title)}
            description={`${dayText(item.date)}, ${item.time}`}
            closeLabel={extra.closeTicket}
            size="sm"
            trigger={<Button variant="soft" icon="visible" label={words.showTicket} />}
          >
            <Stack gap={3} align="center">
              <QRCode value={item.ticket} label={extra.ticketFor(item.title)} size="lg" />
              <Text>{item.ticket}</Text>
            </Stack>
          </Dialog>
        )}
        <Button
          variant="outline"
          tone="danger"
          icon="delete"
          label={words.cancelBooking}
          onClick={() => setCancelling(true)}
        />
      </Inline>
      <ConfirmDialog
        title={words.cancelTitle}
        description={words.cancelBody}
        confirmLabel={words.cancelAction}
        cancelLabel={words.keepAction}
        tone="danger"
        open={cancelling}
        onOpenChange={setCancelling}
        onConfirm={() => {
          dispatch({ type: 'cancelBooking', tripId: trip.id, itemId: item.id })
          toast.success(words.cancelled)
          go(paths.itinerary(trip.id), { replace: true })
        }}
      />
      <Stack gap={3}>
        <Heading level={3}>{extra.dayPlan}</Heading>
        {others.length === 0 ? (
          <Text tone="secondary">{extra.nothingElse}</Text>
        ) : (
          <Timeline
            label={extra.dayPlan}
            events={others.map((other) => ({
              time: other.time,
              title: other.title,
              detail: other.detail,
              icon: KIND_ICON[other.kind],
              tone: other.delay === undefined ? undefined : 'warning',
            }))}
          />
        )}
      </Stack>
    </Stack>
  )
}

export interface ItineraryPageProps {
  tripId: string
  itemId: string | null
}

/**
 * One trip: its bookings day by day beside the booking that is open. The open booking is in the
 * address, so the browser's back button closes it and a link to a booking loads it.
 */
export function ItineraryPage({ tripId, itemId }: ItineraryPageProps) {
  const { data, state } = useApp()
  const navigate = useNavigate()
  const now = useNow()
  const trip = state.trips.find((candidate) => candidate.id === tripId)
  if (trip === undefined) {
    return <NotFound title={EXTRA.itinerary.notFoundTitle} body={EXTRA.itinerary.notFoundBody} />
  }

  const words = data.words.itinerary
  const extra = EXTRA.itinerary
  const days = itemsByDay(trip)
  const open = trip.items.find((item) => item.id === itemId)
  const left = departure(trip).slice(0, 10) < data.today || isPast(trip, data.today)
  // Days and hours while more than a day is left; the Countdown member counts the last day, since
  // it writes hours, minutes and seconds only.
  const far = daysAndHours(departure(trip), now)
  // The delay shows on this trip's itinerary and nowhere else. The open booking says it itself.
  const delayed = state.notifications.delays
    ? trip.items.find((item) => item.delay !== undefined && item.date >= data.today)
    : undefined

  return (
    <MasterDetailPage
      title={trip.title}
      description={extra.dates(dayText(trip.start), dayText(trip.end))}
      listLabel={extra.listLabel}
      backLabel={extra.listLabel}
      onBack={() => navigate(paths.itinerary(trip.id))}
      emptyState={{ icon: 'calendar', title: extra.emptyTitle, description: extra.emptyBody }}
      actions={
        <Link
          href={paths.budget(trip.id)}
          variant="button"
          buttonVariant="outline"
          tone="neutral"
          onNavigate={navigate}
        >
          {words.budget}
        </Link>
      }
      list={
        <Stack gap={5} p={4}>
          {delayed === undefined || delayed.id === itemId ? null : (
            <Alert
              tone="warning"
              title={delayed.title}
              action={
                <Link href={paths.booking(trip.id, delayed.id)} onNavigate={navigate}>
                  {EXTRA.shell.delayAction}
                </Link>
              }
            >
              {delayed.delay?.message}
            </Alert>
          )}
          <Inline gap={3} align="center" wrap>
            <Badge tone={STATUS_TONE[trip.status]}>{data.words.trips.statuses[trip.status]}</Badge>
            {left ? (
              <Text size="sm" tone="secondary">
                {extra.departed}
              </Text>
            ) : (
              <Inline gap={2} align="center">
                <Text size="sm" tone="secondary">
                  {words.countdownLabel}
                </Text>
                {far === null ? (
                  <Countdown label={words.countdownLabel} until={departure(trip)} />
                ) : (
                  <Text>{extra.left(far.days, far.hours)}</Text>
                )}
              </Inline>
            )}
          </Inline>
          {days.length === 0 ? (
            <Stack gap={1}>
              <Heading level={2}>{extra.noBookingsTitle}</Heading>
              <Text tone="secondary">{extra.noBookingsBody}</Text>
            </Stack>
          ) : (
            days.map((day) => {
              const heading = `${dayText(day.date)} · ${extra.day(day.day)}`
              return (
                <Stack key={day.day} gap={2}>
                  {/* A label, not a heading: a heading here would be level 2, which draws larger than
                      the open booking's title. The list below carries the same words as its name. */}
                  <Text size="sm" tone="secondary">
                    {heading}
                  </Text>
                  <List label={heading}>
                    {day.items.map((item) => (
                      <List.Item
                        key={item.id}
                        title={item.title}
                        description={item.detail}
                        meta={item.time}
                        current={item.id === open?.id}
                        href={paths.booking(trip.id, item.id)}
                        onNavigate={navigate}
                        trailing={
                          item.delay === undefined ? undefined : (
                            <Badge tone="warning">{data.words.trips.statuses.delayed}</Badge>
                          )
                        }
                      />
                    ))}
                  </List>
                </Stack>
              )
            })
          )}
        </Stack>
      }
      detail={open === undefined ? undefined : <Booking key={open.id} trip={trip} item={open} />}
    />
  )
}
