import type { ProjectRegistry, Screen } from '@polymorph/project'
import { toast } from '@polymorph/react-ui'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'

import { LayerTree, type LayerTreeItem } from '../../harness/studio/LayerTree'
import { carryNodes } from '../drag/carry'
import { cancelDrop, finishDrop } from '../drag/finish'
import { layerMarkOf, layerSpotAt, zoneOf } from '../drag/layers'
import { holdsContent, stageModel } from '../drag/model'
import { pickUpSelection } from '../drag/pickup'
import { startPointerDrag } from '../drag/pointer'
import { memberFields, memberOf } from '../inspector/fields'
import { useCarry, slotDragStore, type DropSurface } from '../drag/store'
import type { StudioSlotProps } from '../shell/slots'
import { runSelectionCommand, selectionCommandFor } from './keys'
import { isPlaceId, layersOf, placesById, shownScreen, shownState, type Layer } from './layers'
import { screenTitle } from './names'

/** A layer as a row of the tree. */
function itemOf(layer: Layer): LayerTreeItem {
  const notes = [layer.shown ? null : 'Not drawn in this state', layer.drawn].filter(
    (note): note is string => note !== null,
  )
  return {
    id: layer.id,
    label: layer.name,
    ...(layer.content === null ? {} : { detail: layer.content }),
    ...(notes.length === 0 ? {} : { note: notes.join('. ') }),
    ...(layer.kind === 'place' ? { place: true } : {}),
    ...(layer.shown ? {} : { muted: true }),
    children: layer.children.map(itemOf),
  }
}

const EMPTY_PLACES: ReadonlyMap<string, readonly string[]> = new Map()

/**
 * The places of the one selected element that hold nothing yet, by its id, so the layers show
 * them as rows a drag can be let go in. The stage draws nothing where an empty place would be.
 */
function emptyPlaces(
  screen: Screen,
  selection: readonly string[],
  registry: ProjectRegistry,
): ReadonlyMap<string, readonly string[]> {
  const [id] = selection
  if (selection.length !== 1 || id === undefined || id.includes('/')) return EMPTY_PLACES
  const node = placesById(screen).get(id)?.node
  if (node === undefined || !('component' in node)) return EMPTY_PLACES
  const member = memberOf(registry, node.component)
  if (member === undefined) return EMPTY_PLACES
  const names = memberFields(member)
    .places.map((place) => place.name)
    .filter((name) => node.props?.[name] === undefined)
  return names.length === 0 ? EMPTY_PLACES : new Map([[id, names]])
}

/**
 * The layers of the screen on show: every element and placed block in it, as a tree that shares
 * its selection with the stage. Delete, duplicate, move and Enter act on the selection here as
 * they do on the page (`keys.ts`). The branches a person closes are kept while the screen is on
 * show.
 *
 * The layers take drops as the stage does: a row is dragged to another place in the tree, and
 * what is dragged from Insert, the blocks or the stage goes where it is let go over a row
 * (`drag/layers.ts`). The selected element's places that hold nothing yet are rows too, so a drag
 * can be let go in one. Space on a selected row picks the selection up to move it by keys.
 */
export function ScreenLayers(slot: StudioSlotProps) {
  const { project, view, setView } = slot
  const screen = shownScreen(project, view)
  const state = screen === null ? null : shownState(screen, view)
  const empty = useMemo(
    () => (screen === null ? EMPTY_PLACES : emptyPlaces(screen, view.selection, slot.registry)),
    [screen, view.selection, slot.registry],
  )
  const items = useMemo(
    () => (screen === null ? [] : layersOf(screen, project, state?.id ?? null, empty).map(itemOf)),
    [screen, project, state, empty],
  )
  const [collapsed, setCollapsed] = useState<{ screen: string | null; ids: ReadonlySet<string> }>({
    screen: null,
    ids: new Set(),
  })
  const closed = screen !== null && collapsed.screen === screen.id ? collapsed.ids : EMPTY

  // The tree as a drop surface: the row under a point of the window, and the spot for the part of
  // the row the point is over. It reads the latest screen through a ref, so it is registered once.
  const store = slotDragStore(slot)
  const carry = useCarry(store)
  const tree = useRef<HTMLDivElement>(null)
  const latest = useRef({ screen, closed, slot })
  useEffect(() => {
    latest.current = { screen, closed, slot }
  })
  useEffect(() => {
    const surface: DropSurface = {
      locate(clientX, clientY, carried) {
        const { screen: on, closed: shut, slot: now } = latest.current
        const element = tree.current
        if (on === null || element === null || carried.screen !== on.id) return null
        const box = element.getBoundingClientRect()
        const over =
          clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom
        if (!over) return null
        const hit = document.elementFromPoint(clientX, clientY)
        const row = hit === null ? null : hit.closest<HTMLElement>('[data-layer]')
        const id = row?.dataset['layer']
        if (row === null || id === undefined || !element.contains(row)) {
          return { spot: null, refusal: null, refusedAt: null }
        }
        const model = stageModel(on, new Map(), carried, now.registry)
        const node = model.places.get(id)?.node
        const holds =
          isPlaceId(id) ||
          (node !== undefined && 'component' in node && holdsContent(node, now.registry))
        const branch = row.getAttribute('aria-expanded') === 'true' && !shut.has(id)
        const rect = row.getBoundingClientRect()
        const share = rect.height === 0 ? 0.5 : (clientY - rect.top) / rect.height
        return layerSpotAt(model, id, zoneOf(share, holds, branch))
      },
    }
    store.surfaces.add(surface)
    return () => {
      store.surfaces.delete(surface)
    }
  }, [store])

  const shownCarry = carry !== null && screen !== null && carry.screen === screen.id ? carry : null
  const drop = useMemo(
    () =>
      shownCarry === null || shownCarry.spot === null || screen === null
        ? null
        : layerMarkOf(placesById(screen), shownCarry.spot),
    [shownCarry, screen],
  )

  if (screen === null) return null
  return (
    <LayerTree
      label={`Layers of ${screenTitle(screen.name)}`}
      items={items}
      selected={view.selection}
      hovered={view.hover}
      collapsed={closed}
      onCollapsedChange={(ids) => setCollapsed({ screen: screen.id, ids })}
      onSelect={(ids) => setView({ selection: ids })}
      onHover={(id) => {
        // Hover names a node of the screen's own; inside a block it is the placement.
        const own = id === null ? null : (id.split('/')[0] ?? id)
        if (own !== view.hover) setView({ hover: own })
      }}
      onActivate={(id) => {
        if (!isPlaceId(id) && slot.writable) setView({ selection: [id], editing: id })
      }}
      onKey={(event, id) => {
        // Space on a selected row picks the selection up; on another row it selects it.
        const plain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
        if (event.key === ' ' && plain && view.selection.includes(id)) return pickUpSelection(slot)
        const command = selectionCommandFor(event)
        if (command === null || command === 'edit' || command === 'parent') return false
        return runSelectionCommand(command, slot)
      }}
      ref={tree}
      drop={drop}
      refused={shownCarry?.refusedAt ?? null}
      {...(slot.writable
        ? {
            onDragStart: (id: string, event: PointerEvent<HTMLElement>) => {
              const ids = view.selection.includes(id) ? view.selection : [id]
              const picked = carryNodes(slot, ids)
              if (!picked.ok) {
                toast({ tone: 'info', title: picked.reason })
                return
              }
              startPointerDrag(
                store,
                picked.carry,
                {
                  pointerId: event.pointerId,
                  clientX: event.clientX,
                  clientY: event.clientY,
                  target: event.currentTarget,
                },
                {
                  onDrop: (dropped) => finishDrop(latest.current.slot, store, dropped),
                  onCancel: (dropped) => cancelDrop(store, dropped),
                },
              )
            },
          }
        : {})}
    />
  )
}

const EMPTY: ReadonlySet<string> = new Set()
