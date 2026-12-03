import { useEffect, useRef, useState } from 'react'

import {
  EmptyState,
  FormField,
  Inline,
  InlineEdit,
  List,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  toast,
} from '@polymorph/react-ui'

import { clockText } from '../../format'
import { byStart, lineAt } from '../../logic/episodes'
import { useMoment } from '../../parts/player'
import { preferencesOf, useStudio } from '../../state/store'
import { EPISODES } from '../../words'
import { useEpisodePatch, type PartProps } from './shared'

type Mode = 'read' | 'edit'

/**
 * What is said in an episode, line by line. Reading, the line being spoken is marked and kept
 * in view, and a press on a line moves the player to it. Correcting, each line is edited in
 * place.
 */
export function Transcript({ episode, player, total }: PartProps) {
  const words = EPISODES.transcript
  const { state, dispatch } = useStudio()
  const patch = useEpisodePatch(episode.id)
  const [mode, setMode] = useState<Mode>('read')
  const follow = preferencesOf(state).follow
  const lines = byStart(episode.transcript)
  const spoken = useMoment(player.clock, (seconds, playing) =>
    total > 0 && (playing || seconds > 0) ? (lineAt(lines, seconds)?.id ?? null) : null,
  )
  const playing = useMoment(player.clock, (_seconds, held) => held)
  const frame = useRef<HTMLDivElement>(null)

  // The List marks its current item, and the browser brings that item into view. A person who
  // asks for less motion gets the jump without the glide.
  useEffect(() => {
    if (!follow || !playing || spoken === null || mode !== 'read') return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    frame.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [follow, playing, spoken, mode])

  if (lines.length === 0) {
    return (
      <EmptyState
        icon="comment"
        title={words.emptyTitle}
        description={words.emptyBody}
        headingLevel={3}
      />
    )
  }

  return (
    <Stack gap={4}>
      <Inline gap={4} align="center" justify="between" wrap>
        <SegmentedControl
          size="sm"
          label={words.mode}
          value={mode}
          onChange={(next) => setMode(next as Mode)}
          options={[
            { value: 'read', label: words.read },
            { value: 'edit', label: words.edit },
          ]}
        />
        <Switch
          label={words.follow}
          checked={follow}
          onCheckedChange={(next) => dispatch({ type: 'preferences', patch: { follow: next } })}
        />
      </Inline>
      {mode === 'read' ? (
        <Stack gap={3}>
          <Text size="sm" tone="secondary">
            {words.hint}
          </Text>
          <div ref={frame}>
            <List label={words.label}>
              {lines.map((line) => (
                <List.Item
                  key={line.id}
                  title={line.text}
                  description={words.line(line.speaker, clockText(line.start))}
                  meta={spoken === line.id ? words.speaking : undefined}
                  current={spoken === line.id}
                  onSelect={() => player.seek(line.start)}
                />
              ))}
            </List>
          </div>
        </Stack>
      ) : (
        <Stack gap={4}>
          {lines.map((line) => {
            const label = words.lineLabel(line.speaker, clockText(line.start))
            return (
              <FormField key={line.id} label={label}>
                <InlineEdit
                  label={label}
                  value={line.text}
                  required
                  maxLength={240}
                  messages={{ edit: words.editLine, save: words.save, cancel: words.cancel }}
                  onCommit={(text) => {
                    patch({
                      transcript: episode.transcript.map((held) =>
                        held.id === line.id ? { ...held, text: text.trim() } : held,
                      ),
                    })
                    toast({ title: words.saved, durationMs: 3000 })
                  }}
                />
              </FormField>
            )
          })}
        </Stack>
      )}
    </Stack>
  )
}
