import { useState } from 'react'

import {
  getLocalTimeZone,
  parseAbsoluteToLocal,
  Time,
  toCalendarDate,
  toCalendarDateTime,
  toTime,
  type CalendarDate,
} from '@internationalized/date'
import {
  Alert,
  AudioPlayer,
  Button,
  Card,
  Checkbox,
  Combobox,
  ConfirmDialog,
  CopyButton,
  Countdown,
  DatePicker,
  DescriptionList,
  DetailPage,
  Dialog,
  EmptyState,
  FormField,
  Grid,
  Inline,
  InlineEdit,
  Link,
  Menu,
  Progress,
  RelativeTime,
  Spinner,
  SplitButton,
  Stack,
  Tabs,
  TagInput,
  Text,
  TimeInput,
  toast,
  type MenuEntry,
} from '@polymorph/react-ui'

import { FLAKY_EPISODE } from '../data/seed'
import { CHECKLIST, type Episode } from '../data/types'
import { countText, dayTimeText, lengthText } from '../format'
import { audioOf, blockerOf, chapterAt, nextNumber, progressOf, secondsOf } from '../logic/episodes'
import { Missing } from '../parts/Missing'
import { PersonLink } from '../parts/Person'
import { PictureImage } from '../parts/Picture'
import { useMoment, usePlayer, type Player, type PlayerClock } from '../parts/player'
import { goBack, navigate, paths, useParam, withParams } from '../router'
import { useSound } from '../state/sounds'
import { episodeOf, livePictures, pictureOf, useStudio } from '../state/store'
import { EPISODES } from '../words'
import { Chapters } from './episode/Chapters'
import { Notes } from './episode/Notes'
import { useEpisodePatch, useUndoable } from './episode/shared'
import { Takes } from './episode/Takes'
import { Transcript } from './episode/Transcript'
import { StateBadge } from './EpisodesPage'

const TABS = ['chapters', 'notes', 'transcript', 'takes'] as const
type Tab = (typeof TABS)[number]

const FRIDAY = 5

interface ScheduleProps {
  episode: Episode
  onSave: (publishAt: string) => void
  onClose: () => void
}

/** When a scheduled episode goes out: a date and a time, in the person's own time zone. */
function Schedule({ episode, onSave, onClose }: ScheduleProps) {
  const words = EPISODES.release.dialog
  const { now } = useStudio()
  const [date, setDate] = useState<CalendarDate | null>(() => {
    if (episode.publishAt !== null) return toCalendarDate(parseAbsoluteToLocal(episode.publishAt))
    // The show goes out on Fridays, so a new date starts on the next one.
    const today = parseAbsoluteToLocal(now())
    const ahead = (FRIDAY - today.toDate().getDay() + 7) % 7
    return toCalendarDate(today).add({ days: ahead === 0 ? 7 : ahead })
  })
  const [time, setTime] = useState<Time | null>(() =>
    episode.publishAt === null ? new Time(7, 0) : toTime(parseAbsoluteToLocal(episode.publishAt)),
  )
  const [tried, setTried] = useState(false)

  const at =
    date === null || time === null
      ? null
      : toCalendarDateTime(date, time).toDate(getLocalTimeZone()).toISOString()
  const past = at !== null && at <= now()

  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={words.title}
      description={words.description}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button
            label={words.confirm}
            onClick={() => {
              setTried(true)
              if (at !== null && !past) onSave(at)
            }}
          />
        </>
      }
    >
      <Stack gap={5}>
        <Grid columns={2} gap={4}>
          <FormField
            label={words.date}
            required
            error={tried && date === null ? words.dateRequired : undefined}
          >
            <DatePicker
              value={date}
              onChange={setDate}
              locale="en-GB"
              minValue={toCalendarDate(parseAbsoluteToLocal(now()))}
              messages={{
                showCalendar: words.showCalendar,
                clear: words.clear,
                chooseDate: words.chooseDate,
                previousMonth: words.previousMonth,
                nextMonth: words.nextMonth,
              }}
            />
          </FormField>
          <FormField
            label={words.time}
            description={words.timeHelp}
            required
            error={
              tried && time === null ? words.timeRequired : tried && past ? words.past : undefined
            }
          >
            <TimeInput value={time} onChange={setTime} locale="en-GB" hourCycle={24} />
          </FormField>
        </Grid>
        {at === null || past ? null : (
          <Text tone="secondary">{words.preview(dayTimeText(at))}</Text>
        )}
      </Stack>
    </Dialog>
  )
}

interface CoverChoiceProps {
  episode: Episode
  onSave: (coverId: string | null) => void
  onClose: () => void
}

/** Any live picture from the library as the episode's cover. */
function CoverChoice({ episode, onSave, onClose }: CoverChoiceProps) {
  const words = EPISODES.cover
  const { state } = useStudio()
  const [coverId, setCoverId] = useState(episode.coverId)
  const pictures = livePictures(state)
  const cover = pictureOf(state, coverId)

  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={words.dialogTitle}
      description={words.dialogAbout}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button label={words.save} disabled={coverId === null} onClick={() => onSave(coverId)} />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.label}>
          <Combobox
            value={coverId}
            onChange={setCoverId}
            options={pictures.map((picture) => ({ value: picture.id, label: picture.name }))}
            placeholder={words.placeholder}
            emptyMessage={words.empty}
            clearable
          />
        </FormField>
        {cover === undefined ? null : (
          <PictureImage picture={cover} aspectRatio={16 / 9} loadingLabel={cover.name} />
        )}
      </Stack>
    </Dialog>
  )
}

interface PeopleFormProps {
  episode: Episode
  onSave: (hostId: string, guests: string[]) => void
  onClose: () => void
}

/** Who hosts the episode and who its guests are. */
function PeopleForm({ episode, onSave, onClose }: PeopleFormProps) {
  const words = EPISODES.people
  const { state } = useStudio()
  const [hostId, setHostId] = useState<string | null>(episode.hostId)
  const [guests, setGuests] = useState(episode.guests)

  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={words.dialogTitle}
      description={words.dialogAbout}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button
            label={words.save}
            disabled={hostId === null}
            onClick={() => (hostId === null ? undefined : onSave(hostId, guests))}
          />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={words.host} required>
          <Combobox
            value={hostId}
            onChange={setHostId}
            options={state.people.map((person) => ({
              value: person.id,
              label: person.name,
              description: person.role,
            }))}
            emptyMessage={words.hostEmpty}
          />
        </FormField>
        <FormField label={words.guests} description={words.guestsHelp}>
          <TagInput
            value={guests}
            onChange={(next) => setGuests(next.map((name) => name.trim()).filter(Boolean))}
            placeholder={words.guestPlaceholder}
            removeLabel={words.removeGuest}
            max={6}
          />
        </FormField>
      </Stack>
    </Dialog>
  )
}

interface ListenProps {
  episode: Episode
  /** Given to the element around the player. */
  attach: Player['attach']
  clock: PlayerClock
  sound: ReturnType<typeof useSound>
  /** The seeded failure has been retried and its audio is on the way. */
  waiting: boolean
  onRetry: () => void
  onTakes: () => void
}

/** The episode's player, or what stands in its place while there is nothing to play. */
function Listen({ episode, attach, clock, sound, waiting, onRetry, onTakes }: ListenProps) {
  const words = EPISODES.audio
  const take = audioOf(episode)
  const chapter = useMoment(clock, (seconds, moving) =>
    moving || seconds > 0 ? (chapterAt(episode.chapters, seconds)?.title ?? null) : null,
  )

  if (take === undefined) {
    return (
      <EmptyState
        icon="record"
        title={words.noneTitle}
        description={words.noneBody}
        headingLevel={3}
        action={<Button variant="soft" label={words.noneAction} onClick={onTakes} />}
      />
    )
  }
  if (sound.status === 'loading' || waiting) {
    return (
      <Inline gap={3} align="center">
        <Spinner label={words.preparing} />
        <Text tone="secondary">{words.preparing}</Text>
      </Inline>
    )
  }
  if (sound.status === 'failed') {
    return (
      <Alert
        tone="danger"
        title={words.failedTitle}
        action={
          <Button variant="soft" size="sm" icon="refresh" label={words.retry} onClick={onRetry} />
        }
      >
        {words.failedBody}
      </Alert>
    )
  }
  return (
    <Stack gap={3}>
      <div ref={attach}>
        <AudioPlayer
          src={sound.url}
          label={words.label(episode.title)}
          duration={sound.seconds}
          messages={{
            play: words.play,
            pause: words.pause,
            scrubber: words.scrubber,
            position: words.position,
            failed: words.failed,
          }}
        />
      </div>
      <Inline gap={3} align="center" justify="between" wrap>
        <Text size="sm" tone="secondary">
          {words.from(take.name)}
        </Text>
        {chapter === null ? null : (
          <Text size="sm" tone="secondary">
            {words.nowChapter(chapter)}
          </Text>
        )}
      </Inline>
    </Stack>
  )
}

function EpisodeBody({ episode }: { episode: Episode }) {
  const words = EPISODES
  const { state, dispatch, now, pace } = useStudio()
  const patch = useEpisodePatch(episode.id)
  const undoable = useUndoable()
  const asked = useParam('tab')
  const tab: Tab = TABS.includes(asked as Tab) ? (asked as Tab) : 'chapters'
  const [scheduling, setScheduling] = useState(false)
  const [covering, setCovering] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [casting, setCasting] = useState(false)

  const take = audioOf(episode)
  const flaky = episode.id === FLAKY_EPISODE
  const fails = flaky && !state.retried.includes(episode.id)
  const sound = useSound(take, { delayMs: pace.soundMs, fail: fails })
  const player = usePlayer(sound.status === 'ready' ? sound.url : null)
  const total = secondsOf(episode)
  const blocker = blockerOf(episode)
  const cover = pictureOf(state, episode.coverId)
  const link = `${window.location.origin}${paths.episode(episode.id)}`
  const setTab = (next: string) =>
    navigate(withParams({ tab: next === 'chapters' ? null : next }), { replace: true })

  const publish = () => {
    undoable(words.release.toasts.published, words.release.toasts.undo, words.release.toasts.undone)
    patch({ state: 'published', publishedAt: now(), publishAt: null }, 'published')
  }
  const draft = () => {
    undoable(words.release.toasts.drafted, words.release.toasts.undo, words.release.toasts.undone)
    patch({ state: 'draft', publishAt: null, publishedAt: null }, 'drafted')
  }
  const duplicate = () => {
    const at = now()
    const id = `episode-${Date.parse(at)}`
    const title = words.page.copyOf(episode.title)
    dispatch({
      type: 'createEpisode',
      episode: {
        ...episode,
        id,
        number: nextNumber(state.episodes),
        title,
        state: 'draft',
        publishAt: null,
        publishedAt: null,
        plays: 0,
        updatedAt: at,
      },
    })
    toast.success(words.page.duplicated(title), { durationMs: 4000 })
    navigate(paths.episode(id))
  }

  const publishEntry: MenuEntry = {
    label: words.release.publish,
    icon: 'send',
    disabled: blocker !== null,
    onSelect: publish,
  }
  const draftEntry: MenuEntry = { label: words.release.unpublish, icon: 'undo', onSelect: draft }

  return (
    <>
      <DetailPage
        title={episode.title}
        titleEdit={
          <InlineEdit
            label={words.page.rename.label}
            value={episode.title}
            required
            maxLength={80}
            messages={{
              edit: words.page.rename.edit,
              save: words.page.rename.save,
              cancel: words.page.rename.cancel,
            }}
            onCommit={(title) => patch({ title: title.trim() })}
          />
        }
        backLabel={words.page.back}
        onBack={() => goBack(paths.episodes)}
        meta={
          <Inline gap={3} align="center" wrap>
            <StateBadge state={episode.state} />
            <Text size="sm" tone="secondary">
              {words.page.number(episode.number)}
            </Text>
            <PersonLink id={episode.hostId} avatar />
            {total > 0 ? (
              <Text size="sm" tone="secondary">
                {words.page.length(lengthText(total))}
              </Text>
            ) : null}
            <Text size="sm" tone="secondary">
              {words.page.updated} <RelativeTime value={episode.updatedAt} />
            </Text>
          </Inline>
        }
        actions={
          <>
            <CopyButton value={link} label={words.page.share} copiedLabel={words.page.shared} />
            {episode.state === 'published' ? null : (
              <SplitButton
                label={
                  episode.state === 'scheduled' ? words.release.reschedule : words.release.schedule
                }
                icon="calendar"
                menuLabel={words.release.menu}
                disabled={blocker !== null}
                onClick={() => setScheduling(true)}
                entries={
                  episode.state === 'scheduled' ? [publishEntry, draftEntry] : [publishEntry]
                }
              />
            )}
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  iconOnly
                  icon="overflow"
                  label={words.page.more}
                />
              }
              items={[
                { label: words.page.duplicate, icon: 'duplicate', onSelect: duplicate },
                ...(episode.state === 'published' ? [draftEntry] : []),
                { kind: 'separator' },
                {
                  label: words.page.delete,
                  icon: 'delete',
                  tone: 'danger',
                  onSelect: () => setDeleting(true),
                },
              ]}
            />
          </>
        }
        aside={
          <>
            <Card title={words.release.card}>
              <Stack gap={4}>
                <DescriptionList
                  items={[
                    ...(episode.state === 'scheduled' && episode.publishAt !== null
                      ? [
                          { term: words.release.goesOut, detail: dayTimeText(episode.publishAt) },
                          {
                            term: words.release.in,
                            detail: (
                              <Countdown
                                until={episode.publishAt}
                                label={words.release.countdown}
                                largestUnit="day"
                              />
                            ),
                          },
                        ]
                      : []),
                    ...(episode.state === 'published' && episode.publishedAt !== null
                      ? [
                          { term: words.release.wentOut, detail: dayTimeText(episode.publishedAt) },
                          { term: words.release.plays, detail: countText(episode.plays) },
                        ]
                      : []),
                    ...(episode.state === 'draft'
                      ? [{ term: words.release.goesOut, detail: words.release.notScheduled }]
                      : []),
                  ]}
                />
                {blocker !== null && episode.state !== 'published' ? (
                  <Alert tone="info">{words.release.blocked[blocker]}</Alert>
                ) : null}
              </Stack>
            </Card>
            <Card title={words.checklist.card}>
              <Stack gap={4}>
                <Progress value={progressOf(episode)} label={words.checklist.progress} />
                <Text size="sm" tone="secondary">
                  {words.checklist.done(episode.done.length, CHECKLIST.length)}
                </Text>
                <Stack gap={2}>
                  {CHECKLIST.map((step) => (
                    <Checkbox
                      key={step}
                      label={words.checklist.steps[step]}
                      checked={episode.done.includes(step)}
                      onCheckedChange={(checked) =>
                        patch({
                          done: CHECKLIST.filter((held) =>
                            held === step ? checked === true : episode.done.includes(held),
                          ),
                        })
                      }
                    />
                  ))}
                </Stack>
              </Stack>
            </Card>
            <Card title={words.cover.card}>
              <Stack gap={3} align="start">
                {cover === undefined ? (
                  <Text size="sm" tone="secondary">
                    {words.cover.none}
                  </Text>
                ) : (
                  <>
                    <PictureImage picture={cover} aspectRatio={1} loadingLabel={cover.name} />
                    <Link href={paths.photo(cover.id)}>{cover.name}</Link>
                  </>
                )}
                <Inline gap={2}>
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    label={cover === undefined ? words.cover.choose : words.cover.change}
                    onClick={() => setCovering(true)}
                  />
                  {cover === undefined ? null : (
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      label={words.cover.remove}
                      onClick={() => patch({ coverId: null })}
                    />
                  )}
                </Inline>
              </Stack>
            </Card>
            <Card title={words.people.card}>
              <Stack gap={3} align="start">
                <DescriptionList
                  items={[
                    { term: words.people.host, detail: <PersonLink id={episode.hostId} avatar /> },
                    {
                      term: words.people.guests,
                      detail:
                        episode.guests.length === 0
                          ? words.people.noGuests
                          : episode.guests.join(', '),
                    },
                  ]}
                />
                <Button
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  label={words.people.change}
                  onClick={() => setCasting(true)}
                />
              </Stack>
            </Card>
          </>
        }
      >
        <Stack gap={6}>
          <FormField label={words.page.summary.label}>
            <InlineEdit
              label={words.page.summary.label}
              value={episode.summary}
              placeholder={words.page.summary.placeholder}
              maxLength={200}
              messages={{
                edit: words.page.summary.edit,
                save: words.page.summary.save,
                cancel: words.page.summary.cancel,
              }}
              onCommit={(summary) => patch({ summary: summary.trim() })}
            />
          </FormField>
          <Card title={words.audio.card}>
            <Listen
              episode={episode}
              attach={player.attach}
              clock={player.clock}
              sound={sound}
              waiting={flaky && !fails && sound.status === 'failed'}
              onRetry={() => dispatch({ type: 'retried', id: episode.id })}
              onTakes={() => setTab('takes')}
            />
          </Card>
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'chapters', label: words.tabs.chapters, count: episode.chapters.length },
              { value: 'notes', label: words.tabs.notes },
              { value: 'transcript', label: words.tabs.transcript },
              { value: 'takes', label: words.tabs.takes, count: episode.takes.length },
            ]}
          >
            <Tabs.Content value="chapters">
              <Chapters episode={episode} player={player} total={total} />
            </Tabs.Content>
            <Tabs.Content value="notes">
              <Notes episode={episode} />
            </Tabs.Content>
            <Tabs.Content value="transcript">
              <Transcript episode={episode} player={player} total={total} />
            </Tabs.Content>
            <Tabs.Content value="takes">
              <Takes episode={episode} />
            </Tabs.Content>
          </Tabs>
        </Stack>
      </DetailPage>
      {scheduling ? (
        <Schedule
          episode={episode}
          onClose={() => setScheduling(false)}
          onSave={(publishAt) => {
            undoable(
              words.release.toasts.scheduled(dayTimeText(publishAt)),
              words.release.toasts.undo,
              words.release.toasts.undone,
            )
            patch({ state: 'scheduled', publishAt, publishedAt: null }, 'scheduled')
            setScheduling(false)
          }}
        />
      ) : null}
      {covering ? (
        <CoverChoice
          episode={episode}
          onClose={() => setCovering(false)}
          onSave={(coverId) => {
            patch({ coverId })
            setCovering(false)
          }}
        />
      ) : null}
      {casting ? (
        <PeopleForm
          episode={episode}
          onClose={() => setCasting(false)}
          onSave={(hostId, guests) => {
            patch({ hostId, guests })
            setCasting(false)
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        tone="danger"
        title={words.remove.title(episode.title)}
        description={
          episode.state === 'published'
            ? `${words.remove.description} ${words.remove.published}`
            : words.remove.description
        }
        confirmLabel={words.remove.confirm}
        cancelLabel={words.remove.cancel}
        onConfirm={() => {
          undoable(words.remove.done(episode.title), words.remove.undo, words.remove.undone)
          dispatch({ type: 'deleteEpisode', id: episode.id })
          navigate(paths.episodes)
        }}
      />
    </>
  )
}

export interface EpisodePageProps {
  episodeId: string
}

/**
 * One episode: its player, its chapters, show notes, transcript and takes, and beside them its
 * release, its production checklist, its cover and who is on it.
 */
export function EpisodePage({ episodeId }: EpisodePageProps) {
  const { state } = useStudio()
  const episode = episodeOf(state, episodeId)
  if (episode === undefined) {
    return (
      <Missing
        title={EPISODES.page.missing.title}
        body={EPISODES.page.missing.body}
        href={paths.episodes}
        action={EPISODES.page.missing.action}
      />
    )
  }
  return <EpisodeBody episode={episode} />
}
