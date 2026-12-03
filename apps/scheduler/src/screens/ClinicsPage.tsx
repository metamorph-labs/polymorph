import { useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  DetailPage,
  Dialog,
  DurationInput,
  FormField,
  Grid,
  Inline,
  InlineEdit,
  Input,
  NumberInput,
  SectionNav,
  Select,
  SettingsRow,
  Stack,
  Switch,
  Tabs,
  Text,
  TimeInput,
  toast,
} from '@polymorph/react-ui'

import { SERVICE_GROUPS, type Clinic, type Service, type ServiceGroup } from '../data/types'
import { durationText, fromTime, phoneText, toTime } from '../format'
import { endOf, offering } from '../logic/schedule'
import { weekdayOf, weekdayOrder, type Weekday } from '../logic/time'
import { paths } from '../router'
import { useApp } from '../state/store'
import { WORDS } from '../words'
import { NotFound } from './NotFound'

/** One clinic: when it opens, what it offers and its rooms. The manager changes them. */
export function ClinicsPage({ clinicId }: { clinicId: string | null }) {
  const app = useApp()
  const { state, can } = app
  const words = WORDS.clinics
  const clinic = app.clinic(clinicId ?? app.clinicId)
  const [tab, setTab] = useState('hours')

  if (clinic === undefined) {
    return (
      <NotFound
        title={words.missingTitle}
        body={words.missingBody}
        action={{ label: words.missingAction, href: paths.clinics }}
      />
    )
  }

  return (
    <DetailPage
      title={clinic.name}
      meta={
        <Inline gap={3} align="center" wrap>
          <Text tone="secondary">{clinic.address}</Text>
          <Text tone="secondary">{phoneText(clinic.phone)}</Text>
        </Inline>
      }
    >
      <Stack gap={5}>
        <SectionNav
          label={words.nav}
          items={state.clinics.map((entry) => ({
            label: entry.name,
            href: paths.clinic(entry.id),
          }))}
          current={paths.clinic(clinic.id)}
        />
        {can.manage ? null : <Alert tone="info">{words.readOnly}</Alert>}
        <Tabs
          tabs={[
            { value: 'hours', label: words.tabs.hours },
            { value: 'services', label: words.tabs.services, count: state.services.length },
            { value: 'rooms', label: words.tabs.rooms, count: clinic.rooms.length },
          ]}
          value={tab}
          onChange={setTab}
        >
          <Tabs.Content value="hours">
            <Hours clinic={clinic} />
          </Tabs.Content>
          <Tabs.Content value="services">
            <Services clinic={clinic} />
          </Tabs.Content>
          <Tabs.Content value="rooms">
            <Rooms clinic={clinic} />
          </Tabs.Content>
        </Tabs>
      </Stack>
    </DetailPage>
  )
}

function Hours({ clinic }: { clinic: Clinic }) {
  const app = useApp()
  const { state, can, format, today, dispatch } = app
  const words = WORDS.clinics
  const [editing, setEditing] = useState<Weekday | null>(null)
  const [open, setOpen] = useState(true)
  const [from, setFrom] = useState<number | null>(null)
  const [to, setTo] = useState<number | null>(null)
  const [tried, setTried] = useState(false)

  const start = (weekday: Weekday) => {
    const hours = clinic.hours[weekday] ?? null
    setOpen(hours !== null)
    setFrom(hours?.open ?? 480)
    setTo(hours?.close ?? 1080)
    setTried(false)
    setEditing(weekday)
  }
  // The booked visits a weekday's hours leave outside, from today on.
  const outside = (weekday: Weekday) => {
    const hours = clinic.hours[weekday] ?? null
    return state.appointments.filter(
      (entry) =>
        entry.clinicId === clinic.id &&
        entry.status === 'booked' &&
        entry.day >= today &&
        weekdayOf(entry.day) === weekday &&
        (hours === null || entry.start < hours.open || endOf(entry) > hours.close),
    ).length
  }
  const error =
    !open || !tried
      ? undefined
      : from === null || to === null
        ? words.hoursDialog.required
        : to <= from
          ? words.hoursDialog.order
          : undefined
  const save = () => {
    if (editing === null) return
    if (open && (from === null || to === null || to <= from)) {
      setTried(true)
      return
    }
    dispatch({
      type: 'hours',
      clinicId: clinic.id,
      weekday: editing,
      hours: open && from !== null && to !== null ? { open: from, close: to } : null,
    })
    toast({ title: words.hoursDialog.saved(format.weekday(editing, 'long')), tone: 'success' })
    setEditing(null)
  }

  return (
    <Stack gap={4}>
      <Text size="sm" tone="secondary">
        {words.hoursHelp}
      </Text>
      <SettingsRow.Group title={words.hoursTitle}>
        {weekdayOrder(format.firstDay).map((weekday) => {
          const hours = clinic.hours[weekday] ?? null
          const name = format.weekday(weekday, 'long')
          const stranded = outside(weekday)
          return (
            <SettingsRow
              key={weekday}
              label={name}
              {...(stranded > 0 ? { description: words.outside(stranded, name) } : {})}
              control={
                <Inline gap={4} align="center" wrap={false}>
                  {hours === null ? (
                    <Badge tone="neutral" variant="outline">
                      {words.closed}
                    </Badge>
                  ) : (
                    <Text>{words.open(format.time(hours.open), format.time(hours.close))}</Text>
                  )}
                  {can.manage ? (
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      label={words.change}
                      aria-label={words.changeLabel(name)}
                      onClick={() => start(weekday)}
                    />
                  ) : null}
                </Inline>
              }
            />
          )
        })}
      </SettingsRow.Group>
      <Dialog
        open={editing !== null}
        onOpenChange={(next) => (next ? undefined : setEditing(null))}
        title={
          editing === null
            ? words.hoursTitle
            : words.hoursDialog.title(format.weekday(editing, 'long'), clinic.name)
        }
        closeLabel={WORDS.common.close}
        footer={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              label={WORDS.common.cancel}
              onClick={() => setEditing(null)}
            />
            <Button label={words.hoursDialog.save} onClick={save} />
          </>
        }
      >
        <Stack gap={5}>
          <Switch label={words.hoursDialog.isOpen} checked={open} onCheckedChange={setOpen} />
          {open ? (
            <Grid columns={2} gap={5}>
              <FormField label={words.hoursDialog.opens} required error={error}>
                <TimeInput
                  value={toTime(from)}
                  hourCycle={format.hourCycle}
                  locale={format.locale}
                  onChange={(value) => setFrom(fromTime(value))}
                />
              </FormField>
              <FormField label={words.hoursDialog.closes} required>
                <TimeInput
                  value={toTime(to)}
                  hourCycle={format.hourCycle}
                  locale={format.locale}
                  onChange={(value) => setTo(fromTime(value))}
                />
              </FormField>
            </Grid>
          ) : null}
        </Stack>
      </Dialog>
    </Stack>
  )
}

interface ServiceDraft {
  id: string | null
  name: string
  group: ServiceGroup
  minutes: number | null
  /** In pounds. */
  price: number | null
}

function Services({ clinic }: { clinic: Clinic }) {
  const app = useApp()
  const { state, can, format, world, today, dispatch, run } = app
  const words = WORDS.clinics
  const dialog = words.serviceDialog
  const [draft, setDraft] = useState<ServiceDraft | null>(null)
  const [tried, setTried] = useState(false)
  const set = (patch: Partial<ServiceDraft>) =>
    setDraft((held) => (held === null ? held : { ...held, ...patch }))
  const edit = (service: Service | null) => {
    setTried(false)
    setDraft(
      service === null
        ? { id: null, name: '', group: 'general', minutes: 15, price: 0 }
        : { ...service, price: service.price / 100 },
    )
  }
  const name = draft?.name.trim() ?? ''
  const nameError =
    name === ''
      ? dialog.nameRequired
      : state.services.some(
            (entry) => entry.id !== draft?.id && entry.name.toLowerCase() === name.toLowerCase(),
          )
        ? dialog.nameTaken
        : undefined
  const inUse =
    draft === null || draft.id === null
      ? 0
      : state.appointments.filter(
          (entry) =>
            entry.serviceId === draft.id && entry.status === 'booked' && entry.day >= today,
        ).length

  const save = () => {
    if (draft === null) return
    if (nameError !== undefined || draft.minutes === null || draft.price === null) {
      setTried(true)
      return
    }
    dispatch({
      type: 'saveService',
      service: {
        id: draft.id ?? `sv-n${app.clock().toString(36)}`,
        name,
        group: draft.group,
        minutes: draft.minutes,
        price: Math.round(draft.price * 100),
      },
    })
    toast({ title: dialog.saved(name), tone: 'success' })
    setDraft(null)
  }

  return (
    <Stack gap={4}>
      <Card title={words.servicesTitle} headingLevel={2}>
        <Stack gap={4}>
          <Inline gap={4} align="center" justify="between" wrap>
            <Text size="sm" tone="secondary">
              {words.servicesHelp}
            </Text>
            {can.manage ? (
              <Button
                variant="soft"
                size="sm"
                icon="add"
                label={words.addService}
                onClick={() => edit(null)}
              />
            ) : null}
          </Inline>
          <DataTable
            label={words.servicesTable}
            data={state.services.map((service) => ({
              service,
              people: offering(world, service, clinic.id).length,
            }))}
            getRowId={({ service }) => service.id}
            getRowName={({ service }) => service.name}
            emptyState={{ title: words.noServices }}
            columns={[
              {
                key: 'name',
                header: words.columns.name,
                width: 'fill',
                cell: ({ service }) =>
                  can.manage ? (
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      label={service.name}
                      aria-label={words.editServiceLabel(service.name)}
                      onClick={() => edit(service)}
                    />
                  ) : (
                    service.name
                  ),
              },
              {
                key: 'group',
                header: words.columns.group,
                hideOrder: 2,
                cell: ({ service }) => WORDS.groups[service.group],
              },
              {
                key: 'minutes',
                header: words.columns.minutes,
                cell: ({ service }) => durationText(service.minutes),
              },
              {
                key: 'price',
                header: words.columns.price,
                numeric: true,
                cell: ({ service }) => format.money(service.price),
              },
              {
                key: 'who',
                header: words.columns.who,
                hideOrder: 1,
                cell: ({ people }) =>
                  people === 0 ? (
                    <Text size="sm" tone="secondary">
                      {words.nobody}
                    </Text>
                  ) : (
                    words.people(people)
                  ),
              },
            ]}
          />
        </Stack>
      </Card>
      <Dialog
        open={draft !== null}
        onOpenChange={(next) => (next ? undefined : setDraft(null))}
        title={
          draft === null || draft.id === null
            ? dialog.addTitle
            : dialog.editTitle(app.service(draft.id)?.name ?? name)
        }
        closeLabel={WORDS.common.close}
        footer={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              label={WORDS.common.cancel}
              onClick={() => setDraft(null)}
            />
            <Button label={dialog.save} onClick={save} />
          </>
        }
      >
        {draft === null ? null : (
          <Stack gap={5}>
            {inUse > 0 ? <Alert tone="info">{dialog.inUse(inUse)}</Alert> : null}
            <FormField label={dialog.name} required error={tried ? nameError : undefined}>
              <Input
                autoComplete="off"
                value={draft.name}
                onChange={(value) => set({ name: value })}
              />
            </FormField>
            <FormField label={dialog.group}>
              <Select
                options={SERVICE_GROUPS.map((group) => ({
                  value: group,
                  label: WORDS.groups[group],
                }))}
                value={draft.group}
                onChange={(value) =>
                  value === null ? undefined : set({ group: value as ServiceGroup })
                }
              />
            </FormField>
            <Grid columns={2} gap={5}>
              <FormField
                label={dialog.minutes}
                description={dialog.minutesHelp}
                required
                error={tried && draft.minutes === null ? dialog.minutesRequired : undefined}
              >
                <DurationInput
                  units={['hours', 'minutes']}
                  min={300}
                  max={10800}
                  locale={format.locale}
                  value={draft.minutes === null ? null : draft.minutes * 60}
                  onChange={(seconds) =>
                    set({ minutes: seconds === null ? null : Math.round(seconds / 60) })
                  }
                />
              </FormField>
              <FormField
                label={dialog.price}
                description={dialog.priceHelp}
                required
                error={tried && draft.price === null ? dialog.priceRequired : undefined}
              >
                <NumberInput
                  min={0}
                  max={2000}
                  step={5}
                  prefix="£"
                  value={draft.price}
                  onChange={(price) => set({ price })}
                />
              </FormField>
            </Grid>
            {draft.id !== null ? (
              <Inline>
                <Button
                  variant="outline"
                  tone="danger"
                  size="sm"
                  icon="delete"
                  label={dialog.remove}
                  disabled={inUse > 0}
                  onClick={() => {
                    if (draft.id === null) return
                    run({ type: 'removeService', id: draft.id, label: dialog.removed(name) })
                    setDraft(null)
                  }}
                />
              </Inline>
            ) : null}
          </Stack>
        )}
      </Dialog>
    </Stack>
  )
}

function Rooms({ clinic }: { clinic: Clinic }) {
  const app = useApp()
  const { state, can, today, dispatch, run } = app
  const words = WORDS.clinics
  const [name, setName] = useState('')
  const [tried, setTried] = useState(false)
  const booked = (roomId: string) =>
    state.appointments.filter(
      (entry) =>
        entry.clinicId === clinic.id &&
        entry.roomId === roomId &&
        entry.status === 'booked' &&
        entry.day >= today,
    ).length
  const taken = (wanted: string, exceptId?: string) =>
    clinic.rooms.some(
      (room) => room.id !== exceptId && room.name.toLowerCase() === wanted.trim().toLowerCase(),
    )
  const newError =
    name.trim() === '' ? words.newRoomRequired : taken(name) ? words.newRoomTaken : undefined

  const add = () => {
    if (newError !== undefined) {
      setTried(true)
      return
    }
    dispatch({
      type: 'addRoom',
      clinicId: clinic.id,
      room: { id: `r-n${app.clock().toString(36)}`, name: name.trim() },
    })
    toast({ title: words.roomAdded(name.trim()), tone: 'success' })
    setName('')
    setTried(false)
  }

  return (
    <Card title={words.roomsTitle} headingLevel={2}>
      <Stack gap={5}>
        <Text size="sm" tone="secondary">
          {words.roomsHelp}
        </Text>
        <DataTable
          label={words.roomsList}
          data={clinic.rooms.map((room) => ({ room, count: booked(room.id) }))}
          getRowId={({ room }) => room.id}
          getRowName={({ room }) => room.name}
          emptyState={{ title: words.noRooms }}
          columns={[
            {
              key: 'room',
              header: words.roomColumns.room,
              width: 'fill',
              cell: ({ room }) =>
                can.manage ? (
                  <InlineEdit
                    label={words.roomName(room.name)}
                    value={room.name}
                    required
                    maxLength={30}
                    onCommit={(next) => {
                      if (next.trim() === '' || taken(next, room.id)) {
                        toast({ title: words.newRoomTaken, tone: 'warning' })
                        return
                      }
                      dispatch({
                        type: 'renameRoom',
                        clinicId: clinic.id,
                        roomId: room.id,
                        name: next.trim(),
                      })
                    }}
                  />
                ) : (
                  room.name
                ),
            },
            {
              key: 'visits',
              header: words.roomColumns.visits,
              cell: ({ count }) => words.roomVisits(count),
            },
            ...(can.manage
              ? [
                  {
                    key: 'remove',
                    header: words.roomColumns.remove,
                    cell: ({ room, count }: { room: Clinic['rooms'][number]; count: number }) => (
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="delete"
                        label={words.removeRoom(room.name)}
                        onClick={() => {
                          if (count > 0) {
                            toast({ title: words.roomInUse(room.name, count), tone: 'warning' })
                            return
                          }
                          if (clinic.rooms.length === 1) {
                            toast({ title: words.lastRoom, tone: 'warning' })
                            return
                          }
                          run({
                            type: 'removeRoom',
                            clinicId: clinic.id,
                            roomId: room.id,
                            label: words.roomRemoved(room.name),
                          })
                        }}
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
        {can.manage ? (
          <Inline gap={3} align="end" wrap>
            <FormField label={words.newRoom} error={tried ? newError : undefined}>
              <Input
                autoComplete="off"
                placeholder={words.newRoomPlaceholder}
                value={name}
                onChange={setName}
              />
            </FormField>
            <Button variant="soft" icon="add" label={words.addRoom} onClick={add} />
          </Inline>
        ) : null}
      </Stack>
    </Card>
  )
}
