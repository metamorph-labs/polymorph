import { useEffect, useState } from 'react'

import {
  Button,
  FormField,
  Popover,
  PromptInput,
  RecordButton,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  toast,
  type PromptAttachment,
} from '@polymorph/react-ui'

import { playbookOf } from '../data/playbooks'
import type { Attachment, Conversation, Length, PromptContext, Source, Tone } from '../data/types'
import { LOCALE, lengthText } from '../format'
import { running } from '../logic/tree'
import { artifactOf, personOf, preferencesOf, useApp } from '../state/store'
import { CHAT } from '../words'
import { keepSound, useRecorder } from './voice'

/** The message field's id, which the `/` key looks for. */
export const MESSAGE_FIELD = 'understory-message'

const MAX_BYTES = 500_000
const ACCEPT = '.txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json'
const TONES: readonly Tone[] = ['plain', 'warm', 'formal']
const LENGTHS: readonly Length[] = ['brief', 'standard', 'thorough']

interface Held extends PromptAttachment {
  /** The file's text, a paragraph each, once it has been read. */
  paragraphs?: string[]
  voice?: { seconds: number }
}

/** A file's text as paragraphs: blank lines part them, and a file with none is split by line. */
function paragraphsOf(text: string): string[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter((block) => block !== '')
  if (blocks.length > 1) return blocks
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/** How Fern replies, behind one control in the composer. */
function ReplyStyle() {
  const { state, dispatch } = useApp()
  const preferences = preferencesOf(state)
  const words = CHAT.composer
  return (
    <Popover
      label={words.styleTitle}
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="settings"
          label={words.style}
        />
      }
    >
      <Stack gap={4}>
        <Text size="sm" tone="secondary">
          {words.styleHelp}
        </Text>
        <FormField label={words.tone}>
          <SegmentedControl
            size="sm"
            label={words.tone}
            value={preferences.tone}
            onChange={(tone) => dispatch({ type: 'preferences', patch: { tone: tone as Tone } })}
            options={TONES.map((value) => ({ value, label: CHAT.tones[value] }))}
          />
        </FormField>
        <FormField label={words.length}>
          <SegmentedControl
            size="sm"
            label={words.length}
            value={preferences.length}
            onChange={(length) =>
              dispatch({ type: 'preferences', patch: { length: length as Length } })
            }
            options={LENGTHS.map((value) => ({ value, label: CHAT.lengths[value] }))}
          />
        </FormField>
        <FormField label={words.reasoning}>
          <Switch
            checked={preferences.showReasoning}
            onCheckedChange={(showReasoning) =>
              dispatch({ type: 'preferences', patch: { showReasoning } })
            }
          />
        </FormField>
      </Stack>
    </Popover>
  )
}

/** What a person has written and attached and not yet sent. */
export interface Draft {
  text: string
  setText: (text: string) => void
  files: Held[]
  setFiles: (change: (held: Held[]) => Held[]) => void
  picked: { id: string; text: string }[]
  setPicked: (
    change: (held: { id: string; text: string }[]) => { id: string; text: string }[],
  ) => void
}

/**
 * The draft, held by the page. ConversationPage draws its composer again when the pane beside the
 * thread opens or closes, and a draft held inside the composer would be lost with it.
 */
export function useDraft(): Draft {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<Held[]>([])
  const [picked, setPicked] = useState<{ id: string; text: string }[]>([])
  return { text, setText, files, setFiles, picked, setPicked }
}

export interface ComposerProps {
  draft: Draft
  projectId: string
  /** The conversation the composer writes to. With none, the first message starts one. */
  conversation: Conversation | undefined
  /** The artifact open beside the conversation, which a request for a change is about. */
  openArtifactId: string | null
  /** Told the id of the conversation a first message started. */
  onStarted: (conversationId: string) => void
  autoFocus?: boolean
}

/**
 * The composer: the message field, the files and the voice note it carries, the sources `@`
 * names and the requests `/` prepares. A text file is read here, in the browser, and joins the
 * project's library when the message is sent.
 */
export function Composer({
  draft,
  projectId,
  conversation,
  openArtifactId,
  onStarted,
  autoFocus,
}: ComposerProps) {
  const { state, send, stop, now, newId } = useApp()
  const { text, setText, files, setFiles, picked, setPicked } = draft
  const words = CHAT.composer
  const sources = state.sources.filter((source) => source.projectId === projectId)
  const open = artifactOf(state, openArtifactId)
  const archived = conversation !== undefined && conversation.archivedAt !== null
  const busy = conversation !== undefined && running(conversation) !== undefined
  const started = conversation !== undefined && conversation.messages.length > 0
  const me = personOf(state, state.me)

  // A new conversation has one thing to do, so the field takes the keyboard. The shell moves focus
  // to a new page's heading a frame after the page arrives, so the field takes it a frame later.
  useEffect(() => {
    if (started || archived) return undefined
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => document.getElementById(MESSAGE_FIELD)?.focus())
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [started, archived])

  const recorder = useRecorder(
    (url, seconds) => {
      const id = newId('v')
      keepSound(id, url)
      setFiles((held) => [
        ...held,
        { id, name: CHAT.voice.name(lengthText(seconds)), status: 'done', voice: { seconds } },
      ])
      toast.success(CHAT.voice.added, { description: CHAT.voice.addedBody, durationMs: 4000 })
    },
    (fault) => {
      if (fault === 'unsupported') {
        toast.danger(CHAT.voice.unsupportedTitle, {
          description: CHAT.voice.unsupported,
          durationMs: 8000,
        })
      } else if (fault === 'waiting') {
        toast.info(CHAT.voice.waitingTitle, { description: CHAT.voice.waiting, durationMs: 8000 })
      } else {
        toast.danger(CHAT.voice.deniedTitle, { description: CHAT.voice.denied, durationMs: 8000 })
      }
    },
  )

  const settle = (id: string, patch: Partial<Held>) =>
    setFiles((held) => held.map((file) => (file.id === id ? { ...file, ...patch } : file)))

  const attach = (added: File[]) => {
    for (const file of added) {
      const id = newId('f')
      setFiles((held) => [...held, { id, name: file.name, size: file.size, status: 'uploading' }])
      file.text().then(
        (read) => {
          if (read.includes('\u0000')) {
            settle(id, { status: 'error', message: CHAT.attach.unreadable })
            return
          }
          const paragraphs = paragraphsOf(read)
          if (paragraphs.length === 0) settle(id, { status: 'error', message: CHAT.attach.empty })
          else settle(id, { status: 'done', paragraphs })
        },
        () => settle(id, { status: 'error', message: CHAT.attach.unreadable }),
      )
    }
  }

  const submit = (value: string) => {
    const ready = files.filter((file) => file.status === 'done')
    const at = now()
    const month = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(
      new Date(at),
    )
    const added: Source[] = []
    const attachments: Attachment[] = ready.map((file) => {
      if (file.voice !== undefined)
        return { id: file.id, name: file.name, size: 0, voice: file.voice }
      const sourceId = newId('s')
      added.push({
        id: sourceId,
        projectId,
        title: file.name.replace(/\.[a-z0-9]+$/i, ''),
        kind: 'upload',
        author: me.name,
        published: month,
        origin: file.name,
        addedAt: at,
        paragraphs: file.paragraphs ?? [],
      })
      return { id: file.id, name: file.name, size: file.size ?? 0, sourceId }
    })
    // A pick is kept only while the text it wrote is still in the message.
    const mentioned = picked.filter((pick) => value.includes(pick.text)).map(({ id }) => id)
    const about: PromptContext = {
      ...(open === undefined ? {} : { artifactId: open.id }),
      ...(mentioned.length === 0 ? {} : { mentioned }),
    }
    const id = send({
      projectId,
      conversationId: conversation?.id ?? null,
      text: value.trim(),
      attachments,
      sources: added,
      ...(Object.keys(about).length === 0 ? {} : { about }),
    })
    setText('')
    setFiles(() => [])
    setPicked(() => [])
    if (conversation === undefined) onStarted(id)
  }

  const prompts = started
    ? open === undefined
      ? []
      : CHAT.followUps[open.kind]
    : (playbookOf(projectId)?.prompts ?? CHAT.genericPrompts)

  return (
    <PromptInput
      id={MESSAGE_FIELD}
      label={words.label}
      placeholder={
        archived
          ? words.archived
          : open === undefined
            ? words.placeholder
            : words.placeholderChange(open.title)
      }
      value={text}
      onChange={setText}
      onSubmit={submit}
      onStop={() => {
        if (conversation !== undefined) stop(conversation.id)
      }}
      streaming={busy}
      disabled={archived}
      autoFocus={autoFocus}
      maxRows={8}
      hint={words.hint}
      messages={words.messages}
      suggestedPrompts={archived ? [] : prompts}
      attachments={files.map(({ id, name, size, status, message }) => ({
        id,
        name,
        ...(size === undefined ? {} : { size }),
        ...(status === undefined ? {} : { status }),
        ...(message === undefined ? {} : { message }),
      }))}
      onRemoveAttachment={(id) => setFiles((held) => held.filter((file) => file.id !== id))}
      onAttach={attach}
      onReject={(rejections) => {
        for (const { file, reason } of rejections) {
          toast.danger(file.name, {
            description:
              reason === 'size'
                ? CHAT.attach.tooBig
                : reason === 'type'
                  ? CHAT.attach.wrongType
                  : CHAT.attach.tooMany,
            durationMs: 6000,
          })
        }
      }}
      accept={ACCEPT}
      multiple
      maxSize={MAX_BYTES}
      triggers={[
        {
          char: '@',
          label: words.sources,
          options: sources.map((source) => ({
            id: source.id,
            label: source.title,
            description: `${source.author} · ${source.published}`,
            icon: 'document' as const,
          })),
          onSelect: (option) =>
            setPicked((held) => [...held, { id: option.id, text: `@${option.label}` }]),
        },
        {
          char: '/',
          label: words.commands,
          at: 'start',
          options: CHAT.commands.map((command) => ({ ...command, icon: 'run' as const })),
        },
      ]}
      leading={<ReplyStyle />}
      trailing={
        <RecordButton
          size="sm"
          label={words.record}
          stopLabel={words.stopRecording}
          recording={recorder.recording}
          elapsed={recorder.elapsed}
          level={recorder.level}
          locale={LOCALE}
          onStart={recorder.start}
          onStop={recorder.stop}
          disabled={archived || busy}
        />
      }
    />
  )
}
