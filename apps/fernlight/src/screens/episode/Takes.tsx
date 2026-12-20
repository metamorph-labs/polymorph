import { useState } from 'react'

import {
  Alert,
  AudioPlayer,
  Badge,
  Button,
  Card,
  Drawer,
  DurationInput,
  EmptyState,
  FormField,
  Grid,
  Heading,
  Inline,
  InlineEdit,
  Menu,
  RecordButton,
  RelativeTime,
  Slider,
  Spinner,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Episode, Take } from '../../data/types'
import { clockText, lengthText } from '../../format'
import { clampTrim, takeSeconds } from '../../logic/episodes'
import { PersonLink } from '../../parts/Person'
import { useRecorder, type Recorded } from '../../parts/recorder'
import { putBlob } from '../../state/blobs'
import { useSound } from '../../state/sounds'
import { useStudio } from '../../state/store'
import { EPISODES } from '../../words'
import { useEpisodePatch, useUndoable } from './shared'

const UNITS = ['minutes', 'seconds'] as const

interface TrimFormProps {
  take: Take
  onSave: (trim: Take['trim']) => void
  onClose: () => void
}

/** The part of a take to keep, by a two-ended slider or by typing each end. */
function TrimForm({ take, onSave, onClose }: TrimFormProps) {
  const words = EPISODES.takes.trimForm
  const whole = Math.max(1, Math.floor(take.sound.seconds))
  const [range, setRange] = useState<[number, number]>(() => {
    const held = clampTrim(take.trim?.start ?? 0, take.trim?.end ?? whole, whole)
    return [held.start, held.end]
  })
  const set = (start: number, end: number) => {
    const held = clampTrim(start, end, whole)
    setRange([held.start, held.end])
  }
  const [start, end] = range

  return (
    <Drawer
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={words.title(take.name)}
      description={words.about(lengthText(take.sound.seconds))}
      closeLabel={words.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button
            variant="outline"
            tone="neutral"
            label={words.reset}
            disabled={take.trim === null}
            onClick={() => onSave(null)}
          />
          <Button
            label={words.save}
            onClick={() => onSave(start === 0 && end === whole ? null : { start, end })}
          />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={words.range}>
          <Slider
            range
            min={0}
            max={whole}
            step={1}
            value={range}
            onChange={([from, to]) => set(from, to)}
            showValue
            formatValue={clockText}
          />
        </FormField>
        <Grid columns={2} gap={4}>
          <FormField label={words.start}>
            <DurationInput
              value={start}
              onChange={(next) => set(next ?? 0, end)}
              units={UNITS}
              min={0}
              max={whole - 1}
              messages={{ empty: words.empty }}
            />
          </FormField>
          <FormField label={words.end}>
            <DurationInput
              value={end}
              onChange={(next) => set(start, next ?? whole)}
              units={UNITS}
              min={1}
              max={whole}
              messages={{ empty: words.empty }}
            />
          </FormField>
        </Grid>
        <Text tone="secondary">{words.kept(lengthText(end - start))}</Text>
      </Stack>
    </Drawer>
  )
}

interface TakeCardProps {
  episode: Episode
  take: Take
  onTrim: () => void
}

/** One take: its name, who recorded it, its player, and what can be done with it. */
function TakeCard({ episode, take, onTrim }: TakeCardProps) {
  const words = EPISODES.takes
  const { pace } = useStudio()
  const patch = useEpisodePatch(episode.id)
  const undoable = useUndoable()
  const sound = useSound(take, { delayMs: pace.soundMs })
  const chosen = episode.audioTakeId === take.id
  const seconds = takeSeconds(take)

  return (
    <Card as="article">
      <Stack gap={4}>
        <Inline gap={3} align="center" justify="between" wrap>
          <Inline gap={2} align="center" wrap>
            <InlineEdit
              label={words.rename.label}
              value={take.name}
              required
              maxLength={40}
              messages={{
                edit: words.rename.edit,
                save: words.rename.save,
                cancel: words.rename.cancel,
              }}
              onCommit={(name) =>
                patch({
                  takes: episode.takes.map((held) =>
                    held.id === take.id ? { ...held, name: name.trim() } : held,
                  ),
                })
              }
            />
            {chosen ? <Badge tone="accent">{words.isAudio}</Badge> : null}
            {take.trim === null ? null : <Badge variant="outline">{words.trimmed}</Badge>}
          </Inline>
          <Inline gap={2} align="center">
            <Button
              variant="soft"
              size="sm"
              label={words.use}
              disabled={chosen}
              onClick={() => {
                patch({ audioTakeId: take.id })
                toast.success(words.used(take.name), { durationMs: 4000 })
              }}
            />
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.trim}
              onClick={onTrim}
            />
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="overflow"
                  label={words.more(take.name)}
                />
              }
              items={[
                {
                  label: words.delete,
                  icon: 'delete',
                  tone: 'danger',
                  onSelect: () => {
                    undoable(words.deleted(take.name), words.undo, words.undone)
                    patch({
                      takes: episode.takes.filter((held) => held.id !== take.id),
                      audioTakeId: chosen ? null : episode.audioTakeId,
                    })
                  },
                },
              ]}
            />
          </Inline>
        </Inline>
        <Inline gap={3} align="center" wrap>
          <PersonLink id={take.by} avatar />
          <Text size="sm" tone="secondary">
            <RelativeTime value={take.at} /> · {words.length(lengthText(seconds))}
          </Text>
        </Inline>
        {sound.status === 'loading' ? (
          <Inline gap={2} align="center">
            <Spinner label={words.preparing} />
            <Text size="sm" tone="secondary">
              {words.preparing}
            </Text>
          </Inline>
        ) : sound.status === 'failed' ? (
          <Alert tone="warning">{words.failed}</Alert>
        ) : (
          <AudioPlayer
            src={sound.url}
            label={words.player(take.name)}
            duration={sound.seconds}
            messages={{
              play: EPISODES.audio.play,
              pause: EPISODES.audio.pause,
              scrubber: EPISODES.audio.scrubber,
              position: EPISODES.audio.position,
              failed: EPISODES.audio.failed,
            }}
          />
        )}
      </Stack>
    </Card>
  )
}

/**
 * An episode's takes. A take is recorded from the microphone, which the browser is asked for
 * only when the person presses record. Each take is played, renamed, trimmed, deleted, or made
 * the episode's audio.
 */
export function Takes({ episode }: { episode: Episode }) {
  const words = EPISODES.takes
  const { state, now } = useStudio()
  const patch = useEpisodePatch(episode.id)
  const [trimming, setTrimming] = useState<string | null>(null)
  const [full, setFull] = useState(false)

  const recorder = useRecorder(async (recorded: Recorded) => {
    const at = now()
    const id = `take-${Date.now()}`
    await putBlob(id, recorded.blob)
    const name = words.record.name(episode.takes.length + 1)
    patch(
      {
        takes: [
          ...episode.takes,
          {
            id,
            name,
            by: state.me ?? '',
            at,
            sound: {
              kind: 'blob',
              id,
              seconds: Math.round(recorded.seconds * 10) / 10,
              bytes: recorded.blob.size,
            },
            trim: null,
          },
        ],
      },
      'recorded',
    )
    setFull(recorded.full)
    toast.success(words.record.saved(name), { durationMs: 4000 })
  })

  const fault = recorder.fault
  const trimmed = episode.takes.find((take) => take.id === trimming)
  const status =
    recorder.status === 'asking'
      ? words.record.asking
      : recorder.status === 'recording'
        ? words.record.recording
        : recorder.status === 'saving'
          ? words.record.saving
          : full
            ? words.record.limit
            : words.record.idle

  return (
    <Stack gap={6}>
      <Card title={words.record.card} headingLevel={3}>
        <Stack gap={4}>
          <Text size="sm" tone="secondary">
            {words.record.about}
          </Text>
          {fault === null ? null : (
            <Alert
              tone={fault === 'failed' ? 'danger' : 'warning'}
              title={words.record.errors[fault].title}
              onDismiss={recorder.clearFault}
              dismissLabel={words.record.dismiss}
            >
              {words.record.errors[fault].body}
            </Alert>
          )}
          <Inline gap={4} align="center" wrap>
            <RecordButton
              label={words.record.start}
              stopLabel={words.record.stop}
              recording={recorder.status === 'recording'}
              elapsed={recorder.elapsed}
              level={recorder.level}
              disabled={recorder.status === 'asking' || recorder.status === 'saving'}
              onStart={() => {
                setFull(false)
                recorder.start()
              }}
              onStop={recorder.stop}
            />
            <Text size="sm" tone="secondary">
              {status}
            </Text>
          </Inline>
        </Stack>
      </Card>
      <Stack gap={3}>
        <Heading level={3}>{words.list}</Heading>
        {episode.takes.length === 0 ? (
          <EmptyState
            icon="record"
            title={words.emptyTitle}
            description={words.emptyBody}
            headingLevel={4}
          />
        ) : (
          [...episode.takes]
            .reverse()
            .map((take) => (
              <TakeCard
                key={take.id}
                episode={episode}
                take={take}
                onTrim={() => setTrimming(take.id)}
              />
            ))
        )}
      </Stack>
      {trimmed === undefined ? null : (
        <TrimForm
          key={trimmed.id}
          take={trimmed}
          onClose={() => setTrimming(null)}
          onSave={(trim) => {
            patch({
              takes: episode.takes.map((held) =>
                held.id === trimmed.id ? { ...held, trim } : held,
              ),
            })
            setTrimming(null)
            toast.success(
              trim === null
                ? words.trimForm.wasReset
                : words.trimForm.saved(lengthText(trim.end - trim.start)),
              { durationMs: 4000 },
            )
          }}
        />
      )}
    </Stack>
  )
}
