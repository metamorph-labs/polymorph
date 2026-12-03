import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  FileUpload,
  FormField,
  Inline,
  Input,
  MultiSelect,
  RichTextInput,
  SegmentedControl,
  Select,
  SplitButton,
  Stack,
  Text,
  toast,
  type FileUploadItem,
} from '@polymorph/react-ui'

import type { AccountId, Attachment, Draft, DraftMode, Party } from '../data/types'
import { LOCALE, kindOf } from '../format'
import { isAddress, isUntouched, partyOf, replyRecipients, subjectFor } from '../logic/compose'
import { latest as latest_ } from '../logic/mailbox'
import { useCommands } from '../state/commands'
import { myAddresses, useMail } from '../state/store'
import { COMPOSE } from '../words'
import { WhenPicker } from './WhenPicker'

const MAX_BYTES = 10 * 1024 * 1024
const SAVE_AFTER_MS = 500
const UPLOAD_STEP_MS = 180

const ANSWERS: readonly Exclude<DraftMode, 'new'>[] = ['reply', 'replyAll', 'forward']

interface Upload {
  id: string
  name: string
  size: number
  progress: number
}

export interface ComposerParts {
  /** The fields, top to bottom. */
  fields: ReactNode
  /** Send, send later and discard, with the saved line. */
  actions: ReactNode
  /** The dialogs the actions open. */
  overlays: ReactNode
  /** Sends the message now. */
  send: () => void
}

export interface ComposerOptions {
  /** The composer is a page: it shows From and Subject, and a tall editor. */
  page?: boolean
  /** Called after the message is sent, scheduled or the draft discarded. */
  onLeave?: () => void
}

/**
 * Writing one message. The draft is the store's: every change is saved a moment after it is made
 * and when the composer goes, so a draft is never lost and is in Drafts at once. Recipients are
 * chips chosen from contacts or typed as addresses. Files "upload" on a timer, because nothing is
 * sent anywhere.
 */
export function useComposer(
  draft: Draft,
  { page = false, onLeave }: ComposerOptions = {},
): ComposerParts {
  const { state, dispatch, clock, newId, now } = useMail()
  const commands = useCommands()
  const [held, setHeld] = useState(draft)
  const [showCc, setShowCc] = useState(draft.cc.length > 0)
  const ccShown = showCc || held.cc.length > 0
  const [attaching, setAttaching] = useState(draft.attachments.length > 0 || page)
  const [uploads, setUploads] = useState<Upload[]>([])
  const [problem, setProblem] = useState<'noRecipient' | 'noSubject' | null>(null)
  const [scheduling, setScheduling] = useState(false)
  const [typed, setTyped] = useState({ to: '', cc: '' })
  const [discarding, setDiscarding] = useState(false)

  // The newest text, and whether it has been stored. A draft that was sent or discarded is gone
  // and is not stored again when the composer leaves.
  const latest = useRef(held)
  const dirty = useRef(false)
  const gone = useRef(false)
  const save = useCallback(() => {
    if (!dirty.current || gone.current) return
    dirty.current = false
    dispatch({ type: 'saveDraft', draft: { ...latest.current, savedAt: clock() } })
  }, [dispatch, clock])

  useEffect(() => {
    latest.current = held
    if (!dirty.current) return undefined
    const timer = setTimeout(save, SAVE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [held, save])
  useEffect(() => save, [save])

  const edit = (patch: Partial<Draft>) => {
    dirty.current = true
    setProblem(null)
    setHeld((current) => ({ ...current, ...patch }))
  }

  // Each upload gains a share of its size on a timer, then becomes an attachment of the draft.
  const uploading = uploads.length > 0
  useEffect(() => {
    if (!uploading) return undefined
    const timer = setInterval(() => {
      setUploads((current) => {
        const done = current.filter((upload) => upload.progress >= 80)
        if (done.length > 0) {
          const added: Attachment[] = done.map((upload) => ({
            id: upload.id,
            name: upload.name,
            kind: kindOf(upload.name),
            size: upload.size,
          }))
          dirty.current = true
          setHeld((draftNow) => ({
            ...draftNow,
            attachments: [...draftNow.attachments, ...added],
          }))
        }
        return current
          .filter((upload) => upload.progress < 80)
          .map((upload) => ({ ...upload, progress: upload.progress + 20 }))
      })
    }, UPLOAD_STEP_MS)
    return () => clearInterval(timer)
  }, [uploading])

  const options = [...state.contacts]
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE))
    .map((contact) => ({
      value: contact.email,
      label: contact.name,
      description: contact.company === '' ? contact.email : `${contact.email} · ${contact.company}`,
    }))
  const parties = (emails: string[]): Party[] =>
    emails.map((email) => partyOf(email, state.contacts))
  const recipients = (which: 'to' | 'cc', label: string, error?: string) => (
    <FormField label={label} error={error}>
      <MultiSelect
        options={options}
        value={held[which].map((party) => party.email)}
        onChange={(emails) => {
          edit({ [which]: parties(emails) })
          // The member keeps the typed text after a choice. A person adding people types the
          // next name, so the text goes once one is added.
          setTyped((current) => ({ ...current, [which]: '' }))
        }}
        inputValue={typed[which]}
        onInputChange={(text) => setTyped((current) => ({ ...current, [which]: text }))}
        allowCustom
        validate={(raw) => (isAddress(raw) ? raw.trim().toLowerCase() : null)}
        placeholder={COMPOSE.recipientPlaceholder}
        emptyMessage={COMPOSE.noMatch}
        messages={{ add: COMPOSE.addAddress, refused: COMPOSE.invalidAddress }}
      />
    </FormField>
  )

  const leave = () => {
    gone.current = true
    onLeave?.()
  }
  const send = (sendAt?: string) => {
    const stopped = commands.send({ ...latest.current, savedAt: clock() }, sendAt)
    if (stopped !== null) {
      setProblem(stopped)
      return
    }
    leave()
  }
  const discard = () => {
    gone.current = true
    dispatch({ type: 'discardDraft', id: held.id })
    toast({ title: COMPOSE.discarded, durationMs: 3000 })
    onLeave?.()
  }

  const signature = state.preferences?.signatures[held.account]
  const untouched = signature !== undefined && isUntouched(held, signature)
  const files: FileUploadItem[] = [
    ...held.attachments.map((attachment): FileUploadItem => ({
      id: attachment.id,
      name: attachment.name,
      size: attachment.size,
      status: 'done',
    })),
    ...uploads.map((upload): FileUploadItem => ({
      id: upload.id,
      name: upload.name,
      size: upload.size,
      status: 'uploading',
      progress: upload.progress,
    })),
  ]
  const accounts = state.persona === null ? [] : Object.values(state.persona.accounts)
  const conversation = state.conversations.find((other) => other.id === held.conversationId)
  const savedAt = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(
    new Date(held.savedAt),
  )

  const addFiles = (added: File[]) => {
    setUploads((current) => [
      ...current,
      ...added.map((file) => ({ id: newId('f'), name: file.name, size: file.size, progress: 0 })),
    ])
  }

  const fields = (
    <Stack gap={4}>
      {page || conversation === undefined ? null : (
        <SegmentedControl
          label={COMPOSE.modes[held.mode]}
          size="sm"
          value={held.mode}
          options={ANSWERS.map((mode) => ({ value: mode, label: COMPOSE.modes[mode] }))}
          onChange={(value) => {
            const mode = value as Exclude<DraftMode, 'new'>
            const message =
              conversation.messages.find((other) => other.id === held.messageId) ??
              latest_(conversation)
            if (mode === held.mode || message === undefined) return
            // The text stays. Who it goes to, its subject and its files follow the new kind.
            edit({
              mode,
              ...replyRecipients(message, mode, myAddresses(state)),
              subject: subjectFor(conversation.subject, mode),
              attachments: mode === 'forward' ? message.attachments : [],
            })
            if (mode !== 'forward') setShowCc(false)
          }}
        />
      )}
      {page ? (
        <FormField label={COMPOSE.from}>
          <Select
            value={held.account}
            options={accounts.map((account) => ({
              value: account.id,
              label: `${account.label} · ${account.email}`,
            }))}
            onChange={(account) => {
              if (account !== null) edit({ account: account as AccountId })
            }}
          />
        </FormField>
      ) : null}
      {recipients(
        'to',
        COMPOSE.to,
        problem === 'noRecipient' ? COMPOSE.problems.noRecipient : undefined,
      )}
      {ccShown ? recipients('cc', COMPOSE.cc) : null}
      {page || held.mode === 'forward' ? (
        <FormField
          label={COMPOSE.subject}
          error={problem === 'noSubject' ? COMPOSE.problems.noSubject : undefined}
        >
          <Input
            value={held.subject}
            placeholder={COMPOSE.subjectPlaceholder}
            onChange={(subject) => edit({ subject })}
          />
        </FormField>
      ) : null}
      <FormField label={COMPOSE.body}>
        <RichTextInput
          value={held.body}
          onChange={(body) => edit({ body })}
          placeholder={COMPOSE.bodyPlaceholder}
          minRows={page ? 12 : 6}
          maxRows={24}
          autoFocus={!page}
          onSubmit={() => send()}
          onFiles={(dropped) => {
            setAttaching(true)
            addFiles(dropped)
          }}
        />
      </FormField>
      {attaching ? (
        <FormField label={COMPOSE.attachments}>
          <FileUpload
            files={files}
            title={COMPOSE.attach}
            hint={COMPOSE.attachHint}
            maxSize={MAX_BYTES}
            onFilesAdd={addFiles}
            onReject={(rejections) =>
              rejections.forEach((rejection) =>
                toast({
                  tone: 'danger',
                  title: COMPOSE.tooLarge(rejection.file.name),
                  durationMs: 6000,
                }),
              )
            }
            onRemove={(id) => {
              setUploads((current) => current.filter((upload) => upload.id !== id))
              edit({ attachments: held.attachments.filter((kept) => kept.id !== id) })
            }}
          />
        </FormField>
      ) : null}
    </Stack>
  )

  const actions = (
    <Inline gap={2} align="center" wrap>
      <SplitButton
        label={COMPOSE.send}
        icon="send"
        menuLabel={COMPOSE.sendMenu}
        disabled={uploading}
        onClick={() => send()}
        entries={[{ label: COMPOSE.sendLater, icon: 'time', onSelect: () => setScheduling(true) }]}
      />
      {ccShown ? null : (
        <Button
          variant="ghost"
          tone="neutral"
          label={COMPOSE.addCc}
          onClick={() => setShowCc(true)}
        />
      )}
      {attaching ? null : (
        <Button
          variant="ghost"
          tone="neutral"
          icon="attach"
          label={COMPOSE.attach}
          onClick={() => setAttaching(true)}
        />
      )}
      <Text size="sm" tone="secondary">
        {COMPOSE.saved(savedAt)}
      </Text>
      <Button
        variant="ghost"
        tone="danger"
        icon="delete"
        label={COMPOSE.discard}
        onClick={() => (untouched ? discard() : setDiscarding(true))}
      />
    </Inline>
  )

  const overlays = (
    <>
      <Dialog
        title={COMPOSE.schedule.title}
        size="sm"
        open={scheduling}
        onOpenChange={setScheduling}
      >
        <WhenPicker
          now={now}
          words={COMPOSE.schedule}
          label={COMPOSE.schedule.title}
          onPick={(at) => {
            setScheduling(false)
            send(at)
          }}
        />
      </Dialog>
      <ConfirmDialog
        title={COMPOSE.discardTitle}
        description={COMPOSE.discardBody}
        confirmLabel={COMPOSE.discardConfirm}
        cancelLabel={COMPOSE.discardCancel}
        tone="danger"
        open={discarding}
        onOpenChange={setDiscarding}
        onConfirm={discard}
      />
    </>
  )

  return { fields, actions, overlays, send: () => send() }
}

export interface ComposerProps {
  draft: Draft
}

/** The composer inside a conversation, under its messages. */
export function Composer({ draft }: ComposerProps) {
  const { fields, actions, overlays } = useComposer(draft)
  return (
    <Card as="section" title={COMPOSE.modes[draft.mode]}>
      <Stack gap={4}>
        {fields}
        {actions}
        {overlays}
      </Stack>
    </Card>
  )
}
