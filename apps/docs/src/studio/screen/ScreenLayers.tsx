import { useMemo, useState } from 'react'

import { LayerTree, type LayerTreeItem } from '../../harness/studio/LayerTree'
import type { StudioSlotProps } from '../shell/slots'
import { runSelectionCommand, selectionCommandFor } from './keys'
import { isPlaceId, layersOf, shownScreen, shownState, type Layer } from './layers'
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

/**
 * The layers of the screen on show: every element and placed block in it, as a tree that shares
 * its selection with the stage. Delete, duplicate, move and Enter act on the selection here as
 * they do on the page (`keys.ts`). The branches a person closes are kept while the screen is on
 * show.
 */
export function ScreenLayers(slot: StudioSlotProps) {
  const { project, view, setView } = slot
  const screen = shownScreen(project, view)
  const state = screen === null ? null : shownState(screen, view)
  const items = useMemo(
    () => (screen === null ? [] : layersOf(screen, project, state?.id ?? null).map(itemOf)),
    [screen, project, state],
  )
  const [collapsed, setCollapsed] = useState<{ screen: string | null; ids: ReadonlySet<string> }>({
    screen: null,
    ids: new Set(),
  })
  if (screen === null) return null
  const closed = collapsed.screen === screen.id ? collapsed.ids : EMPTY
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
        if (id !== view.hover) setView({ hover: id })
      }}
      onActivate={(id) => {
        if (!isPlaceId(id) && slot.writable) setView({ selection: [id], editing: id })
      }}
      onKey={(event) => {
        const command = selectionCommandFor(event)
        if (command === null || command === 'edit' || command === 'parent') return false
        return runSelectionCommand(command, slot)
      }}
    />
  )
}

const EMPTY: ReadonlySet<string> = new Set()
