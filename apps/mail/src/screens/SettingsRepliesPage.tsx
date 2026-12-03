import { parseDate } from '@internationalized/date'
import { useRef, useState } from 'react'

import { emptyRichText, isRichTextEmpty, richTextExcerpt } from '@polymorph/engine/rich-text'
import {
  Button,
  DateRangePicker,
  Dialog,
  FormField,
  Input,
  RichTextInput,
  SettingsPage,
  SettingsRow,
  Stack,
  Switch,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import type { Account, AccountId, OutOfOffice } from '../data/types'
import { dayText, LOCALE } from '../format'
import { useMail } from '../state/store'
import { SETTINGS } from '../words/settings'
import { SettingsNav } from './SettingsNav'

/**
 * What Sorrel adds to the mail the person sends: a signature for each address, and the reply it
 * sends while they are away. A signature and the reply are typed values, so each row's Button
 * opens a Dialog that holds the field and saves it, as the settings page's spec says. The switch
 * and the dates apply as they change.
 */

const ACCOUNTS: readonly AccountId[] = ['work', 'personal']

/** How many days a reply turned on without dates of its own runs, today included. */
const AWAY_DAYS = 7

/** How much of a signature its row shows. */
const EXCERPT = 90

export function SettingsRepliesPage() {
  const { state, dispatch, now } = useMail()
  const words = SETTINGS.replies
  const [signature, setSignature] = useState<{
    open: boolean
    session: number
    account: AccountId
  }>({ open: false, session: 0, account: 'work' })
  const [reply, setReply] = useState({ open: false, session: 0 })

  const preferences = state.preferences
  const persona = state.persona
  if (preferences === null || persona === null) return null

  const away = preferences.outOfOffice
  const today = now.slice(0, 10)
  const setAway = (patch: Partial<OutOfOffice>) =>
    dispatch({ type: 'preferences', patch: { outOfOffice: { ...away, ...patch } } })

  // A reply turned on with no dates, or with dates already past, runs from today for a week,
  // and one with no words says the default ones, so turning it on is enough to have a reply.
  const switchAway = (on: boolean) => {
    if (!on) {
      setAway({ on: false })
      toast({ id: 'away', title: words.awayTurnedOff, durationMs: 3000 })
      return
    }
    const stale = away.start === '' || away.end === '' || away.end < today
    const start = stale ? today : away.start
    const end = stale
      ? parseDate(today)
          .add({ days: AWAY_DAYS - 1 })
          .toString()
      : away.end
    setAway({
      on: true,
      start,
      end,
      subject: away.subject.trim() === '' ? words.defaults.subject : away.subject,
      message: away.message.trim() === '' ? words.defaults.message : away.message,
    })
    toast({ id: 'away', title: words.awayTurnedOn(dayText(end)), durationMs: 4000 })
  }

  const dated = away.start !== '' && away.end !== ''

  return (
    <SettingsPage title={words.title} description={words.description}>
      <SettingsNav section="replies" />

      <SettingsRow.Group title={words.signatures}>
        {ACCOUNTS.map((id) => {
          const account = persona.accounts[id]
          const held = preferences.signatures[id]
          return (
            <SettingsRow
              key={id}
              label={words.signatureRow(account.label)}
              description={
                isRichTextEmpty(held) ? words.signatureNone : richTextExcerpt(held, EXCERPT)
              }
              control={
                <Button
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  icon="edit"
                  label={words.signatureEdit(account.label)}
                  onClick={() =>
                    setSignature((open) => ({
                      open: true,
                      session: open.session + 1,
                      account: id,
                    }))
                  }
                />
              }
            />
          )
        })}
      </SettingsRow.Group>

      <SettingsRow.Group title={words.away}>
        <SettingsRow
          label={words.awaySwitch}
          description={
            away.on && dated ? words.awayOn(dayText(away.start), dayText(away.end)) : words.awayOff
          }
          control={<Switch checked={away.on} onCheckedChange={switchAway} />}
        />
        <SettingsRow
          label={words.dates}
          description={words.datesHelp}
          control={
            <DateRangePicker
              size="sm"
              locale={LOCALE}
              value={dated ? { start: parseDate(away.start), end: parseDate(away.end) } : null}
              onChange={(range) => {
                if (range === null) return
                const start = range.start.toString()
                const end = range.end.toString()
                setAway({ start, end })
                toast({
                  id: 'away-dates',
                  title: words.datesChanged(dayText(start), dayText(end)),
                  durationMs: 3000,
                })
              }}
            />
          }
        />
        <SettingsRow
          label={words.reply}
          description={away.subject.trim() === '' ? words.replyNone : away.subject}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="edit"
              label={words.replyEdit}
              onClick={() => setReply((open) => ({ open: true, session: open.session + 1 }))}
            />
          }
        />
      </SettingsRow.Group>

      <SignatureDialog
        key={`signature-${signature.session}`}
        account={persona.accounts[signature.account]}
        open={signature.open}
        onOpenChange={(open) => setSignature((held) => ({ ...held, open }))}
      />
      <ReplyDialog
        key={`reply-${reply.session}`}
        open={reply.open}
        onOpenChange={(open) => setReply((held) => ({ ...held, open }))}
      />
    </SettingsPage>
  )
}

interface SignatureDialogProps {
  account: Account
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * One address's signature, in bold, italic and links only, since a signature is a few lines
 * under a message. Mod+Enter saves, as the Save button does. An empty signature is saved too,
 * and leaves the address with none.
 *
 * The field takes no `autoFocus`. The dialog records where focus was as it opens, and the field
 * would already have taken focus by then, so closing would leave focus on the page's body
 * instead of the button that opened the dialog.
 */
function SignatureDialog({ account, open, onOpenChange }: SignatureDialogProps) {
  const { state, dispatch } = useMail()
  const words = SETTINGS.replies
  const signatures = state.preferences?.signatures
  const [draft, setDraft] = useState(() => signatures?.[account.id] ?? emptyRichText())

  const save = (signature = draft) => {
    if (signatures === undefined) return
    dispatch({
      type: 'preferences',
      patch: { signatures: { ...signatures, [account.id]: signature } },
    })
    toast.success(words.signatureSaved(account.label))
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.signatureTitle(account.label)}
      description={words.signatureDescription(account.email)}
      closeLabel={words.close}
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label={words.cancel}
            onClick={() => onOpenChange(false)}
          />
          <Button icon="confirm" label={words.signatureSave} onClick={() => save()} />
        </>
      }
    >
      <FormField label={words.signatureLabel(account.email)}>
        <RichTextInput
          value={draft}
          onChange={setDraft}
          onSubmit={(signature) => save(signature)}
          formats={['bold', 'italic', 'link']}
          minRows={3}
          maxRows={6}
          placeholder={words.signaturePlaceholder}
        />
      </FormField>
    </Dialog>
  )
}

interface ReplyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface ReplyFaults {
  subject?: string
  message?: string
}

/** The out-of-office reply's subject and message. Both are needed, and each says so in its field. */
function ReplyDialog({ open, onOpenChange }: ReplyDialogProps) {
  const { state, dispatch } = useMail()
  const words = SETTINGS.replies
  const away = state.preferences?.outOfOffice
  const [subject, setSubject] = useState(away?.subject ?? '')
  const [message, setMessage] = useState(away?.message ?? '')
  const [faults, setFaults] = useState<ReplyFaults>({})
  const subjectField = useRef<HTMLInputElement>(null)
  const messageField = useRef<HTMLTextAreaElement>(null)

  const save = () => {
    const found: ReplyFaults = {
      subject: subject.trim() === '' ? words.replyErrors.subject : undefined,
      message: message.trim() === '' ? words.replyErrors.message : undefined,
    }
    if (found.subject !== undefined || found.message !== undefined) {
      setFaults(found)
      if (found.subject !== undefined) subjectField.current?.focus()
      else messageField.current?.focus()
      return
    }
    if (away === undefined) return
    dispatch({
      type: 'preferences',
      patch: { outOfOffice: { ...away, subject: subject.trim(), message: message.trim() } },
    })
    toast.success(words.replySaved)
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.replyTitle}
      description={words.replyDescription}
      closeLabel={words.close}
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label={words.cancel}
            onClick={() => onOpenChange(false)}
          />
          <Button icon="confirm" label={words.replySave} onClick={save} />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.subject} error={faults.subject} required>
          <Input
            controlRef={subjectField}
            value={subject}
            maxLength={120}
            placeholder={words.subjectPlaceholder}
            autoComplete="off"
            onChange={(value) => {
              setSubject(value)
              setFaults((held) => ({ ...held, subject: undefined }))
            }}
          />
        </FormField>
        <FormField label={words.message} error={faults.message} required>
          <Textarea
            controlRef={messageField}
            value={message}
            rows={5}
            autosize
            placeholder={words.messagePlaceholder}
            onChange={(value) => {
              setMessage(value)
              setFaults((held) => ({ ...held, message: undefined }))
            }}
          />
        </FormField>
      </Stack>
    </Dialog>
  )
}
