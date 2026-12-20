import {
  readability,
  tokenTable,
  type Built,
  type Operation,
  type Pairing,
  type Project,
} from '@polymorph/project'
import { Alert, Stack, Tabs, Text } from '@polymorph/react-ui'
import type { Mode } from '@polymorph/theme'
import { useMemo, useState } from 'react'

import { REGISTRY } from '../../registry'
import { DesignContext, type Design } from './context'
import { builtReasons, compact, faultWords, operationWords, tryChange, type Dispatch } from './edit'
import type { Proposer } from './looks'
import { MoodWords } from './MoodWords'
import { MoreControls } from './MoreControls'
import { SimpleControls } from './SimpleControls'
import { advancedSpots, placeFaults, SIMPLE_SPOTS } from './spots'
import { SystemPicker } from './SystemPicker'
import { TokenTable } from './TokenTable'

/**
 * Studio's design panel: where a designer makes a system and a palette their own. It edits one
 * pairing of a project through operations only. Every change is tried first, and one the
 * project's checker or the theme's laws refuse is not handed to the store: the panel says why
 * beside the control that made it.
 *
 * The panel holds no project of its own. The page passes the project, the pairing to edit and
 * the store's `dispatch`, and the project that comes back after a change is the one the panel
 * draws next.
 */
export interface DesignPanelProps {
  project: Project
  /** The system and the palette the panel edits. */
  pairing: Pairing
  dispatch: Dispatch
  /** Called with the pairing to edit when the designer picks, copies or renames a system. */
  onPairingChange?: (pairing: Pairing) => void
  /** The engine that proposes looks from words. The panel starts its own when none is given. */
  engine?: Proposer
}

/** The panel's tabs. */
const TABS = [
  { value: 'look', label: 'Look' },
  { value: 'words', label: 'Mood words' },
  { value: 'tokens', label: 'Tokens' },
]

export function DesignPanel({
  project,
  pairing,
  dispatch,
  onPairingChange,
  engine,
}: DesignPanelProps) {
  const [refusal, setRefusal] = useState<{ spot: string; reasons: readonly string[] } | null>(null)
  const [tab, setTab] = useState('look')
  const system = project.systems[pairing.system]
  const palette = project.palettes[pairing.palette]

  const verdict = useMemo(() => readability(project, pairing, REGISTRY), [project, pairing])
  const resolved = useMemo(() => {
    const result = tokenTable(project, pairing, REGISTRY)
    return result.ok ? result.table : null
  }, [project, pairing])
  const placed = useMemo(
    () =>
      system === undefined || palette === undefined
        ? { bySpot: new Map(), unplaced: verdict.faults }
        : placeFaults(verdict.faults, [...SIMPLE_SPOTS, ...advancedSpots(system, palette)]),
    [verdict, system, palette],
  )

  if (system === undefined || palette === undefined) {
    return (
      <Alert tone="warning" title="This pairing is not in the project">
        {`The project has no ${system === undefined ? `system “${pairing.system}”` : `palette “${pairing.palette}”`}.`}
      </Alert>
    )
  }

  const values =
    resolved === null
      ? null
      : {
          light: new Map(resolved.light.map((row) => [row.name, row.value])),
          dark: new Map(resolved.dark.map((row) => [row.name, row.value])),
        }

  const change: Design['change'] = (spot, ops: Built | readonly Operation[], label, tag) => {
    const refuse = (reasons: readonly string[]) => {
      setRefusal({ spot, reasons })
      return reasons
    }
    const group = 'ok' in ops ? (ops.ok ? ops.ops : null) : ops
    if (group === null) return refuse(builtReasons(ops as Built))
    if (group.length === 0) return []
    const tried = tryChange(project, pairing, group, verdict)
    if (!tried.ok) return refuse(tried.reasons)
    const answer = dispatch(group, { label, ...(tag === undefined ? {} : { tag }) })
    if (answer !== undefined && !answer.ok) return refuse(answer.faults.map(operationWords))
    setRefusal(null)
    return []
  }

  const errorAt: Design['errorAt'] = (spot) => {
    const reasons = [
      ...(refusal?.spot === spot ? [compact(refusal.reasons)] : []),
      ...((placed.bySpot.get(spot)?.length ?? 0) === 0
        ? []
        : [compact((placed.bySpot.get(spot) ?? []).map(faultWords))]),
    ]
    return reasons.length === 0 ? undefined : reasons.join(' ')
  }

  const design: Design = {
    project,
    pairing,
    system,
    palette,
    table: resolved,
    token: (mode: Mode, name: string) => values?.[mode].get(name),
    placed,
    change,
    errorAt,
  }

  const count = verdict.faults.length
  return (
    <DesignContext value={design}>
      <Stack gap={5}>
        <SystemPicker {...(onPairingChange === undefined ? {} : { onPairingChange })} />
        {count === 0 ? (
          <Text size="sm" tone="secondary">
            {`Everything is readable: ${String(verdict.checked)} pairs of colours pass the contrast rules.`}
          </Text>
        ) : (
          <Alert
            tone="warning"
            title={count === 1 ? '1 thing to fix' : `${String(count)} things to fix`}
          >
            {placed.unplaced.length > 0
              ? compact(placed.unplaced.map(faultWords))
              : SIMPLE_SPOTS.some((spot) => placed.bySpot.has(spot.id))
                ? 'Each one is shown beside the setting that causes it.'
                : 'Each one is shown beside the setting that causes it, under More controls.'}
          </Alert>
        )}
        <Tabs tabs={TABS} value={tab} onChange={setTab} keepMounted>
          <Tabs.Content value="look">
            <Stack gap={6}>
              <SimpleControls />
              <MoreControls />
            </Stack>
          </Tabs.Content>
          <Tabs.Content value="words">
            <MoodWords {...(engine === undefined ? {} : { engine })} />
          </Tabs.Content>
          <Tabs.Content value="tokens">
            <TokenTable />
          </Tabs.Content>
        </Tabs>
      </Stack>
    </DesignContext>
  )
}
