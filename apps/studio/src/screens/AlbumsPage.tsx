import { useState } from 'react'

import {
  Button,
  Code,
  ColorInput,
  ConfirmDialog,
  Drawer,
  EmptyState,
  FormField,
  Grid,
  Heading,
  Inline,
  Input,
  Lightbox,
  Link,
  List,
  MasterDetailPage,
  Menu,
  Popover,
  RelativeTime,
  ScrollArea,
  SearchInput,
  Skeleton,
  Stack,
  Text,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import { DEFAULT_ACCENT } from '../data/seed'
import type { Album } from '../data/types'
import { usePictureActs } from '../parts/acts'
import { PersonLink } from '../parts/Person'
import { PictureImage, useLightboxImages } from '../parts/Picture'
import { Swatch } from '../parts/Swatch'
import { navigate, paths } from '../router'
import { albumOf, pictureOf, picturesIn, snapshotOf, useStudio } from '../state/store'
import { ALBUMS, LIBRARY } from '../words'
import { PictureCard } from './LibraryPage'

interface AlbumFormProps {
  /** The album being edited, or undefined for a new one. */
  album: Album | undefined
  open: boolean
  onClose: () => void
}

/** The form an album is made and edited in: its name, a sentence about it and its accent. */
function AlbumForm({ album, open, onClose }: AlbumFormProps) {
  const { state, dispatch, now } = useStudio()
  const [name, setName] = useState(album?.name ?? '')
  const [about, setAbout] = useState(album?.description ?? '')
  const [accent, setAccent] = useState(album?.accent ?? DEFAULT_ACCENT)
  const [tried, setTried] = useState(false)
  const words = ALBUMS.form

  const clean = name.trim()
  const taken = state.albums.some(
    (held) => held.id !== album?.id && held.name.toLowerCase() === clean.toLowerCase(),
  )
  const fault = clean === '' ? words.nameRequired : taken ? words.nameTaken : null

  const save = () => {
    setTried(true)
    if (fault !== null) return
    if (album === undefined) {
      const at = now()
      const id = `album-${Date.parse(at)}`
      dispatch({
        type: 'createAlbum',
        album: {
          id,
          name: clean,
          description: about.trim(),
          accent,
          coverId: null,
          createdBy: state.me ?? '',
          createdAt: at,
        },
      })
      toast.success(ALBUMS.toasts.created(clean), { durationMs: 4000 })
      navigate(paths.albums(id))
    } else {
      dispatch({
        type: 'patchAlbum',
        id: album.id,
        patch: { name: clean, description: about.trim(), accent },
      })
      toast.success(ALBUMS.toasts.saved, { durationMs: 3000 })
    }
    onClose()
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={album === undefined ? words.createTitle : words.editTitle}
      description={album === undefined ? words.createAbout : words.editAbout}
      closeLabel={words.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button label={album === undefined ? words.create : words.save} onClick={save} />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={words.name} required error={tried && fault !== null ? fault : undefined}>
          <Input
            value={name}
            onChange={setName}
            placeholder={words.namePlaceholder}
            maxLength={40}
            autoFocus
          />
        </FormField>
        <FormField label={words.about} description={words.aboutHelp}>
          <Textarea value={about} onChange={setAbout} rows={3} maxLength={160} />
        </FormField>
        <FormField label={words.accent} description={words.accentHelp}>
          <ColorInput value={accent} onChange={setAccent} pickerLabel={words.picker} />
        </FormField>
      </Stack>
    </Drawer>
  )
}

interface AlbumDetailProps {
  album: Album
  onEdit: () => void
}

/** One album: what it is, its cover and accent, and its pictures. */
function AlbumDetail({ album, onEdit }: AlbumDetailProps) {
  const { state, dispatch } = useStudio()
  const [large, setLarge] = useState({ open: false, index: 0 })
  const [choosing, setChoosing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const acts = usePictureActs()
  const pictures = picturesIn(state, album.id)
  const images = useLightboxImages(pictures)
  const cover = pictureOf(state, album.coverId)
  const words = ALBUMS.detail

  return (
    <Stack gap={6}>
      <Stack gap={3}>
        <Inline gap={3} align="start" justify="between" wrap>
          <Stack gap={2}>
            <Heading level={2}>{album.name}</Heading>
            {album.description === '' ? null : <Text tone="secondary">{album.description}</Text>}
          </Stack>
          <Inline gap={2} align="center">
            <Button variant="soft" icon="edit" label={words.edit} onClick={onEdit} />
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  iconOnly
                  icon="overflow"
                  label={words.more}
                />
              }
              items={[
                {
                  label: words.add,
                  icon: 'add',
                  onSelect: () => navigate(paths.add(album.id)),
                },
                {
                  label: words.inLibrary,
                  icon: 'forward',
                  onSelect: () => navigate(paths.library({ album: album.id })),
                },
                { kind: 'separator' },
                {
                  label: words.delete,
                  icon: 'delete',
                  tone: 'danger',
                  onSelect: () => setRemoving(true),
                },
              ]}
            />
          </Inline>
        </Inline>
        <Inline gap={4} align="center" wrap>
          <Inline gap={2} align="center">
            <Text size="sm" tone="secondary">
              {words.accent}
            </Text>
            <Swatch colour={album.accent} />
            <Code>{album.accent}</Code>
          </Inline>
          <Text size="sm" tone="secondary">
            {ALBUMS.count(pictures.length)}
          </Text>
          <Inline gap={2} align="center">
            <PersonLink id={album.createdBy} avatar />
            <Text size="sm" tone="secondary">
              <RelativeTime value={album.createdAt} />
            </Text>
          </Inline>
        </Inline>
      </Stack>

      <Stack gap={3}>
        <Inline gap={3} align="center" justify="between">
          <Heading level={3}>{words.cover}</Heading>
          <Popover
            label={words.coverLabel}
            align="end"
            open={choosing}
            onOpenChange={setChoosing}
            trigger={
              <Button variant="outline" tone="neutral" size="sm" label={words.changeCover} />
            }
          >
            {pictures.length === 0 ? (
              <Text size="sm" tone="secondary">
                {words.coverEmpty}
              </Text>
            ) : (
              <Grid columns={3} gap={2}>
                {pictures.slice(0, 12).map((picture) => (
                  <PictureImage
                    key={picture.id}
                    picture={{ ...picture, alt: words.coverPick(picture.name) }}
                    aspectRatio={1}
                    loadingLabel={ALBUMS.loading}
                    onClick={() => {
                      dispatch({
                        type: 'patchAlbum',
                        id: album.id,
                        patch: { coverId: picture.id },
                      })
                      setChoosing(false)
                      toast.success(words.coverSet(picture.name), { durationMs: 4000 })
                    }}
                  />
                ))}
              </Grid>
            )}
          </Popover>
        </Inline>
        {cover === undefined || cover.deletedAt !== null ? (
          <Text tone="secondary">{words.noCover}</Text>
        ) : (
          <PictureImage
            picture={cover}
            aspectRatio={21 / 9}
            loadingLabel={ALBUMS.loading}
            onClick={() => navigate(paths.photo(cover.id))}
          />
        )}
      </Stack>

      <Stack gap={3}>
        <Inline gap={3} align="center" justify="between">
          <Heading level={3}>{words.pictures}</Heading>
          <Link href={paths.add(album.id)} variant="button" buttonVariant="soft" size="sm">
            {words.add}
          </Link>
        </Inline>
        {pictures.length === 0 ? (
          <EmptyState
            icon="folder"
            title={words.emptyTitle}
            description={words.emptyBody}
            headingLevel={3}
            action={
              <Link href={paths.library()} variant="button" buttonVariant="outline">
                {words.emptyLibrary}
              </Link>
            }
          />
        ) : (
          <Grid columns={3} gap={4}>
            {pictures.map((picture, index) => (
              <PictureCard
                key={picture.id}
                picture={picture}
                acts={acts}
                onLarge={() => setLarge({ open: true, index })}
              />
            ))}
          </Grid>
        )}
      </Stack>

      <Lightbox
        label={LIBRARY.lightbox.label}
        images={images}
        open={large.open}
        index={Math.min(large.index, Math.max(0, images.length - 1))}
        onOpenChange={(open) => setLarge((held) => ({ ...held, open }))}
        onIndexChange={(index) => setLarge((held) => ({ ...held, index }))}
        messages={{
          close: LIBRARY.lightbox.close,
          previous: LIBRARY.lightbox.previous,
          next: LIBRARY.lightbox.next,
          position: LIBRARY.lightbox.position,
        }}
      />
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={ALBUMS.remove.title(album.name)}
        description={ALBUMS.remove.description(pictures.length)}
        confirmLabel={ALBUMS.remove.confirm}
        cancelLabel={ALBUMS.remove.cancel}
        tone="danger"
        onConfirm={() => {
          const snapshot = snapshotOf(state)
          dispatch({ type: 'deleteAlbum', id: album.id })
          setRemoving(false)
          navigate(paths.albums(), { replace: true })
          toast({
            title: ALBUMS.toasts.deleted(album.name),
            durationMs: 8000,
            action: {
              label: ALBUMS.toasts.undo,
              onClick: () => {
                dispatch({ type: 'put', snapshot })
                toast({ title: ALBUMS.toasts.undone, durationMs: 3000 })
              },
            },
          })
        }}
      />
      {acts.dialogs}
    </Stack>
  )
}

export interface AlbumsPageProps {
  albumId: string | null
}

/**
 * The albums beside the one that is picked. The list is searched by name; the detail holds the
 * album's cover, its accent and its pictures.
 */
export function AlbumsPage({ albumId }: AlbumsPageProps) {
  const { state } = useStudio()
  const [text, setText] = useState('')
  const [form, setForm] = useState<{ open: boolean; albumId: string | null; turn: number }>({
    open: false,
    albumId: null,
    turn: 0,
  })
  const words = ALBUMS
  const album = albumOf(state, albumId)
  const shown = state.albums.filter((held) =>
    held.name.toLowerCase().includes(text.trim().toLowerCase()),
  )
  const openForm = (id: string | null) =>
    setForm((held) => ({ open: true, albumId: id, turn: held.turn + 1 }))

  return (
    <>
      <MasterDetailPage
        title={words.title}
        description={words.description}
        listLabel={words.listLabel}
        backLabel={words.back}
        onBack={() => navigate(paths.albums())}
        actions={<Button icon="add" label={words.new} onClick={() => openForm(null)} />}
        emptyState={
          albumId !== null && album === undefined && state.loaded
            ? { icon: 'folder', title: words.missing.title, description: words.missing.body }
            : { icon: 'folder', title: words.empty.title, description: words.empty.description }
        }
        list={
          <Stack gap={3}>
            <SearchInput
              size="sm"
              aria-label={words.search}
              placeholder={words.search}
              value={text}
              onChange={setText}
            />
            {!state.loaded ? (
              <Stack gap={3}>
                {Array.from({ length: 6 }, (_, index) => (
                  <Skeleton key={index} label={index === 0 ? words.loading : undefined} />
                ))}
              </Stack>
            ) : shown.length === 0 ? (
              <Text size="sm" tone="secondary">
                {words.none}
              </Text>
            ) : (
              <ScrollArea label={words.listLabel}>
                <List label={words.listLabel}>
                  {shown.map((held) => (
                    <List.Item
                      key={held.id}
                      title={held.name}
                      description={words.count(picturesIn(state, held.id).length)}
                      leading={<Swatch colour={held.accent} />}
                      href={paths.albums(held.id)}
                      current={held.id === albumId}
                    />
                  ))}
                </List>
              </ScrollArea>
            )}
          </Stack>
        }
        detail={
          album === undefined || !state.loaded ? undefined : (
            <AlbumDetail key={album.id} album={album} onEdit={() => openForm(album.id)} />
          )
        }
      />
      <AlbumForm
        key={form.turn}
        album={albumOf(state, form.albumId)}
        open={form.open}
        onClose={() => setForm((held) => ({ ...held, open: false }))}
      />
    </>
  )
}
