import { Button, Collapsible, List, SearchInput, Stack, Text, toast } from '@polymorph/react-ui'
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
import { memberWords } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import { KINDS, found, membersOf, partsAround, type Offer } from './members'

/** How many finds the list shows before it asks: the layers, which take a drag, stay in reach. */
const FOUND_FIRST = 6

/**
 * Insert: everything a designer can put on a screen, at the top of the design panel, above the
 * layers. A search is always on show. It finds a member by its name, what it is for, or another
 * system's word for it. The parts that go inside the selected member are under it, and every
 * member by kind is behind "Browse everything", so the layers stay in view, where what is dragged can be let go.
 *
 * A member is dragged onto the screen or the layers, and goes where it is let go. Pressed with a
 * pointer, it goes in at once, at the first place after the selection that takes it. Chosen with
 * Enter or Space, it is picked up at that place, and the arrow keys move it through the places
 * that take it before Enter puts it there (`drag/keys.ts`).
 */
export function InsertPanel(slot: StudioSlotProps) {
  const { project, view, writable } = slot
  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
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
        Add a screen to put things on it.
      </Text>
    )
  }

  const list = (label: string, offers: readonly Offer[]) => (
    <OfferList label={label} offers={offers} slot={slot} store={store} writable={writable} />
  )

  // The parts of the nearest member are a press away; those of the members around it are in Browse.
  const [near, ...farther] = parts
  const inside = (group: { owner: string; offers: Offer[] }) => {
    const label = `Inside ${memberWords(group.owner)}`
    return (
      <Collapsible key={group.owner} label={label}>
        {list(label, group.offers)}
      </Collapsible>
    )
  }

  return (
    <Stack gap={3}>
      <SearchInput
        aria-label="Find something to add"
        placeholder="Button, chart, sign-in form…"
        value={query}
        onChange={(words) => {
          setQuery(words)
          setAll(false)
        }}
      />
      {query.trim() !== '' ? (
        hits.length === 0 ? (
          <Text size="sm" tone="secondary">
            {`Nothing is called “${query.trim()}”. Try what it’s for, such as “pick a date”.`}
          </Text>
        ) : (
          <Stack gap={2}>
            {list('Found', all ? hits : hits.slice(0, FOUND_FIRST))}
            {all || hits.length <= FOUND_FIRST ? null : (
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                label={`Show ${String(hits.length - FOUND_FIRST)} more`}
                onClick={() => setAll(true)}
              />
            )}
          </Stack>
        )
      ) : (
        <Stack gap={2}>
          {near === undefined ? null : inside(near)}
          <Collapsible label="Browse everything">
            <Stack gap={2}>
              {farther.map((group) => inside(group))}
              {kinds.map((kind) => (
                <Collapsible key={kind.tier} label={kind.title}>
                  {list(kind.title, kind.offers)}
                </Collapsible>
              ))}
            </Stack>
          </Collapsible>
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
            title: `${memberWords(member)} can’t go on this screen`,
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
