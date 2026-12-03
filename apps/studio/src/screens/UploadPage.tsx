import { useState } from 'react'

import { gateFiles } from '@polymorph/react'
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Combobox,
  ErrorSummary,
  FileUpload,
  FormField,
  FormPage,
  Inline,
  Meter,
  Stack,
  TagInput,
  Text,
  toast,
  type FileRejection,
  type FileUploadItem,
} from '@polymorph/react-ui'

import { artUrl } from '../art/pictures'
import type { Picture } from '../data/types'
import { bytesText } from '../format'
import { cleanTag, freeName, nameFromFile } from '../logic/library'
import { tagFault } from '../parts/acts'
import { goBack, navigate, paths, useParam } from '../router'
import { putBlob } from '../state/blobs'
import { measurePicture, readFile, wait, type Measured } from '../state/files'
import { albumOf, ALLOWANCE, preferencesOf, storedBytes, useStudio } from '../state/store'
import { LIBRARY, UPLOAD } from '../words'

/** The most files one batch takes. */
const BATCH = 20

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml'

interface Row extends FileUploadItem {
  /** The file as the person chose it, kept so that a failed read can be tried again. */
  file?: File
  /** The picture once it is read and measured. */
  ready?: { blob: Blob; measured: Measured }
}

let serial = 0
const nextId = () => {
  serial += 1
  return `file-${Date.now()}-${serial}`
}

/**
 * Adding pictures. A file a person chooses or drops is read in the browser, measured, and listed
 * with its progress. A file the gate refuses, or one the browser cannot open, gets a row that
 * says why. Pressing the main action puts every picture that was read into the library and into
 * the browser's own store.
 */
export function UploadPage() {
  const { state, dispatch, now, pace } = useStudio()
  const preferences = preferencesOf(state)
  const from = useParam('album')
  const [rows, setRows] = useState<Row[]>([])
  const [albumId, setAlbumId] = useState<string | null>(
    albumOf(state, from) === undefined ? null : from,
  )
  const [tags, setTags] = useState<string[]>([])
  const [star, setStar] = useState(false)
  const [fault, setFault] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const held = storedBytes(state)
  const words = UPLOAD
  const maxSize = preferences.maxMegabytes * 1_000_000

  const patch = (id: string, change: Partial<Row>) =>
    setRows((list) => list.map((row) => (row.id === id ? { ...row, ...change } : row)))

  /** Reads one file and measures it, moving its row's progress as it goes. */
  const read = async (id: string, file: File) => {
    patch(id, { status: 'uploading', progress: 4, message: undefined })
    try {
      // The read reports its own progress. The wait keeps each step long enough to see.
      const [blob] = await Promise.all([
        readFile(file, (share) => patch(id, { progress: Math.round(4 + share * 56) })),
        wait(pace.fileMs / 2),
      ])
      patch(id, { progress: 70 })
      const [measured] = await Promise.all([measurePicture(blob), wait(pace.fileMs / 2)])
      patch(id, { status: 'done', progress: 100, ready: { blob, measured } })
    } catch (error) {
      const unread = error instanceof DOMException && error.name === 'NotReadableError'
      patch(id, {
        status: 'error',
        message: unread ? words.refused.read : words.refused.decode,
      })
    }
  }

  const refuse = (rejections: FileRejection[]) =>
    setRows((list) => [
      ...list,
      ...rejections.map(({ file, reason }) => ({
        id: nextId(),
        name: file.name,
        size: file.size,
        status: 'error' as const,
        message:
          reason === 'type'
            ? words.refused.type
            : reason === 'size'
              ? words.refused.size(bytesText(file.size), preferences.maxMegabytes)
              : words.refused.count,
      })),
    ])

  const add = (files: File[]) => {
    setFault(null)
    const room = Math.max(0, BATCH - rows.filter((row) => row.status !== 'error').length)
    const taken = files.slice(0, room)
    const made = taken.map((file) => ({
      id: nextId(),
      name: file.name,
      size: file.size,
      status: 'uploading' as const,
      progress: 0,
      file,
    }))
    setRows((list) => [...list, ...made])
    made.forEach((row) => void read(row.id, row.file))
    if (files.length > room) {
      refuse(files.slice(room).map((file) => ({ file, reason: 'count' as const })))
    }
  }

  /** Four files made here, put through the gate the dropzone uses. */
  const addSamples = async () => {
    try {
      const response = await fetch(artUrl('kelp-cove'))
      const picture = await response.blob()
      const samples = [
        new File([picture], 'cove-from-the-path.svg', { type: 'image/svg+xml' }),
        new File(['Shot list for Friday: the slip, the hide, the rope walk.'], 'shot-list.txt', {
          type: 'text/plain',
        }),
        new File(['This is not really a picture.'], 'damaged-scan.png', { type: 'image/png' }),
        new File([new Uint8Array(maxSize + 400_000)], 'harbour-panorama.png', {
          type: 'image/png',
        }),
      ]
      const { accepted, rejected } = gateFiles(samples, { accept: ACCEPT, maxSize })
      add(accepted)
      refuse(rejected)
    } catch {
      toast.danger(words.samples.failed)
    }
  }

  const ready = rows.filter((row) => row.status === 'done' && row.ready !== undefined)
  const reading = rows.some((row) => row.status === 'uploading')

  const submit = async () => {
    if (saving) return
    if (reading) return setFault(words.errors.wait)
    if (ready.length === 0) return setFault(words.files.required)
    setSaving(true)
    const at = now()
    const names = state.pictures.map((picture) => picture.name)
    const clean = [...new Set(tags.map(cleanTag).filter((tag) => tag !== ''))]
    const pictures: Picture[] = []
    for (const row of ready) {
      if (row.ready === undefined) continue
      const id = `added-${row.id}`
      const name = freeName(nameFromFile(row.name), names)
      names.push(name)
      await putBlob(id, row.ready.blob)
      pictures.push({
        id,
        name,
        alt: '',
        albumId,
        tags: clean,
        starred: star,
        addedBy: state.me ?? '',
        addedAt: at,
        takenAt: row.file === undefined ? at : new Date(row.file.lastModified).toISOString(),
        deletedAt: null,
        versions: [
          {
            id: `${id}-v1`,
            source: { kind: 'blob', id },
            width: row.ready.measured.width,
            height: row.ready.measured.height,
            bytes: row.ready.blob.size,
            type: row.ready.blob.type === '' ? 'image/png' : row.ready.blob.type,
            palette: row.ready.measured.palette,
            at,
            by: state.me ?? '',
            note: 'Original',
          },
        ],
      })
    }
    dispatch({ type: 'addPictures', pictures, at })
    const first = pictures[0]
    toast.success(words.toasts.added(pictures.length), {
      durationMs: 6000,
      action:
        pictures.length === 1 && first !== undefined
          ? { label: words.toasts.view, onClick: () => navigate(paths.photo(first.id)) }
          : undefined,
    })
    navigate(albumId === null ? paths.library() : paths.albums(albumId), { replace: true })
  }

  return (
    <FormPage
      title={words.title}
      description={words.description}
      backLabel={words.back}
      onBack={() => goBack(paths.library())}
      onSubmit={() => void submit()}
      leadingAction={
        rows.length === 0 ? undefined : (
          <Button
            variant="ghost"
            tone="neutral"
            label={words.actions.clear}
            onClick={() => {
              setRows([])
              setFault(null)
            }}
          />
        )
      }
      actions={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={words.actions.cancel}
            onClick={() => goBack(paths.library())}
          />
          <Button
            type="submit"
            icon="add"
            label={words.actions.add(ready.length)}
            loading={saving}
          />
        </>
      }
    >
      {fault === null ? null : (
        <ErrorSummary title={words.errors.title} errors={[{ fieldId: 'files', label: fault }]} />
      )}
      <Card title={words.files.card}>
        <Stack gap={4}>
          <FormField label={words.files.label} id="files" error={fault ?? undefined}>
            <FileUpload
              files={rows.map(({ id, name, size, status, progress, message }) => ({
                id,
                name,
                size,
                status,
                progress,
                message,
              }))}
              accept={ACCEPT}
              maxSize={maxSize}
              title={words.files.title}
              hint={words.files.hint(preferences.maxMegabytes)}
              onFilesAdd={add}
              onReject={refuse}
              onRemove={(id) => setRows((list) => list.filter((row) => row.id !== id))}
              onRetry={(id) => {
                const row = rows.find((held) => held.id === id)
                if (row?.file !== undefined) void read(id, row.file)
              }}
              messages={{
                retry: words.files.retry,
                remove: words.files.remove,
                progress: words.files.progress,
                formatSize: bytesText,
                announcement: (file) =>
                  file.status === 'done'
                    ? words.files.announceDone(file.name)
                    : file.status === 'error'
                      ? words.files.announceError(file.name, file.message ?? '')
                      : words.files.announceReading(file.name),
              }}
            />
          </FormField>
          {rows.length > 0 ? null : (
            <Alert
              tone="info"
              title={words.samples.about}
              action={
                <Button
                  variant="soft"
                  size="sm"
                  label={words.samples.action}
                  onClick={() => void addSamples()}
                />
              }
            >
              {words.samples.note}
            </Alert>
          )}
        </Stack>
      </Card>
      <Card title={words.where.card}>
        <Stack gap={5}>
          <FormField label={words.where.album} description={words.where.albumHelp}>
            <Combobox
              clearable
              value={albumId}
              onChange={setAlbumId}
              placeholder={words.where.albumPlaceholder}
              emptyMessage={words.where.albumEmpty}
              options={state.albums.map((album) => ({
                value: album.id,
                label: album.name,
                description: words.where.count(
                  state.pictures.filter(
                    (picture) => picture.albumId === album.id && picture.deletedAt === null,
                  ).length,
                ),
              }))}
            />
          </FormField>
          <FormField label={words.where.tags} description={words.where.tagsHelp}>
            <TagInput
              value={tags}
              onChange={setTags}
              placeholder={words.where.tagPlaceholder}
              validate={tagFault}
              removeLabel={LIBRARY.tag.remove}
              max={12}
            />
          </FormField>
          <Checkbox
            label={words.where.star}
            checked={star}
            onCheckedChange={(checked) => setStar(checked === true)}
          />
        </Stack>
      </Card>
      <Card title={words.storage.card}>
        <Stack gap={3}>
          <Meter
            label={words.storage.label}
            value={held}
            max={ALLOWANCE}
            warning={ALLOWANCE * 0.7}
            danger={ALLOWANCE * 0.9}
            valueText={words.storage.value(bytesText(held), bytesText(ALLOWANCE))}
            messages={{ warning: words.storage.warning, danger: words.storage.danger }}
          />
          <Inline gap={2}>
            <Text size="sm" tone="secondary">
              {words.storage.about}
            </Text>
          </Inline>
        </Stack>
      </Card>
    </FormPage>
  )
}
