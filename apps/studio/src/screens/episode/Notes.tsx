import { useState } from 'react'

import {
  AttachmentChip,
  Button,
  EmptyState,
  FileUpload,
  Heading,
  Inline,
  RichTextContent,
  RichTextInput,
  Stack,
  Text,
  toast,
  type FileUploadItem,
} from '@polymorph/react-ui'

import type { Attachment, Episode } from '../../data/types'
import { bytesText } from '../../format'
import { navigate } from '../../router'
import { putBlob, useHeld } from '../../state/blobs'
import { readFile, wait } from '../../state/files'
import { useStudio } from '../../state/store'
import { EPISODES } from '../../words'
import { useEpisodePatch, useUndoable } from './shared'

/** The largest file an episode takes as an attachment, in bytes. */
const LARGEST = 5_000_000

interface FileChipProps {
  file: Attachment
  onRemove: () => void
}

/** One attached file. A file kept in this browser opens from its chip. */
function FileChip({ file, onRemove }: FileChipProps) {
  const held = useHeld(file.blobId ?? null)
  return (
    <AttachmentChip
      name={file.name}
      size={file.bytes}
      href={held.status === 'ready' ? held.url : undefined}
      onRemove={onRemove}
      removeLabel={EPISODES.notes.removeFile(file.name)}
    />
  )
}

/**
 * An episode's show notes and the files that belong with it. The notes are read as a document
 * and written in place. A file is read in the browser and kept there.
 */
export function Notes({ episode }: { episode: Episode }) {
  const words = EPISODES.notes
  const { pace } = useStudio()
  const patch = useEpisodePatch(episode.id)
  const undoable = useUndoable()
  const [editing, setEditing] = useState(false)
  const [reading, setReading] = useState<FileUploadItem[]>([])
  const empty = episode.notes.blocks.length === 0

  const update = (id: string, change: Partial<FileUploadItem>) =>
    setReading((held) => held.map((item) => (item.id === id ? { ...item, ...change } : item)))

  const attach = async (file: File) => {
    const id = `file-${Date.now()}-${file.name}`
    setReading((held) => [
      ...held,
      { id, name: file.name, size: file.size, status: 'uploading', progress: 0 },
    ])
    try {
      const [blob] = await Promise.all([
        readFile(file, (share) => update(id, { progress: Math.round(share * 100) })),
        wait(pace.fileMs),
      ])
      await putBlob(id, blob)
      setReading((held) => held.filter((item) => item.id !== id))
      return { id, name: file.name, bytes: file.size, blobId: id } satisfies Attachment
    } catch {
      update(id, { status: 'error', message: words.type })
      return null
    }
  }

  return (
    <Stack gap={6}>
      {editing ? (
        <RichTextInput
          aria-label={words.label}
          defaultValue={episode.notes}
          placeholder={words.placeholder}
          minRows={6}
          autoFocus
          submitLabel={words.save}
          cancelLabel={words.cancel}
          onCancel={() => setEditing(false)}
          onSubmit={(notes) => {
            patch({ notes })
            setEditing(false)
            toast.success(words.saved, { durationMs: 3000 })
          }}
        />
      ) : empty ? (
        <EmptyState
          icon="document"
          title={words.emptyTitle}
          description={words.emptyBody}
          headingLevel={3}
          action={
            <Button
              variant="soft"
              icon="edit"
              label={words.write}
              onClick={() => setEditing(true)}
            />
          }
        />
      ) : (
        <Stack gap={4} align="start">
          <RichTextContent value={episode.notes} headingLevel={3} onNavigate={navigate} />
          <Button
            variant="outline"
            tone="neutral"
            icon="edit"
            label={words.edit}
            onClick={() => setEditing(true)}
          />
        </Stack>
      )}
      <Stack gap={3}>
        <Heading level={3}>{words.files}</Heading>
        <Text size="sm" tone="secondary">
          {words.filesAbout}
        </Text>
        {episode.files.length === 0 ? (
          <Text size="sm" tone="secondary">
            {words.noFiles}
          </Text>
        ) : (
          <Inline gap={2} wrap>
            {episode.files.map((file) => (
              <FileChip
                key={file.id}
                file={file}
                onRemove={() => {
                  undoable(
                    words.removed(file.name),
                    EPISODES.remove.undo,
                    EPISODES.release.toasts.undone,
                  )
                  patch({ files: episode.files.filter((held) => held.id !== file.id) })
                }}
              />
            ))}
          </Inline>
        )}
        <FileUpload
          aria-label={words.attachLabel}
          title={words.attachTitle}
          hint={words.attachHint}
          maxSize={LARGEST}
          files={reading}
          messages={{
            retry: words.retry,
            remove: words.removeFile,
            progress: words.progress,
            formatSize: bytesText,
            announcement: (file) =>
              file.status === 'error'
                ? words.refused(file.name, file.message ?? '')
                : file.status === 'done'
                  ? words.attached(file.name)
                  : words.progress(file.name),
          }}
          onFilesAdd={(files) => {
            void Promise.all(files.map(attach)).then((kept) => {
              const added = kept.filter((file) => file !== null)
              if (added.length === 0) return
              patch({ files: [...episode.files, ...added] })
              for (const file of added)
                toast.success(words.attached(file.name), { durationMs: 3000 })
            })
          }}
          onReject={(rejections) =>
            setReading((held) => [
              ...held,
              ...rejections.map((rejection, index): FileUploadItem => ({
                id: `refused-${Date.now()}-${index}`,
                name: rejection.file.name,
                size: rejection.file.size,
                status: 'error',
                message:
                  rejection.reason === 'size'
                    ? words.tooBig(bytesText(rejection.file.size))
                    : rejection.reason === 'count'
                      ? words.count
                      : words.type,
              })),
            ])
          }
          onRemove={(id) => setReading((held) => held.filter((item) => item.id !== id))}
        />
      </Stack>
    </Stack>
  )
}
