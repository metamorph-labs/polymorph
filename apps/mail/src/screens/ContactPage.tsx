import { useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  CursorPagination,
  DescriptionList,
  DetailPage,
  EmptyState,
  Link,
  List,
  Menu,
  Stack,
  Text,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import type { Contact, Conversation, Message } from '../data/types'
import { fullTime, rowTime } from '../format'
import { latestAt, snippet } from '../logic/mailbox'
import { navigate, paths } from '../router'
import { useCommands } from '../state/commands'
import { useMail } from '../state/store'
import { MAIL } from '../words'
import { CONTACTS } from '../words/contacts'
import { ContactDialog, lastHeardFrom } from './ContactsPage'

/**
 * One contact: who they are, what the person keeps about them, and the mail exchanged with them.
 * From here the person writes to them, marks them a favourite, edits them, or deletes them with
 * an Undo.
 */

/** How many conversations the mail list shows at first, and how many more each press adds. */
const STEP = 10

const firstName = (name: string): string => name.split(' ')[0] ?? name

/** Whether a message is from or to an address, given in lower case. */
function involves(message: Message, email: string): boolean {
  return [message.from, ...message.to, ...message.cc].some(
    (party) => party.email.toLowerCase() === email,
  )
}

/** The conversations outside the trash in which the address wrote or was written to, newest first. */
function sharedWith(conversations: readonly Conversation[], email: string): Conversation[] {
  return conversations
    .filter(
      (conversation) =>
        conversation.place !== 'trash' &&
        conversation.messages.some((message) => involves(message, email)),
    )
    .sort((a, b) => (latestAt(a) < latestAt(b) ? 1 : latestAt(a) > latestAt(b) ? -1 : 0))
}

export interface ContactPageProps {
  contactId: string
}

export function ContactPage({ contactId }: ContactPageProps) {
  const { state, dispatch, now } = useMail()
  const commands = useCommands()
  const words = CONTACTS.contact
  const contact = state.contacts.find((held) => held.id === contactId)
  const [editing, setEditing] = useState({ open: false, session: 0 })
  const [deleting, setDeleting] = useState(false)
  // The count belongs to one contact, so another contact's page starts from the first ten.
  const [more, setMore] = useState({ id: contactId, count: STEP })
  const count = more.id === contactId ? more.count : STEP

  if (contact === undefined) return <MissingContact />

  const email = contact.email.toLowerCase()
  const shared = sharedWith(state.conversations, email)
  const lastHeard = lastHeardFrom(state.conversations).get(email)
  const first = firstName(contact.name)
  const toggleFavourite = () => {
    const favourite = !contact.favourite
    dispatch({ type: 'saveContact', contact: { ...contact, favourite } })
    toast({
      id: 'favourite',
      title: favourite ? words.favourited(contact.name) : words.unfavourited(contact.name),
      durationMs: 3000,
    })
  }
  const remove = () => {
    const name = contact.name
    dispatch({ type: 'deleteContact', id: contact.id })
    toast({
      id: 'contact-deleted',
      title: words.deleted(name),
      action: {
        label: words.undo,
        onClick: () => {
          dispatch({ type: 'undo' })
          toast.success(words.restored(name), { durationMs: 4000 })
        },
      },
      durationMs: 8000,
    })
    navigate(paths.contacts, { replace: true })
  }

  return (
    <DetailPage
      backLabel={words.back}
      onBack={() => navigate(paths.contacts)}
      title={contact.name}
      meta={
        <>
          <Avatar name={contact.name} size="md" />
          {contact.role === '' && contact.company === '' ? null : (
            <span>{words.roleAt(contact.role, contact.company)}</span>
          )}
          <Badge variant="outline">{CONTACTS.kinds[contact.kind]}</Badge>
        </>
      }
      actions={
        <>
          <Button
            variant="outline"
            tone="neutral"
            icon="favorite"
            label={words.favourite}
            pressed={contact.favourite}
            onClick={toggleFavourite}
          />
          <Button
            variant="outline"
            tone="neutral"
            icon="edit"
            label={words.edit}
            onClick={() => setEditing((held) => ({ open: true, session: held.session + 1 }))}
          />
          <Button
            icon="send"
            label={words.write}
            onClick={() => commands.compose([{ name: contact.name, email: contact.email }])}
          />
          <Menu
            align="end"
            trigger={
              <Button
                variant="outline"
                tone="neutral"
                iconOnly
                icon="overflow"
                label={words.actions(contact.name)}
              />
            }
            items={[
              {
                label: words.delete,
                icon: 'delete',
                tone: 'danger',
                onSelect: () => setDeleting(true),
              },
            ]}
          />
        </>
      }
      aside={
        <Card title={words.details}>
          <DescriptionList
            items={[
              { term: words.terms.email, detail: contact.email },
              {
                term: words.terms.phone,
                detail: contact.phone === '' ? words.noPhone : contact.phone,
              },
              {
                term: words.terms.company,
                detail: contact.company === '' ? words.notGiven : contact.company,
              },
              {
                term: words.terms.role,
                detail: contact.role === '' ? words.notGiven : contact.role,
              },
              { term: words.terms.kind, detail: CONTACTS.kinds[contact.kind] },
              {
                term: words.terms.lastHeard,
                detail: lastHeard === undefined ? words.never : fullTime(lastHeard),
              },
            ]}
          />
        </Card>
      }
    >
      <Stack gap={6}>
        <ContactNotes key={contact.id} contact={contact} />
        <Card title={words.mailWith(first)}>
          {shared.length === 0 ? (
            <Text tone="secondary">{words.noMail(first)}</Text>
          ) : (
            <Stack gap={4}>
              <List label={words.mailWith(first)}>
                {shared.slice(0, count).map((conversation) => (
                  <List.Item
                    key={conversation.id}
                    title={conversation.subject === '' ? MAIL.row.noSubject : conversation.subject}
                    description={snippet(conversation)}
                    meta={rowTime(latestAt(conversation), now)}
                    href={paths.thread(conversation.id)}
                  />
                ))}
              </List>
              {shared.length > STEP ? (
                <CursorPagination
                  mode="append"
                  hasPrevious={false}
                  hasNext={count < shared.length}
                  onNext={() => setMore({ id: contactId, count: count + STEP })}
                  position={words.more.position(Math.min(count, shared.length), shared.length)}
                  label={words.more.label(first)}
                  messages={{
                    previous: CONTACTS.pages.previous,
                    next: CONTACTS.pages.next,
                    more: words.more.more,
                    end: words.more.end,
                  }}
                />
              ) : null}
            </Stack>
          )}
        </Card>
      </Stack>
      <ContactDialog
        key={editing.session}
        contact={contact}
        open={editing.open}
        onOpenChange={(open) => setEditing((held) => ({ ...held, open }))}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={words.deleteTitle(contact.name)}
        description={words.deleteBody}
        confirmLabel={words.deleteConfirm}
        cancelLabel={words.deleteCancel}
        closeLabel={CONTACTS.form.close}
        tone="danger"
        onConfirm={remove}
      />
    </DetailPage>
  )
}

interface ContactNotesProps {
  contact: Contact
}

/**
 * The person's notes about a contact. A Textarea rather than an InlineEdit, because InlineEdit
 * edits one line and notes run to several. It saves when focus leaves it, and only a change.
 */
function ContactNotes({ contact }: ContactNotesProps) {
  const { dispatch } = useMail()
  const words = CONTACTS.contact
  const [draft, setDraft] = useState(contact.notes)

  const save = () => {
    if (draft === contact.notes) return
    dispatch({ type: 'saveContact', contact: { ...contact, notes: draft } })
    toast({ id: 'notes', title: words.notesSaved, durationMs: 2500 })
  }

  return (
    <Card title={words.notes}>
      <Stack gap={2}>
        <Textarea
          aria-label={words.notesLabel(contact.name)}
          value={draft}
          onChange={(value) => setDraft(value)}
          onBlur={save}
          placeholder={words.notesPlaceholder}
          rows={3}
          autosize
        />
        <Text size="sm" tone="secondary">
          {words.notesHelp}
        </Text>
      </Stack>
    </Card>
  )
}

/** What an address that names no contact shows: what happened, and the way to the others. */
function MissingContact() {
  const words = CONTACTS.contact
  return (
    <DetailPage
      backLabel={words.back}
      onBack={() => navigate(paths.contacts)}
      title={words.missing.title}
    >
      <Card>
        <EmptyState
          icon="user"
          title={words.missing.heading}
          description={words.missing.body}
          action={
            <Link href={paths.contacts} variant="button" buttonVariant="soft">
              {words.missing.action}
            </Link>
          }
        />
      </Card>
    </DetailPage>
  )
}
