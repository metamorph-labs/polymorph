import { useState } from 'react'

import { RICH_TEXT_FORMAT } from '@polymorph/engine/rich-text'
import {
  Button,
  Card,
  Combobox,
  ErrorSummary,
  FormField,
  FormPage,
  Grid,
  Input,
  NumberInput,
  Stack,
  TagInput,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import { nextNumber } from '../logic/episodes'
import { goBack, navigate, paths } from '../router'
import { livePictures, useStudio } from '../state/store'
import { EPISODES } from '../words'

/**
 * Starting an episode: a title, a number, a sentence, who is on it and a cover. The rest of an
 * episode is made on its own page, so the form asks only for what a draft needs.
 */
export function NewEpisodePage() {
  const { state, dispatch, now } = useStudio()
  const [title, setTitle] = useState('')
  const [number, setNumber] = useState<number | null>(nextNumber(state.episodes))
  const [summary, setSummary] = useState('')
  const [hostId, setHostId] = useState<string | null>(
    state.people.find((person) => person.role === 'Host')?.id ?? null,
  )
  const [guests, setGuests] = useState<string[]>([])
  const [coverId, setCoverId] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const words = EPISODES.create

  const clean = title.trim()
  const faults = {
    title:
      clean === ''
        ? words.nameRequired
        : state.episodes.some((episode) => episode.title.toLowerCase() === clean.toLowerCase())
          ? words.nameTaken
          : null,
    number:
      number === null || number < 1
        ? words.numberRequired
        : state.episodes.some((episode) => episode.number === number)
          ? words.numberTaken
          : null,
    host: hostId === null ? words.hostRequired : null,
  }
  const listed = (
    [
      ['episode-title', faults.title],
      ['episode-number', faults.number],
      ['episode-host', faults.host],
    ] as const
  ).flatMap(([fieldId, label]) => (label === null ? [] : [{ fieldId, label }]))

  const submit = () => {
    setTried(true)
    if (listed.length > 0 || number === null || hostId === null) return
    const at = now()
    const id = `episode-${Date.parse(at)}`
    dispatch({
      type: 'createEpisode',
      episode: {
        id,
        number,
        title: clean,
        summary: summary.trim(),
        state: 'draft',
        publishAt: null,
        publishedAt: null,
        hostId,
        guests,
        coverId,
        audioTakeId: null,
        chapters: [],
        notes: { format: RICH_TEXT_FORMAT, blocks: [] },
        transcript: [],
        takes: [],
        files: [],
        done: coverId === null ? [] : ['cover'],
        updatedAt: at,
        plays: 0,
      },
    })
    toast.success(words.created(clean), { durationMs: 4000 })
    navigate(paths.episode(id), { replace: true })
  }

  return (
    <FormPage
      title={words.title}
      description={words.description}
      backLabel={words.back}
      onBack={() => goBack(paths.episodes)}
      onSubmit={submit}
      actions={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={words.cancel}
            onClick={() => goBack(paths.episodes)}
          />
          <Button type="submit" label={words.submit} />
        </>
      }
    >
      {tried && listed.length > 0 ? <ErrorSummary title={words.errors} errors={listed} /> : null}
      <Card title={words.basics}>
        <Stack gap={5}>
          <Grid columns={2} gap={4}>
            <FormField
              id="episode-title"
              label={words.name}
              required
              error={tried ? (faults.title ?? undefined) : undefined}
            >
              <Input
                value={title}
                onChange={setTitle}
                placeholder={words.namePlaceholder}
                maxLength={80}
                autoFocus
              />
            </FormField>
            <FormField
              id="episode-number"
              label={words.number}
              required
              error={tried ? (faults.number ?? undefined) : undefined}
            >
              <NumberInput value={number} onChange={setNumber} min={1} max={999} step={1} />
            </FormField>
          </Grid>
          <FormField label={words.summary} description={words.summaryHelp}>
            <Textarea value={summary} onChange={setSummary} rows={2} maxLength={160} />
          </FormField>
        </Stack>
      </Card>
      <Card title={words.people}>
        <Stack gap={5}>
          <FormField
            id="episode-host"
            label={words.host}
            required
            error={tried ? (faults.host ?? undefined) : undefined}
          >
            <Combobox
              value={hostId}
              onChange={setHostId}
              placeholder={words.hostPlaceholder}
              emptyMessage={words.hostEmpty}
              options={state.people.map((person) => ({
                value: person.id,
                label: person.name,
                description: person.role,
              }))}
            />
          </FormField>
          <FormField label={words.guests} description={words.guestsHelp}>
            <TagInput
              value={guests}
              onChange={setGuests}
              placeholder={words.guestPlaceholder}
              removeLabel={words.removeGuest}
              max={4}
            />
          </FormField>
          <FormField label={words.cover} description={words.coverHelp}>
            <Combobox
              clearable
              value={coverId}
              onChange={setCoverId}
              placeholder={words.coverPlaceholder}
              emptyMessage={words.coverEmpty}
              options={livePictures(state).map((picture) => ({
                value: picture.id,
                label: picture.name,
                description: picture.tags.join(', '),
              }))}
            />
          </FormField>
        </Stack>
      </Card>
    </FormPage>
  )
}
