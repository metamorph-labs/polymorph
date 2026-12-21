import {
  decide,
  DENSITIES,
  isBlockAddress,
  memberOf,
  nodesOf,
  RADIUS_STEPS,
  type Project,
  type Wish,
} from '@polymorph/project'
import { Alert, Button, FormField, Heading, Inline, Select, Stack, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import { REGISTRY } from '../../registry'
import { faultWords } from '../blocks/words'
import type { Inspected, InspectorSectionProps } from '../inspector/sections'
import { OneOffQuestion } from './OneOffQuestion'
import { capitalised, wishWords } from './words'

/**
 * The inspector's Adjust section: corners, padding, density and the opposite tone for one element,
 * beyond what its member's own props offer. A wish the member takes as its own prop is made at
 * once. Any other asks the one-off question first: just here, or in the system.
 */

/** The screen that holds an element of its own, by the element's id. */
function screenHolding(project: Project, id: string) {
  for (const screenId of project.manifest.screens) {
    const screen = project.screens[screenId]
    if (screen === undefined) continue
    const found = nodesOf(screen.root).find(({ node }) => node.id === id)
    if (found !== undefined) return { screen, node: found.node }
  }
  return null
}

/** The element the section adjusts: one element of a screen's own, not a placement. */
function adjusted(project: Project, selection: readonly string[]) {
  const [id] = selection
  if (selection.length !== 1 || id === undefined || isBlockAddress(id) || !id.startsWith('n_')) {
    return null
  }
  const held = screenHolding(project, id)
  if (held === null || '$block' in held.node || held.screen.root.id === id) return null
  return { screen: held.screen, id, member: memberOf(held.node.component) }
}

/** Whether the section shows: one element of a screen, not a placed block, is selected. */
export function showsAdjust(selection: Inspected, project: Project): boolean {
  return adjusted(project, selection.ids) !== null
}

const RADIUS_OPTIONS = RADIUS_STEPS.map((step) => ({
  value: step,
  label: capitalised(wishWords({ kind: 'radius', step })),
}))
const SPACE_OPTIONS = Array.from({ length: 11 }, (_, step) => ({
  value: String(step),
  label: `Step ${step}`,
}))
const DENSITY_OPTIONS = DENSITIES.map((value) => ({ value, label: capitalised(value) }))

export function AdjustSection({
  project,
  writable,
  dispatch,
  setView,
  selection,
}: InspectorSectionProps) {
  const [asking, setAsking] = useState<Wish | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const target = adjusted(project, selection.ids)
  if (target === null) return null

  function wished(wish: Wish) {
    if (target === null) return
    setRefusal(null)
    const decision = decide(
      project,
      target.screen.id,
      target.id,
      wish,
      'the reason is written here',
      {
        registry: REGISTRY,
      },
    )
    // A wish the member takes as its own prop is that prop: no question to ask.
    if (decision.oneOff.ok && decision.oneOff.rung === 1) {
      const result = dispatch(decision.oneOff.ops, {
        label: `${target.member}: ${wishWords(wish)}`,
      })
      if (!result.ok) setRefusal(faultWords(result.faults))
      return
    }
    if (!decision.oneOff.ok && !decision.update.ok) {
      setRefusal(faultWords(decision.oneOff.faults))
      return
    }
    setAsking(wish)
  }

  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        Adjust
      </Heading>
      <Text size="sm" tone="secondary">
        {`For a look your system doesn’t give this ${target.member}. Studio asks whether to change just this one or the system.`}
      </Text>
      <Inline gap={3} wrap>
        <FormField label="Corners">
          <Select
            options={RADIUS_OPTIONS}
            value={null}
            placeholder="Choose"
            disabled={!writable}
            onChange={(value) => {
              const step = RADIUS_STEPS.find((candidate) => candidate === value)
              if (step !== undefined) wished({ kind: 'radius', step })
            }}
          />
        </FormField>
        <FormField label="Padding">
          <Select
            options={SPACE_OPTIONS}
            value={null}
            placeholder="Choose"
            disabled={!writable}
            onChange={(value) => {
              if (value !== null) wished({ kind: 'space', side: 'p', step: Number(value) })
            }}
          />
        </FormField>
        <FormField label="Density">
          <Select
            options={DENSITY_OPTIONS}
            value={null}
            placeholder="Choose"
            disabled={!writable}
            onChange={(value) => {
              const density = DENSITIES.find((candidate) => candidate === value)
              if (density !== undefined) wished({ kind: 'density', value: density })
            }}
          />
        </FormField>
      </Inline>
      <Inline gap={2}>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          label="Show in the opposite tone"
          disabled={!writable}
          onClick={() => wished({ kind: 'tone', value: 'inverse' })}
        />
      </Inline>
      {refusal === null ? null : (
        <Alert tone="warning" title="This can’t change here" onDismiss={() => setRefusal(null)}>
          {refusal}
        </Alert>
      )}
      {asking === null ? null : (
        <OneOffQuestion
          project={project}
          dispatch={dispatch}
          screen={target.screen.id}
          element={target.id}
          wish={asking}
          onClose={() => setAsking(null)}
          onDone={() => setView({ selection: [target.id] })}
        />
      )}
    </Stack>
  )
}
