import {
  blockReach,
  foldOneOffs,
  oneOffs,
  placementsOf,
  undoOneOff,
  wishesOf,
  type OneOffPlace,
  type Project,
} from '@polymorph/project'
import { Alert, Button, ConfirmDialog, List, Stack, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import { REGISTRY } from '../../registry'
import type { StudioSlotProps } from '../shell/slots'
import { counted, faultWords, listWords } from '../blocks/words'
import { memberWords } from '../screen/names'
import { capitalised, impactWords, oneOffWords, placeWords, wishWords } from './words'

/**
 * The project's one-offs: each place an element is drawn other than its system says, with its
 * reason. Show selects it on its screen. Undo the one-off takes it away, so the element follows
 * the system again. Fold into the system makes the system say what the one-off says, for every
 * element of the member, and undoes the one-offs that said the same in that system; the question
 * before it names what the change reaches. A one-off repeated in several places is the sign to
 * fold it, and the list says so first.
 */

/** One-offs that make the same wish on the same member, in the order their first place comes. */
interface Group {
  key: string
  member: string
  wish: string
  places: OneOffPlace[]
}

function groupsOf(places: readonly OneOffPlace[]): Group[] {
  const groups = new Map<string, Group>()
  for (const place of places) {
    const key = `${place.rung} ${place.member} ${place.wish}`
    const group = groups.get(key) ?? { key, member: place.member, wish: place.wish, places: [] }
    group.places.push(place)
    groups.set(key, group)
  }
  return [...groups.values()]
}

/**
 * Where a one-off is seen and selected: on its own screen, or, in a block, at the block's first
 * placement on a screen, by its address there (`<placement>/<element>`).
 */
function shownAt(
  project: Project,
  place: OneOffPlace,
): { screen: string; selection: string[] } | null {
  if (place.screen !== undefined) return { screen: place.screen, selection: [place.element] }
  if (place.block === undefined) return null
  const placed = placementsOf(project, place.block).find((each) => each.screen !== undefined)
  if (placed?.screen !== undefined) {
    return { screen: placed.screen, selection: [`${placed.placement}/${place.element}`] }
  }
  // A block placed only inside other blocks is shown on the first screen that draws it.
  const screen = blockReach(project, place.block).screens[0]?.screen
  return screen === undefined ? null : { screen, selection: [] }
}

export function OneOffsList({ project, writable, dispatch, setView }: StudioSlotProps) {
  const [folding, setFolding] = useState<Group | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const places = oneOffs(project)
  const groups = groupsOf(places)

  if (places.length === 0) {
    return (
      <Text size="sm" tone="secondary">
        Every screen follows your system. When you change one element in a way the system doesn’t
        give, it is listed here with your reason.
      </Text>
    )
  }

  function undo(place: OneOffPlace) {
    setRefusal(null)
    const built = undoOneOff(project, place, { registry: REGISTRY })
    if (!built.ok) {
      setRefusal(faultWords(built.faults))
      return
    }
    const result = dispatch(built.ops, {
      label: `${memberWords(place.member)}: undo ${oneOffWords(place)}`,
    })
    if (!result.ok) setRefusal(faultWords(result.faults))
  }

  function show(place: OneOffPlace) {
    const at = shownAt(project, place)
    if (at !== null) setView(at)
  }

  /** Whether the system can say what a group's one-offs say. */
  const foldable = (group: Group) => wishesOf(project, group.places[0] as OneOffPlace).ok

  return (
    <Stack gap={3}>
      {groups
        .filter((group) => group.places.length > 1 && foldable(group))
        .map((group) => (
          <Alert
            key={group.key}
            tone="info"
            title={`${memberWords(group.member)}: ${oneOffWords(group.places[0] as OneOffPlace)} in ${counted(group.places.length, 'place')}`}
            action={
              <Button
                variant="ghost"
                size="sm"
                label="Fold into the system"
                disabled={!writable}
                onClick={() => setFolding(group)}
              />
            }
          >
            {`The same one-off is made in ${counted(group.places.length, 'place')}. Fold it into the system so every ${memberWords(group.member).toLowerCase()} follows.`}
          </Alert>
        ))}

      <List label="One-offs">
        {groups.flatMap((group) =>
          group.places.map((place) => (
            <List.Item
              key={`${place.screen ?? place.block ?? ''}/${place.element}`}
              title={`${memberWords(place.member)}: ${oneOffWords(place)}`}
              description={`${placeWords(project, place)}. ${capitalised(place.because)}`}
              onSelect={() => show(place)}
              trailingActions={[
                {
                  id: 'show',
                  label: 'Show',
                  icon: 'visible',
                  onSelect: () => show(place),
                },
                {
                  id: 'undo',
                  label: 'Undo the one-off',
                  icon: 'undo',
                  disabled: !writable || place.component === 'ThirdParty',
                  onSelect: () => undo(place),
                },
                {
                  id: 'fold',
                  label: 'Fold into the system',
                  disabled: !writable || !foldable(group),
                  onSelect: () => setFolding(group),
                },
              ]}
              actionsLabel={(title) => `Actions for ${title}`}
            />
          )),
        )}
      </List>

      {refusal === null ? null : (
        <Alert tone="warning" title="That didn’t work" onDismiss={() => setRefusal(null)}>
          {refusal}
        </Alert>
      )}

      {folding === null ? null : (
        <FoldQuestion
          project={project}
          group={folding}
          onClose={() => setFolding(null)}
          onFold={(ops, label) => {
            const result = dispatch(ops, { label })
            if (!result.ok) setRefusal(faultWords(result.faults))
          }}
        />
      )}
    </Stack>
  )
}

interface FoldQuestionProps {
  project: Project
  group: Group
  onClose: () => void
  onFold: (ops: Parameters<StudioSlotProps['dispatch']>[0], label: string) => void
}

/** The question before a fold: what the system change reaches, and which one-offs it undoes. */
function FoldQuestion({ project, group, onClose, onFold }: FoldQuestionProps) {
  const folded = foldOneOffs(project, group.places, { registry: REGISTRY })
  const first = group.places[0] as OneOffPlace
  const wishes = wishesOf(project, first)
  const said = wishes.ok ? listWords(wishes.wishes.map(wishWords)) : oneOffWords(first)
  if (!folded.ok) {
    return (
      <ConfirmDialog
        open
        tone="accent"
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        title="This can’t go into the system"
        description={faultWords(folded.faults)}
        confirmLabel="Close"
        cancelLabel="Cancel"
        onConfirm={onClose}
      />
    )
  }
  const left = group.places.length - folded.folded.length
  const reach = folded.impact.map((impact) => impactWords(project, impact)).join(' ')
  const stay =
    left === 0
      ? ''
      : ` ${counted(left, 'one-off')} on screens in another system ${left === 1 ? 'stays' : 'stay'}.`
  return (
    <ConfirmDialog
      open
      tone="accent"
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={`Every ${group.member} in “${folded.system}” gets ${said}?`}
      description={`${reach} ${capitalised(counted(folded.folded.length, 'one-off'))} ${folded.folded.length === 1 ? 'is' : 'are'} undone, since the system now says the same.${stay}`}
      confirmLabel="Fold into the system"
      cancelLabel="Cancel"
      onConfirm={() => {
        onFold(folded.ops, `${capitalised(folded.system)}: every ${group.member} gets ${said}`)
        onClose()
      }}
    />
  )
}
