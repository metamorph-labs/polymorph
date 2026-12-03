import { useState, type ReactNode } from 'react'

import {
  Button,
  Combobox,
  ConfirmDialog,
  Dialog,
  FormField,
  Stack,
  TagInput,
  Text,
  toast,
  type MenuEntry,
} from '@polymorph/react-ui'

import type { Picture } from '../data/types'
import { cleanTag, UNSORTED } from '../logic/library'
import { navigate, paths } from '../router'
import { dropBlobs } from '../state/blobs'
import { albumOf, blobIdsOf, preferencesOf, snapshotOf, useStudio } from '../state/store'
import { LIBRARY } from '../words'

/** The longest tag the library keeps. */
const TAG_LENGTH = 24

/** Why a typed tag is refused, or null. */
export const tagFault = (raw: string): string | null =>
  cleanTag(raw).length > TAG_LENGTH ? LIBRARY.tag.tooLong : null

/** The question a dialog asks, and the pictures it is about. It is kept while the dialog closes. */
interface Asking {
  kind: 'move' | 'tag' | 'trash' | 'purge'
  ids: string[]
}

export interface PictureActs {
  star: (ids: string[], starred: boolean) => void
  /** Moves pictures to Recently deleted, asking first when the person's preference says so. */
  trash: (ids: string[]) => void
  restore: (ids: string[]) => void
  /** Asks, then deletes pictures and their files for good. */
  purge: (ids: string[]) => void
  /** Opens the album chooser for some pictures. */
  move: (ids: string[]) => void
  /** Opens the tag editor for some pictures. */
  tag: (ids: string[]) => void
  setCover: (picture: Picture) => void
  copyLink: (picture: Picture) => void
  /** A picture's commands, for its overflow Menu and its ContextMenu. */
  entries: (picture: Picture, also?: { onLarge?: () => void }) => MenuEntry[]
  /** The dialogs the acts open. The page draws it once. */
  dialogs: ReactNode
}

export interface PictureActsOptions {
  /** Called after an act that takes pictures out of the view, so a page can drop its selection. */
  onDone?: () => void
}

/**
 * What a person does to pictures from more than one screen: star, tag, move, delete, restore.
 * Each act says what it did. An act that loses something offers Undo, which puts the library back
 * as it was.
 */
export function usePictureActs({ onDone }: PictureActsOptions = {}): PictureActs {
  const { state, dispatch, now } = useStudio()
  const [asking, setAsked] = useState<Asking>({ kind: 'move', ids: [] })
  const [open, setOpen] = useState(false)
  const setAsking = (next: Asking) => {
    setAsked(next)
    setOpen(true)
  }
  const [albumId, setAlbumId] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const words = LIBRARY.toasts

  const undoable = (title: string) => {
    const snapshot = snapshotOf(state)
    toast({
      title,
      durationMs: 8000,
      action: {
        label: words.undo,
        onClick: () => {
          dispatch({ type: 'put', snapshot })
          toast({ title: words.undone, durationMs: 3000 })
        },
      },
    })
  }

  const close = () => setOpen(false)

  const trashNow = (ids: string[]) => {
    undoable(words.trashed(ids.length))
    dispatch({ type: 'trash', ids, at: now() })
    onDone?.()
  }

  const acts: Omit<PictureActs, 'entries' | 'dialogs'> = {
    star(ids, starred) {
      dispatch({ type: 'star', ids, starred })
      toast({
        title: starred ? words.starred(ids.length) : words.unstarred(ids.length),
        durationMs: 3000,
      })
    },
    trash(ids) {
      if (ids.length === 0) return
      if (preferencesOf(state).confirmDelete) setAsking({ kind: 'trash', ids })
      else trashNow(ids)
    },
    restore(ids) {
      dispatch({ type: 'restore', ids, at: now() })
      toast.success(words.restored(ids.length), { durationMs: 4000 })
      onDone?.()
    },
    purge(ids) {
      if (ids.length > 0) setAsking({ kind: 'purge', ids })
    },
    move(ids) {
      if (ids.length === 0) return
      const first = state.pictures.find((picture) => picture.id === ids[0])
      setAlbumId(ids.length === 1 ? (first?.albumId ?? UNSORTED) : null)
      setAsking({ kind: 'move', ids })
    },
    tag(ids) {
      if (ids.length === 0) return
      const first = state.pictures.find((picture) => picture.id === ids[0])
      setTags(ids.length === 1 ? (first?.tags ?? []) : [])
      setAsking({ kind: 'tag', ids })
    },
    setCover(picture) {
      const album = albumOf(state, picture.albumId)
      if (album === undefined) return
      dispatch({ type: 'patchAlbum', id: album.id, patch: { coverId: picture.id } })
      toast.success(words.cover(album.name), { durationMs: 4000 })
    },
    copyLink(picture) {
      const link = `${window.location.origin}${paths.photo(picture.id)}`
      navigator.clipboard.writeText(link).then(
        () => toast({ title: words.copied, durationMs: 3000 }),
        () => toast.danger(words.copyFailed),
      )
    },
  }

  const entries: PictureActs['entries'] = (picture, also = {}) => {
    const menu = LIBRARY.menu
    if (picture.deletedAt !== null) {
      return [
        { label: menu.restore, icon: 'undo', onSelect: () => acts.restore([picture.id]) },
        { kind: 'separator' },
        {
          label: menu.purge,
          icon: 'delete',
          tone: 'danger',
          onSelect: () => acts.purge([picture.id]),
        },
      ]
    }
    return [
      { label: menu.open, icon: 'forward', onSelect: () => navigate(paths.photo(picture.id)) },
      ...(also.onLarge === undefined
        ? []
        : [{ label: menu.large, icon: 'expand' as const, onSelect: also.onLarge }]),
      { label: menu.edit, icon: 'edit', onSelect: () => navigate(paths.edit(picture.id)) },
      { kind: 'separator' },
      {
        label: picture.starred ? menu.unstar : menu.star,
        icon: 'favorite',
        onSelect: () => acts.star([picture.id], !picture.starred),
      },
      { label: menu.move, icon: 'folder', onSelect: () => acts.move([picture.id]) },
      { label: menu.tags, icon: 'tag', onSelect: () => acts.tag([picture.id]) },
      ...(albumOf(state, picture.albumId) === undefined ||
      albumOf(state, picture.albumId)?.coverId === picture.id
        ? []
        : [{ label: menu.cover, icon: 'pinned' as const, onSelect: () => acts.setCover(picture) }]),
      { label: menu.copy, icon: 'link', onSelect: () => acts.copyLink(picture) },
      { kind: 'separator' },
      {
        label: menu.delete,
        icon: 'delete',
        tone: 'danger',
        onSelect: () => acts.trash([picture.id]),
      },
    ]
  }

  const ids = asking.ids
  const one = ids.length === 1 ? state.pictures.find((picture) => picture.id === ids[0]) : undefined

  const saveMove = () => {
    if (albumId === null) return
    const target = albumId === UNSORTED ? null : albumId
    const album = albumOf(state, target)
    undoable(album === undefined ? words.unsorted(ids.length) : words.moved(ids.length, album.name))
    dispatch({ type: 'move', ids, albumId: target, at: now() })
    close()
    onDone?.()
  }

  const saveTags = () => {
    const clean = [...new Set(tags.map(cleanTag).filter((tag) => tag !== ''))]
    if (one !== undefined) {
      dispatch({
        type: 'tag',
        ids,
        add: clean,
        remove: one.tags.filter((tag) => !clean.includes(tag)),
      })
    } else dispatch({ type: 'tag', ids, add: clean, remove: [] })
    toast.success(words.tagged(ids.length), { durationMs: 4000 })
    close()
  }

  const dialogs = (
    <>
      <Dialog
        open={open && asking.kind === 'move'}
        onOpenChange={(next) => (next ? undefined : close())}
        title={LIBRARY.move.title(ids.length)}
        description={LIBRARY.move.description}
        size="sm"
        footer={
          <>
            <Button variant="ghost" tone="neutral" label={LIBRARY.move.cancel} onClick={close} />
            <Button label={LIBRARY.move.confirm} disabled={albumId === null} onClick={saveMove} />
          </>
        }
      >
        <FormField label={LIBRARY.move.field}>
          <Combobox
            value={albumId}
            onChange={setAlbumId}
            placeholder={LIBRARY.move.placeholder}
            emptyMessage={LIBRARY.move.empty}
            options={[
              { value: UNSORTED, label: LIBRARY.move.none, description: LIBRARY.move.noneAbout },
              ...state.albums.map((album) => ({
                value: album.id,
                label: album.name,
                description: LIBRARY.move.count(
                  state.pictures.filter(
                    (picture) => picture.albumId === album.id && picture.deletedAt === null,
                  ).length,
                ),
              })),
            ]}
          />
        </FormField>
      </Dialog>
      <Dialog
        open={open && asking.kind === 'tag'}
        onOpenChange={(next) => (next ? undefined : close())}
        title={
          one === undefined ? LIBRARY.tag.titleMany(ids.length) : LIBRARY.tag.titleOne(one.name)
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" tone="neutral" label={LIBRARY.tag.cancel} onClick={close} />
            <Button
              label={one === undefined ? LIBRARY.tag.add : LIBRARY.tag.confirm}
              disabled={one === undefined && tags.length === 0}
              onClick={saveTags}
            />
          </>
        }
      >
        <Stack gap={4}>
          <Text size="sm" tone="secondary">
            {one === undefined ? LIBRARY.tag.descriptionMany : LIBRARY.tag.descriptionOne}
          </Text>
          <FormField label={LIBRARY.tag.field}>
            <TagInput
              value={tags}
              onChange={setTags}
              placeholder={LIBRARY.tag.placeholder}
              validate={tagFault}
              removeLabel={LIBRARY.tag.remove}
              max={12}
            />
          </FormField>
        </Stack>
      </Dialog>
      <ConfirmDialog
        open={open && asking.kind === 'trash'}
        onOpenChange={(next) => (next ? undefined : close())}
        title={LIBRARY.trashConfirm.title(ids.length)}
        description={LIBRARY.trashConfirm.description}
        confirmLabel={LIBRARY.trashConfirm.confirm}
        cancelLabel={LIBRARY.trashConfirm.cancel}
        tone="danger"
        onConfirm={() => {
          trashNow(ids)
          close()
        }}
      />
      <ConfirmDialog
        open={open && asking.kind === 'purge'}
        onOpenChange={(next) => (next ? undefined : close())}
        title={LIBRARY.purge.title(ids.length)}
        description={LIBRARY.purge.description}
        confirmLabel={LIBRARY.purge.confirm}
        cancelLabel={LIBRARY.purge.cancel}
        tone="danger"
        onConfirm={() => {
          const gone = state.pictures.filter((picture) => ids.includes(picture.id))
          dispatch({ type: 'purge', ids })
          void dropBlobs(blobIdsOf(gone))
          toast({ title: words.purged(ids.length), durationMs: 4000 })
          close()
          onDone?.()
        }}
      />
    </>
  )

  return { ...acts, entries, dialogs }
}
