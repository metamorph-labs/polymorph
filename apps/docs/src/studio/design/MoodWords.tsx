import type { Palette, System } from '@polymorph/project'
import type { ReadWord } from '@polymorph/project/propose'
import {
  Badge,
  Button,
  FormField,
  Grid,
  Heading,
  Inline,
  Stack,
  Switch,
  Text,
  Textarea,
} from '@polymorph/react-ui'
import { useEffect, useRef, useState } from 'react'

import { REGISTRY } from '../../registry'
import { startStudioEngine, type Pins, type StudioEngine } from '../engine/client'
import { useDesign } from './context'
import { compact } from './edit'
import { contrasting, lookOps, lookWords, type Look, type Proposer } from './looks'
import { LookSample } from './Samples'

/**
 * Mood words: a designer describes the look in their own words, and the proposer answers with
 * three looks drawn side by side on a small screen. One starts from the house system the words
 * fit best, and two from house systems far from it, so the three differ. "Use this look" makes
 * the pairing being edited that look, as one step of the history.
 */

const WORD_GROUPS = [
  { reading: 'read', label: 'Words used', tone: 'success' },
  { reading: 'unknown', label: 'Words not understood', tone: 'warning' },
  { reading: 'unread', label: 'Words known that changed nothing', tone: 'neutral' },
] as const

function WordsRead({ words }: { words: readonly ReadWord[] }) {
  return (
    <Stack gap={2}>
      {WORD_GROUPS.map(({ reading, label, tone }) => {
        const found = words.filter((word) => word.reading === reading)
        if (found.length === 0) return null
        return (
          <Inline key={reading} gap={2} wrap align="center">
            <Text size="sm" tone="secondary">
              {`${label}:`}
            </Text>
            {found.map((word) => (
              <Badge key={`${String(word.start)}-${word.text}`} tone={tone} variant="soft">
                {word.text}
              </Badge>
            ))}
          </Inline>
        )
      })}
    </Stack>
  )
}

export function MoodWords({ engine }: { engine?: Proposer }) {
  const { system, palette, change, errorAt } = useDesign()
  const [words, setWords] = useState('')
  const [looks, setLooks] = useState<Look[] | null>(null)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | undefined>(undefined)
  const [dark, setDark] = useState(false)
  const [used, setUsed] = useState<number | null>(null)
  // A brand's exact colours carry into the looks unless the designer lets them go.
  const [keepPins, setKeepPins] = useState(true)
  const pinned = Object.values(palette.pins ?? {}).some(
    (mode) => mode !== undefined && Object.keys(mode).length > 0,
  )
  // The engine the page passes, or one the panel starts on first use and stops when it goes.
  const own = useRef<StudioEngine | null>(null)
  useEffect(
    () => () => {
      own.current?.close()
      own.current = null
    },
    [],
  )
  const proposer = (): Proposer => {
    if (engine !== undefined) return engine
    own.current ??= startStudioEngine(REGISTRY)
    return own.current
  }

  const show = async () => {
    const text = words.trim()
    if (text === '') return
    setPending(true)
    setFailure(undefined)
    setUsed(null)
    try {
      const pins = pinned && keepPins ? (palette.pins as Pins) : undefined
      const first = await proposer().propose(text, pins)
      const rest = await Promise.all(
        contrasting(first.basedOn.system).map((base) =>
          proposer().propose(text, pins, { system: base }),
        ),
      )
      setLooks(
        [first, ...rest].map((answer) => ({
          answer,
          system: answer.system as System,
          palette: answer.palette as Palette,
        })),
      )
    } catch (error) {
      setFailure(
        `The looks could not be made: ${error instanceof Error ? error.message : String(error)}`,
      )
    } finally {
      setPending(false)
    }
  }

  const use = (look: Look, index: number) => {
    const refused = change(
      `look-${String(index)}`,
      lookOps(look, system, palette),
      `Used a look: ${words.trim()}`,
    )
    if (refused.length === 0) setUsed(index)
  }

  return (
    <Stack gap={4}>
      <FormField
        label="Describe the look"
        description="Use your own words: calm, warm and editorial; bold with round corners; quiet, for a bank."
        {...(failure === undefined ? {} : { error: failure })}
      >
        <Textarea rows={2} value={words} onChange={(text) => setWords(text)} />
      </FormField>
      {looks === null ? null : <WordsRead words={looks[0]?.answer.words ?? []} />}
      {pinned ? (
        <Switch
          label="Keep the colours you pinned"
          checked={keepPins}
          onCheckedChange={setKeepPins}
        />
      ) : null}
      <Inline gap={3} wrap align="center">
        <Button
          label="Show three looks"
          disabled={words.trim() === ''}
          loading={pending}
          onClick={() => void show()}
        />
        {looks === null ? null : (
          <Switch label="Show them in dark mode" checked={dark} onCheckedChange={setDark} />
        )}
      </Inline>
      {looks === null ? null : (
        <Grid columns={3} minColumns={3} gap={3}>
          {looks.map((look, index) => {
            const spot = `look-${String(index)}`
            const error = errorAt(spot)
            return (
              <Stack key={`${look.answer.basedOn.system}-${String(index)}`} gap={3}>
                <Stack gap={1}>
                  <Heading level={3} size="md">{`Look ${String(index + 1)}`}</Heading>
                  <Text size="sm" tone="secondary">
                    {`Starts from ${look.answer.basedOn.system}`}
                  </Text>
                </Stack>
                <Stack gap={3}>
                  <LookSample
                    system={look.system}
                    palette={look.palette}
                    mode={dark ? 'dark' : 'light'}
                  />
                  <Text size="sm" tone="secondary">
                    {lookWords(look)}
                  </Text>
                  {look.answer.lawful ? null : (
                    <Text size="sm">
                      {`This look breaks a rule: ${compact(look.answer.faults)}${pinned && keepPins ? ' Try it without the colours you pinned.' : ''}`}
                    </Text>
                  )}
                  {error === undefined ? null : <Text size="sm">{error}</Text>}
                  <Inline gap={2} align="center">
                    <Button
                      label="Use this look"
                      variant="soft"
                      aria-label={`Use this look, look ${String(index + 1)}`}
                      disabled={!look.answer.lawful}
                      onClick={() => use(look, index)}
                    />
                    {used === index ? <Badge tone="success">In use</Badge> : null}
                  </Inline>
                </Stack>
              </Stack>
            )
          })}
        </Grid>
      )}
    </Stack>
  )
}
