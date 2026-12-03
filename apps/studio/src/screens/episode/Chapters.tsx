import { useState } from 'react'

import {
  Badge,
  Button,
  DataTable,
  Drawer,
  DurationInput,
  EmptyState,
  FormField,
  Inline,
  Input,
  Stack,
  Text,
} from '@polymorph/react-ui'

import type { Chapter } from '../../data/types'
import { clockText, lengthText } from '../../format'
import { afterChapters, byStart, chapterAt, chapterFault } from '../../logic/episodes'
import { useMoment } from '../../parts/player'
import { EPISODES } from '../../words'
import { useEpisodePatch, useUndoable, type PartProps } from './shared'

const UNITS = ['minutes', 'seconds'] as const

interface ChapterFormProps {
  /** The chapter being changed, or undefined for a new one. */
  chapter: Chapter | undefined
  others: readonly Chapter[]
  total: number
  onSave: (chapter: Chapter) => void
  onClose: () => void
}

/** One chapter's title, start and length. It refuses a chapter that overlaps or runs past the end. */
function ChapterForm({ chapter, others, total, onSave, onClose }: ChapterFormProps) {
  const words = EPISODES.chapters.form
  const [title, setTitle] = useState(chapter?.title ?? '')
  const [start, setStart] = useState<number | null>(chapter?.start ?? afterChapters(others))
  const [duration, setDuration] = useState<number | null>(chapter?.duration ?? 5)
  const [tried, setTried] = useState(false)

  const next: Chapter = {
    id: chapter?.id ?? '',
    title: title.trim(),
    start: start ?? 0,
    duration: duration ?? 0,
  }
  const fault = chapterFault(next, others, total)
  const shown = tried ? fault : null

  return (
    <Drawer
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={chapter === undefined ? words.addTitle : words.editTitle}
      description={total > 0 ? words.about(lengthText(total)) : words.aboutNoAudio}
      closeLabel={words.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button
            label={chapter === undefined ? words.add : words.save}
            onClick={() => {
              setTried(true)
              if (fault === null) onSave({ ...next, id: chapter?.id ?? `chapter-${Date.now()}` })
            }}
          />
        </>
      }
    >
      <Stack gap={5}>
        <FormField
          label={words.name}
          required
          error={shown === 'title' ? words.faults.title : undefined}
        >
          <Input
            value={title}
            onChange={setTitle}
            placeholder={words.namePlaceholder}
            maxLength={60}
            autoFocus
          />
        </FormField>
        <FormField
          label={words.start}
          description={words.startHelp}
          error={shown === 'overlap' ? words.faults.overlap : undefined}
        >
          <DurationInput
            value={start}
            onChange={setStart}
            units={UNITS}
            min={0}
            messages={{ empty: words.empty }}
          />
        </FormField>
        <FormField
          label={words.length}
          description={words.lengthHelp}
          error={
            shown === 'length'
              ? words.faults.length
              : shown === 'past-end'
                ? words.faults['past-end']
                : undefined
          }
        >
          <DurationInput
            value={duration}
            onChange={setDuration}
            units={UNITS}
            min={0}
            messages={{ empty: words.empty }}
          />
        </FormField>
      </Stack>
    </Drawer>
  )
}

/**
 * An episode's chapters in the order they are heard. A press on a chapter's play control moves
 * the player to its start, and the chapter being heard is marked.
 */
export function Chapters({ episode, player, total }: PartProps) {
  const words = EPISODES.chapters
  const patch = useEpisodePatch(episode.id)
  const undoable = useUndoable()
  const [form, setForm] = useState<{ chapter: Chapter | undefined } | null>(null)
  const chapters = byStart(episode.chapters)
  const playing = useMoment(player.clock, (seconds, moving) =>
    total > 0 && (moving || seconds > 0) ? (chapterAt(chapters, seconds)?.id ?? null) : null,
  )
  const covered = chapters.reduce((sum, chapter) => sum + chapter.duration, 0)

  const add = (
    <Button
      variant="soft"
      icon="add"
      label={words.add}
      onClick={() => setForm({ chapter: undefined })}
    />
  )

  return (
    <>
      {chapters.length === 0 ? (
        <EmptyState
          icon="list-bulleted"
          title={words.emptyTitle}
          description={words.emptyBody}
          headingLevel={3}
          action={add}
        />
      ) : (
        <Stack gap={4}>
          <DataTable
            label={words.caption}
            data={chapters}
            getRowId={(chapter) => chapter.id}
            getRowName={(chapter) => chapter.title}
            emptyState={{
              icon: 'list-bulleted',
              title: words.emptyTitle,
              description: words.emptyBody,
            }}
            columns={[
              {
                key: 'number',
                header: words.number,
                numeric: true,
                cell: (chapter) => chapters.indexOf(chapter) + 1,
              },
              {
                key: 'title',
                header: words.title,
                width: 'fill',
                cell: (chapter) => (
                  <Inline gap={2} align="center" wrap>
                    <Text>{chapter.title}</Text>
                    {playing === chapter.id ? <Badge tone="accent">{words.playing}</Badge> : null}
                  </Inline>
                ),
              },
              {
                key: 'start',
                header: words.start,
                numeric: true,
                hideOrder: 2,
                cell: (chapter) => clockText(chapter.start),
              },
              {
                key: 'length',
                header: words.length,
                numeric: true,
                hideOrder: 1,
                cell: (chapter) => lengthText(chapter.duration),
              },
              {
                key: 'actions',
                header: words.actions,
                cell: (chapter) => (
                  <Inline gap={1}>
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="run"
                      disabled={total === 0}
                      label={words.go(chapter.title, clockText(chapter.start))}
                      onClick={() => player.seek(chapter.start)}
                    />
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="edit"
                      label={words.edit(chapter.title)}
                      onClick={() => setForm({ chapter })}
                    />
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="delete"
                      label={words.remove(chapter.title)}
                      onClick={() => {
                        undoable(
                          words.removed(chapter.title),
                          EPISODES.remove.undo,
                          EPISODES.release.toasts.undone,
                        )
                        patch({
                          chapters: episode.chapters.filter((held) => held.id !== chapter.id),
                        })
                      }}
                    />
                  </Inline>
                ),
              },
            ]}
          />
          <Inline gap={3} align="center" justify="between" wrap>
            <Text size="sm" tone="secondary">
              {total > 0 ? words.covered(lengthText(covered), lengthText(total)) : null}
            </Text>
            {add}
          </Inline>
        </Stack>
      )}
      {form === null ? null : (
        <ChapterForm
          chapter={form.chapter}
          others={episode.chapters.filter((held) => held.id !== form.chapter?.id)}
          total={total}
          onClose={() => setForm(null)}
          onSave={(next) => {
            patch({
              chapters: byStart([...episode.chapters.filter((held) => held.id !== next.id), next]),
            })
            setForm(null)
          }}
        />
      )}
    </>
  )
}
