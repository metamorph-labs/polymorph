import { Collapsible, List, SearchInput, Stack, Text, toast } from '@polymorph/react-ui'
import { useEffect, useMemo, useState } from 'react'

import { DragSource } from '../../harness/studio/DragSource'
import { REGISTRY } from '../../registry'
import { carryMember, firstSpotAfter } from '../drag/carry'
import { cancelDrop, finishDrop } from '../drag/finish'
import { lastInput, watchInput } from '../drag/input'
import { startKeyCarry } from '../drag/keys'
import { startPointerDrag } from '../drag/pointer'
import { slotDragStore, type DragStore } from '../drag/store'
import { shownScreen } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'
import { KINDS, found, membersOf, partsAround, type Offer } from './members'

/**
 * Insert: every member a designer can put on a screen, by kind, and the parts of the members
 * around the selection first. A search finds a member by its name, what it is for, or another
 * system's word for it.
 *
 * A member is dragged onto the screen or the layers, and goes where it is let go. Pressed with a
 * pointer, it goes in at once, at the first place after the selection that takes it. Chosen with
 * Enter or Space, it is picked up at that place, and the arrow keys move it through the places
 * that take it before Enter puts it there (`drag/keys.ts`).
 */
export function InsertPanel(slot: StudioSlotProps) {
  const { project, view, writable } = slot
  const [query, setQuery] = useState('')
  const store = slotDragStore(slot)
  const screen = shownScreen(project, view)
  useEffect(watchInput, [])

  const kinds = useMemo(
    () =>
      KINDS.map((kind) => ({ ...kind, offers: membersOf(REGISTRY, kind.tier) })).filter(
        (kind) => kind.offers.length > 0,
      ),
    [],
  )
  const hits = useMemo(() => found(REGISTRY, query), [query])
  const parts = useMemo(
    () => partsAround(REGISTRY, screen, view.selection),
    [screen, view.selection],
  )

  if (screen === null) {
    return (
      <Text size="sm" tone="secondary">
        Add a screen to put members on it.
      </Text>
    )
  }

  const list = (label: string, offers: readonly Offer[]) => (
    <OfferList label={label} offers={offers} slot={slot} store={store} writable={writable} />
  )

  return (
    <Stack gap={3}>
      <SearchInput
        aria-label="Find a member"
        placeholder="Button, modal, sidebar…"
        value={query}
        onChange={setQuery}
      />
      {query.trim() !== '' ? (
        hits.length === 0 ? (
          <Text size="sm" tone="secondary">
            {`Nothing is called “${query.trim()}”. Try what it’s for, such as “pick a date”.`}
          </Text>
        ) : (
          list('Members found', hits)
        )
      ) : (
        <Stack gap={2}>
          {parts.map((group) => (
            <Collapsible key={group.owner} label={`Parts of ${group.owner}`} defaultOpen>
              {list(`Parts of ${group.owner}`, group.offers)}
            </Collapsible>
          ))}
          {kinds.map((kind) => (
            <Collapsible key={kind.tier} label={kind.title}>
              {list(kind.title, kind.offers)}
            </Collapsible>
          ))}
        </Stack>
      )}
    </Stack>
  )
}

interface OfferListProps {
  label: string
  offers: readonly Offer[]
  slot: StudioSlotProps
  store: DragStore
  writable: boolean
}

/** A list of members: each is dragged, pressed or chosen by keys to put it on the screen. */
function OfferList({ label, offers, slot, store, writable }: OfferListProps) {
  /** Puts a member in at once, at the first place after the selection, or picks it up by keys. */
  function choose(offer: Offer) {
    const picked = carryMember(slot, offer.member)
    if (!picked.ok) {
      toast({
        tone: 'info',
        title: `${offer.title} can’t go on this screen`,
        description: picked.reason,
      })
      return
    }
    const screen = slot.project.screens[picked.carry.screen]
    if (screen === undefined) return
    const start = firstSpotAfter(screen, picked.carry.readings, slot.view.selection)
    if (lastInput() === 'keys') {
      startKeyCarry(store, picked.carry, slot, start)
      return
    }
    if (start === null) return
    finishDrop(slot, store, { ...picked.carry, spot: start })
  }

  return (
    <DragSource
      keys={offers.map((offer) => offer.member)}
      enabled={writable}
      onDragStart={(member, event) => {
        const picked = carryMember(slot, member)
        if (!picked.ok) {
          toast({
            tone: 'info',
            title: `${member} can’t go on this screen`,
            description: picked.reason,
          })
          return
        }
        startPointerDrag(
          store,
          picked.carry,
          {
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            target: event.target,
          },
          {
            onDrop: (carry) => finishDrop(slot, store, carry),
            onCancel: (carry) => cancelDrop(store, carry),
          },
        )
      }}
    >
      <List label={label}>
        {offers.map((offer) => (
          <List.Item
            key={offer.member}
            title={offer.title}
            description={offer.description}
            {...(writable ? { onSelect: () => choose(offer) } : {})}
          />
        ))}
      </List>
    </DragSource>
  )
}
