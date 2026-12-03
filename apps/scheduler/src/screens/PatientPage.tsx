import { useState } from 'react'

import {
  Accordion,
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DescriptionList,
  DetailPage,
  FormField,
  Inline,
  List,
  Menu,
  Meter,
  Pagination,
  Skeleton,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
} from '@polymorph/react-ui'

import { CONSENTS, type Appointment, type Patient } from '../data/types'
import { fullName } from '../format'
import { byTime, holdsTime } from '../logic/schedule'
import { ageOn } from '../logic/time'
import { navigate, paths } from '../router'
import { StatusBadge } from '../shell/parts'
import { useUi } from '../shell/ui'
import { WaitDialog } from '../shell/WaitDialog'
import { useApp, usePatientLoad } from '../state/store'
import { WORDS } from '../words'
import { NotFound } from './NotFound'

const PAST_PER_PAGE = 8

/** One patient: who they are, the visits booked and kept, and what the desk has noted. */
export function PatientPage({ patientId }: { patientId: string }) {
  const app = useApp()
  const patient = app.patient(patientId)
  const { load, retry } = usePatientLoad(patient)
  const words = WORDS.patient

  if (patient === undefined) {
    return (
      <NotFound
        title={WORDS.intake.missingTitle}
        body={WORDS.intake.missingBody}
        action={{ label: WORDS.intake.missingAction, href: paths.patients }}
      />
    )
  }
  if (load !== 'ready') {
    return (
      <DetailPage
        title={fullName(patient)}
        backLabel={words.back}
        onBack={() => navigate(paths.patients)}
      >
        {load === 'failed' ? (
          <Alert
            tone="danger"
            title={words.failedTitle}
            action={
              <Button variant="soft" icon="refresh" label={WORDS.common.retry} onClick={retry} />
            }
          >
            {words.failedBody}
          </Alert>
        ) : (
          <Stack gap={4} aria-busy="true" aria-label={words.loading}>
            <Skeleton shape="rect" size={7} />
            <Skeleton shape="rect" size={9} />
            <Skeleton shape="rect" size={9} />
          </Stack>
        )}
      </DetailPage>
    )
  }
  return <Record patient={patient} />
}

function Record({ patient }: { patient: Patient }) {
  const app = useApp()
  const ui = useUi()
  const { state, can, format, today, now, run } = app
  const words = WORDS.patient
  const name = fullName(patient)
  const [tab, setTab] = useState('visits')
  const [waiting, setWaiting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [pastPage, setPastPage] = useState(1)

  const own = state.appointments.filter((entry) => entry.patientId === patient.id).sort(byTime)
  const isUpcoming = (entry: Appointment) =>
    holdsTime(entry) &&
    entry.status === 'booked' &&
    (entry.day > today || (entry.day === today && entry.start + entry.minutes > now.minute))
  const upcoming = own.filter(isUpcoming)
  const past = own.filter((entry) => !isUpcoming(entry)).reverse()
  const kept = past.filter((entry) => entry.status === 'completed' || entry.status === 'arrived')
  const missed = past.filter((entry) => entry.status === 'no-show')
  const due = kept.length + missed.length
  const pastPages = Math.max(1, Math.ceil(past.length / PAST_PER_PAGE))
  const shownPage = Math.min(pastPage, pastPages)
  const when = (visit: Appointment) =>
    words.visit(format.day(visit.day, today), format.time(visit.start))
  const detail = (visit: Appointment) =>
    words.visitDetail(
      app.service(visit.serviceId)?.name ?? WORDS.common.unknownService,
      app.person(visit.staffId)?.name ?? WORDS.common.unknownPerson,
      app.clinic(visit.clinicId)?.name ?? WORDS.common.clinic,
    )

  const visits = (
    <Stack gap={5}>
      <Card title={words.upcoming} headingLevel={2}>
        {upcoming.length === 0 ? (
          <Text tone="secondary">{words.noUpcoming}</Text>
        ) : (
          <List label={words.upcomingList}>
            {upcoming.map((visit) => (
              <List.Item
                key={visit.id}
                title={when(visit)}
                description={detail(visit)}
                trailing={<StatusBadge status={visit.status} />}
                onSelect={() => ui.openVisit(visit.id)}
              />
            ))}
          </List>
        )}
      </Card>
      <Card title={words.past} headingLevel={2}>
        {past.length === 0 ? (
          <Text tone="secondary">{words.noPast}</Text>
        ) : (
          <Stack gap={4}>
            <Table label={words.pastTable}>
              <Table.Head>
                <Table.Row>
                  <Table.Header>{words.columns.when}</Table.Header>
                  <Table.Header>{words.columns.service}</Table.Header>
                  <Table.Header>{words.columns.with}</Table.Header>
                  <Table.Header>{words.columns.status}</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {past
                  .slice((shownPage - 1) * PAST_PER_PAGE, shownPage * PAST_PER_PAGE)
                  .map((visit) => (
                    <Table.Row key={visit.id}>
                      <Table.Cell>
                        <Button
                          variant="ghost"
                          tone="neutral"
                          size="sm"
                          label={when(visit)}
                          aria-label={words.openVisit(when(visit))}
                          onClick={() => ui.openVisit(visit.id)}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        {app.service(visit.serviceId)?.name ?? WORDS.common.unknownService}
                      </Table.Cell>
                      <Table.Cell>
                        {app.person(visit.staffId)?.name ?? WORDS.common.unknownPerson}
                      </Table.Cell>
                      <Table.Cell>
                        <StatusBadge status={visit.status} />
                      </Table.Cell>
                    </Table.Row>
                  ))}
              </Table.Body>
            </Table>
            {pastPages > 1 ? (
              <Inline justify="end">
                <Pagination
                  label={words.pastPages}
                  page={shownPage}
                  pageCount={pastPages}
                  onPageChange={setPastPage}
                  messages={{
                    previous: WORDS.patients.previousPage,
                    next: WORDS.patients.nextPage,
                    page: WORDS.patients.page,
                  }}
                />
              </Inline>
            ) : null}
          </Stack>
        )}
      </Card>
    </Stack>
  )

  const details = (
    <Stack gap={5}>
      <Card title={words.contact} headingLevel={2}>
        <DescriptionList
          items={[
            ...(patient.preferred === '' ? [] : [{ term: words.known, detail: patient.preferred }]),
            {
              term: words.born,
              detail: words.bornDetail(
                format.date(patient.dob),
                WORDS.common.years(ageOn(patient.dob, today)),
              ),
            },
            { term: words.sex, detail: WORDS.sexes[patient.sex] },
            { term: words.phone, detail: patient.phone },
            { term: words.email, detail: patient.email === '' ? words.noEmail : patient.email },
            { term: words.address, detail: `${patient.address}, ${patient.postcode}` },
            {
              term: words.emergency,
              detail: `${words.emergencyDetail(patient.emergencyName, patient.emergencyRelation)} · ${patient.emergencyPhone}`,
            },
            {
              term: words.clinic,
              detail: app.clinic(patient.clinicId)?.name ?? WORDS.common.clinic,
            },
          ]}
        />
      </Card>
      <Card title={words.medical} headingLevel={2}>
        <Accordion
          type="multiple"
          defaultValue={['conditions', 'allergies']}
          items={[
            {
              value: 'conditions',
              label: words.medicalItems.conditions,
              content: (
                <Text>
                  {patient.conditions.length === 0
                    ? words.noConditions
                    : patient.conditions.join(', ')}
                </Text>
              ),
            },
            {
              value: 'allergies',
              label: words.medicalItems.allergies,
              content: (
                <Text>{patient.allergies === '' ? words.noAllergies : patient.allergies}</Text>
              ),
            },
            {
              value: 'medications',
              label: words.medicalItems.medications,
              content: (
                <Text>
                  {patient.medications.length === 0
                    ? words.noMedications
                    : patient.medications.join(', ')}
                </Text>
              ),
            },
            {
              value: 'smoking',
              label: words.medicalItems.smoking,
              content: <Text>{WORDS.smoking[patient.smoking]}</Text>,
            },
          ]}
        />
      </Card>
      <Card title={words.consents} headingLevel={2}>
        <DescriptionList
          items={CONSENTS.map((key) => ({
            term: WORDS.consents[key].label,
            detail: patient.consents.includes(key) ? (
              <Badge tone="success" icon="confirm">
                {words.consentGiven}
              </Badge>
            ) : (
              <Badge tone="neutral" variant="outline">
                {words.consentNot}
              </Badge>
            ),
          }))}
        />
      </Card>
    </Stack>
  )

  return (
    <>
      <DetailPage
        title={name}
        backLabel={words.back}
        onBack={() => navigate(paths.patients)}
        meta={
          <Inline gap={3} align="center" wrap>
            <Avatar name={name} size="lg" />
            <Text tone="secondary">{words.number(patient.id)}</Text>
            <Text tone="secondary">{WORDS.common.years(ageOn(patient.dob, today))}</Text>
            {patient.allergies === '' ? null : (
              <Badge tone="warning" icon="warning">
                {words.allergy(patient.allergies)}
              </Badge>
            )}
            {patient.consents.includes('reminders') ? null : (
              <Badge tone="neutral" variant="outline">
                {words.noReminders}
              </Badge>
            )}
          </Inline>
        }
        actions={
          <>
            {can.records ? (
              <Menu
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    iconOnly
                    icon="overflow"
                    label={words.more}
                  />
                }
                items={[
                  ...(can.desk
                    ? [
                        {
                          label: words.wait,
                          icon: 'time' as const,
                          onSelect: () => setWaiting(true),
                        },
                      ]
                    : []),
                  { kind: 'separator' as const },
                  {
                    label: words.delete,
                    icon: 'delete' as const,
                    tone: 'danger' as const,
                    onSelect: () => setDeleting(true),
                  },
                ]}
              />
            ) : null}
            {can.records ? (
              <Button
                variant="outline"
                tone="neutral"
                icon="edit"
                label={words.edit}
                onClick={() => navigate(paths.editPatient(patient.id))}
              />
            ) : null}
            {can.desk ? (
              <Button
                icon="calendar"
                label={words.book}
                onClick={() => ui.book({ patientId: patient.id, step: 1 })}
              />
            ) : null}
          </>
        }
        aside={
          <Stack gap={5}>
            <Card title={words.attendance} headingLevel={2}>
              {due === 0 ? (
                <Text tone="secondary">{words.attendanceNone}</Text>
              ) : (
                <Stack gap={3}>
                  <Meter
                    label={words.attendanceLabel}
                    value={Math.round((missed.length / due) * 100)}
                    warning={20}
                    danger={40}
                    valueText={words.missedText(missed.length, due)}
                    messages={{ warning: words.attendanceWarn, danger: words.attendanceBad }}
                  />
                  <Text size="sm" tone="secondary">
                    {words.attendanceHelp}
                  </Text>
                </Stack>
              )}
            </Card>
            <Card title={words.contact} headingLevel={2}>
              <DescriptionList
                orientation="vertical"
                items={[
                  { term: words.phone, detail: patient.phone },
                  { term: words.clinic, detail: app.clinic(patient.clinicId)?.name ?? '' },
                  { term: words.registered, detail: format.date(patient.registered) },
                ]}
              />
            </Card>
          </Stack>
        }
      >
        <Tabs
          tabs={[
            { value: 'visits', label: words.tabs.visits, count: upcoming.length },
            { value: 'notes', label: words.tabs.notes, count: patient.notes.length },
            { value: 'details', label: words.tabs.details },
          ]}
          value={tab}
          onChange={setTab}
        >
          <Tabs.Content value="visits">{visits}</Tabs.Content>
          <Tabs.Content value="notes">
            <Notes patient={patient} />
          </Tabs.Content>
          <Tabs.Content value="details">{details}</Tabs.Content>
        </Tabs>
      </DetailPage>
      <WaitDialog open={waiting} onClose={() => setWaiting(false)} patientId={patient.id} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={words.deleteTitle(name)}
        description={words.deleteBody(own.length)}
        confirmLabel={words.deleteConfirm}
        cancelLabel={words.deleteCancel}
        tone="danger"
        onConfirm={() => {
          run({ type: 'deletePatient', id: patient.id, label: words.deleted(name) })
          navigate(paths.patients)
        }}
      />
    </>
  )
}

function Notes({ patient }: { patient: Patient }) {
  const app = useApp()
  const { can, format, run, dispatch, me } = app
  const words = WORDS.patient
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)

  const add = () => {
    if (text.trim() === '') {
      setTried(true)
      return
    }
    dispatch({
      type: 'addNote',
      patientId: patient.id,
      note: {
        id: `n-${app.clock().toString(36)}`,
        at: new Date(app.clock()).toISOString(),
        authorId: me.id,
        text: text.trim(),
      },
    })
    setText('')
    setTried(false)
  }

  return (
    <Stack gap={5}>
      <Card title={words.addNote} headingLevel={2}>
        <Stack gap={4}>
          <FormField
            label={words.addNote}
            error={tried && text.trim() === '' ? words.noteRequired : undefined}
          >
            <Textarea
              rows={3}
              placeholder={words.notePlaceholder}
              value={text}
              onChange={setText}
            />
          </FormField>
          <Inline justify="end">
            <Button variant="soft" icon="add" label={words.saveNote} onClick={add} />
          </Inline>
        </Stack>
      </Card>
      <Card title={words.notes} headingLevel={2}>
        {patient.notes.length === 0 ? (
          <Text tone="secondary">{words.noNotes}</Text>
        ) : (
          <List label={words.notesLabel}>
            {patient.notes.map((note) => (
              <List.Item
                key={note.id}
                title={note.text}
                description={words.noteBy(
                  app.person(note.authorId)?.name ?? WORDS.common.unknownPerson,
                  format.moment(note.at),
                )}
                trailing={
                  can.records || note.authorId === me.id ? (
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="delete"
                      label={words.deleteNoteLabel(format.moment(note.at))}
                      onClick={() =>
                        run({
                          type: 'deleteNote',
                          patientId: patient.id,
                          noteId: note.id,
                          label: words.noteDeleted,
                        })
                      }
                    />
                  ) : null
                }
              />
            ))}
          </List>
        )}
      </Card>
    </Stack>
  )
}
