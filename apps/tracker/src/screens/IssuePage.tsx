import { useMemo, useState } from 'react'

import {
  richTextEntities,
  richTextPlainText,
  type RichTextDocument,
} from '@polymorph/engine/rich-text'
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Combobox,
  CommentThread,
  ConfirmDialog,
  DatePicker,
  DescriptionList,
  DetailPage,
  EmptyState,
  FormField,
  Heading,
  Inline,
  InlineEdit,
  Input,
  Link,
  Menu,
  NumberInput,
  Progress,
  RelativeTime,
  RichTextInput,
  Select,
  Skeleton,
  Stack,
  Tabs,
  TagInput,
  Text,
  Timeline,
  toast,
  TreeSelect,
  type MenuEntry,
  type TimelineEvent,
} from '@polymorph/react-ui'

import { FIELD_LABEL, PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import {
  PRIORITIES,
  STATUSES,
  type Activity,
  type Comment,
  type Issue,
  type Priority,
  type Reply,
  type Status,
} from '../data/types'
import { fromDay, longDay, momentText, toDay } from '../format'
import { phaseOf } from '../logic/cycles'
import {
  cleanLabel,
  filterIssues,
  neighbours,
  sortIssues,
  subIssuesOf,
  subProgress,
} from '../logic/issues'
import { navigate, paths } from '../router'
import {
  componentTree,
  DueBadge,
  copyIssueLink,
  IssueKeyLink,
  PersonLink,
  PriorityBadge,
  StatusBadge,
} from '../shell/parts'
import { EMPTY_DOC, mentionedIn, Rich, useEntitySources } from '../shell/rich'
import { useUi } from '../shell/ui'
import { emptyDraft, type IssuePatch } from '../state/reduce'
import { useApp, useIssueLoad } from '../state/store'
import { WORDS } from '../words'
import { NotFound } from './NotFound'

const isBlank = (value: RichTextDocument): boolean =>
  richTextPlainText(value).trim() === '' && richTextEntities(value).length === 0

export interface IssuePageProps {
  issueId: string
}

/** One issue in full. Every field is edited where it is read, and each change can be undone. */
export function IssuePage({ issueId }: IssuePageProps) {
  const app = useApp()
  const found = app.issue(issueId)
  const { load, retry } = useIssueLoad(found)
  const words = WORDS.issue

  if (found === undefined) {
    return (
      <NotFound
        title={words.notFoundTitle}
        body={words.notFoundBody}
        action={{ href: paths.issues, label: words.notFoundAction }}
      />
    )
  }
  if (load === 'loading') {
    return (
      <Stack p={6} gap={5}>
        <Skeleton shape="text" textStep="sm" width="quarter" label={words.loading(issueId)} />
        <Skeleton shape="text" textStep="2xl" width="twoThirds" />
        <Skeleton shape="text" width="half" />
        <Skeleton shape="rect" aspectRatio={4} />
        <Skeleton shape="text" width="threeQuarters" />
        <Skeleton shape="text" width="half" />
      </Stack>
    )
  }
  if (load === 'failed') {
    return (
      <Stack p={6}>
        <EmptyState
          icon="error"
          title={words.failedTitle(issueId)}
          description={words.failedBody}
          action={<Button variant="soft" icon="refresh" label={words.retry} onClick={retry} />}
          secondaryAction={
            <Link href={paths.issues} variant="button" buttonVariant="ghost">
              {words.notFoundAction}
            </Link>
          }
        />
      </Stack>
    )
  }
  return <Loaded key={found.id} issue={found} />
}

function Loaded({ issue }: { issue: Issue }) {
  const app = useApp()
  const ui = useUi()
  const { data, state, me, project, person } = app
  const words = WORDS.issue
  const home = project(issue.projectId)
  const parent = app.issue(issue.parentId)
  const [editingDescription, setEditingDescription] = useState(false)
  const [estimate, setEstimate] = useState<number | null>(issue.estimate)
  const [heldEstimate, setHeldEstimate] = useState(issue.estimate)
  if (heldEstimate !== issue.estimate) {
    setHeldEstimate(issue.estimate)
    setEstimate(issue.estimate)
  }
  const sources = useEntitySources()

  const change = (patch: IssuePatch, field: keyof typeof FIELD_LABEL) =>
    app.edit([issue.id], patch, WORDS.said.field(issue.id, FIELD_LABEL[field]))

  const around = useMemo(() => {
    const listed = sortIssues(
      filterIssues(state.issues, state.filters, { meId: me.id, today: data.today }),
      state.sort,
      state.people,
    )
    return neighbours(state.issues, listed, issue.id)
  }, [state.issues, state.filters, state.sort, state.people, me.id, data.today, issue.id])

  const duplicate = () => {
    const id = app.create({
      projectId: issue.projectId,
      title: words.copyOf(issue.title),
      description: issue.description,
      status: 'backlog',
      priority: issue.priority,
      assigneeId: issue.assigneeId,
      labels: issue.labels,
      estimate: issue.estimate,
      due: issue.due,
      parentId: issue.parentId,
      cycleId: issue.cycleId,
      componentId: issue.componentId,
    })
    toast({
      title: words.duplicated(id),
      tone: 'success',
      action: { label: WORDS.said.openCreated, onClick: () => navigate(paths.issue(id)) },
    })
  }

  // The page's fields set the status, priority, assignee, labels and cycle, so its menu lists
  // only the commands that have no field. A list's row menu has no fields beside it and lists
  // them all (`issueEntries`).
  const more: MenuEntry[] = [
    { label: WORDS.issueMenu.copyLink, icon: 'link', onSelect: () => copyIssueLink(issue.id) },
    { label: WORDS.issueMenu.duplicate, icon: 'duplicate', onSelect: duplicate },
    { kind: 'separator' },
    {
      label: WORDS.issueMenu.delete,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => ui.confirmDelete([issue.id]),
    },
  ]

  const candidates = state.issues.filter(
    (other) =>
      other.projectId === issue.projectId && other.id !== issue.id && other.parentId !== issue.id,
  )

  return (
    <DetailPage
      title={issue.title}
      titleEdit={
        <InlineEdit
          label={words.titleLabel}
          value={issue.title}
          required
          maxLength={140}
          onCommit={(title) => change({ title }, 'title')}
        />
      }
      meta={
        <Inline gap={3} align="center" wrap>
          <Text size="sm" tone="secondary">
            {issue.id}
          </Text>
          <StatusBadge status={issue.status} />
          <PriorityBadge priority={issue.priority} />
          <DueBadge issue={issue} />
          {parent === undefined ? null : (
            <Inline gap={2} align="center">
              <Text size="sm" tone="secondary">
                {words.subOf}
              </Text>
              <IssueKeyLink issue={parent} />
            </Inline>
          )}
        </Inline>
      }
      actions={
        <>
          <Text size="sm" tone="secondary">
            {words.position(around.at, around.total)}
          </Text>
          <Button
            variant="outline"
            tone="neutral"
            iconOnly
            icon="up"
            label={words.previous}
            disabled={around.previous === null}
            onClick={() =>
              around.previous === null ? undefined : navigate(paths.issue(around.previous.id))
            }
          />
          <Button
            variant="outline"
            tone="neutral"
            iconOnly
            icon="down"
            label={words.next}
            disabled={around.next === null}
            onClick={() =>
              around.next === null ? undefined : navigate(paths.issue(around.next.id))
            }
          />
          <Menu
            align="end"
            trigger={
              <Button
                variant="outline"
                tone="neutral"
                iconOnly
                icon="overflow"
                label={words.more}
              />
            }
            items={more}
          />
        </>
      }
      aside={
        <>
          <Card title={words.details}>
            <Stack gap={4}>
              <FormField label={words.fields.status}>
                <Select
                  options={STATUSES.map((status) => ({
                    value: status,
                    label: STATUS_LABEL[status],
                  }))}
                  value={issue.status}
                  onChange={(status) =>
                    status === null ? undefined : change({ status: status as Status }, 'status')
                  }
                />
              </FormField>
              <FormField label={words.fields.priority}>
                <Select
                  options={PRIORITIES.map((priority) => ({
                    value: priority,
                    label: PRIORITY_LABEL[priority],
                  }))}
                  value={issue.priority}
                  onChange={(priority) =>
                    priority === null
                      ? undefined
                      : change({ priority: priority as Priority }, 'priority')
                  }
                />
              </FormField>
              <FormField label={words.fields.assignee}>
                <Combobox
                  clearable
                  placeholder={words.fields.assigneePlaceholder}
                  emptyMessage={WORDS.create.fields.noPeople}
                  options={state.people.map((entry) => ({
                    value: entry.id,
                    label: entry.name,
                    description: entry.role,
                  }))}
                  value={issue.assigneeId}
                  onChange={(assigneeId) => change({ assigneeId }, 'assignee')}
                />
              </FormField>
              <FormField label={words.fields.labels}>
                <TagInput
                  placeholder={words.fields.labelsPlaceholder}
                  value={issue.labels}
                  validate={(raw) => {
                    const label = cleanLabel(raw)
                    return label === '' ? null : label
                  }}
                  onChange={(labels) => change({ labels }, 'labels')}
                />
              </FormField>
              <FormField label={words.fields.estimate}>
                <NumberInput
                  min={0}
                  max={40}
                  suffix={WORDS.create.fields.estimateSuffix}
                  value={estimate}
                  onChange={setEstimate}
                  onBlur={() => {
                    if (estimate !== issue.estimate) change({ estimate }, 'estimate')
                  }}
                />
              </FormField>
              <FormField label={words.fields.due}>
                <DatePicker
                  clearable
                  value={toDay(issue.due)}
                  onChange={(day) => change({ due: fromDay(day) }, 'due')}
                />
              </FormField>
              <FormField label={words.fields.cycle}>
                <Select
                  emptyOption={WORDS.create.fields.noCycle}
                  options={data.cycles
                    .filter(
                      (cycle) =>
                        phaseOf(cycle, data.today) !== 'past' || cycle.id === issue.cycleId,
                    )
                    .map((cycle) => ({
                      value: cycle.id,
                      label: cycle.name,
                      description: WORDS.cycles.phase[phaseOf(cycle, data.today)],
                    }))}
                  value={issue.cycleId}
                  onChange={(cycleId) => change({ cycleId }, 'cycle')}
                />
              </FormField>
              <FormField label={words.fields.component}>
                <TreeSelect
                  label={WORDS.create.fields.componentTree}
                  emptyOption={WORDS.create.fields.noComponent}
                  items={componentTree(home?.components ?? [])}
                  value={issue.componentId}
                  onChange={(componentId) => change({ componentId }, 'component')}
                />
              </FormField>
              <FormField label={words.fields.parent}>
                <Combobox
                  clearable
                  placeholder={words.fields.parentPlaceholder}
                  emptyMessage={WORDS.create.fields.noIssues}
                  options={candidates.map((other) => ({
                    value: other.id,
                    label: `${other.id} ${other.title}`,
                  }))}
                  value={issue.parentId}
                  onChange={(parentId) => change({ parentId }, 'parent')}
                />
              </FormField>
              <Text size="sm" tone="secondary">
                {words.fieldsNote}
              </Text>
            </Stack>
          </Card>
          <Card>
            <DescriptionList
              items={[
                {
                  term: words.fields.project,
                  detail:
                    home === undefined ? (
                      ''
                    ) : (
                      <Link href={paths.project(home.id)} variant="standalone">
                        {home.name}
                      </Link>
                    ),
                },
                { term: words.fields.reporter, detail: <PersonLink personId={issue.reporterId} /> },
                { term: words.fields.created, detail: <RelativeTime value={issue.createdAt} /> },
                { term: words.fields.updated, detail: <RelativeTime value={issue.updatedAt} /> },
                ...(issue.completedAt === null
                  ? []
                  : [
                      {
                        term: words.fields.completed,
                        detail: longDay(issue.completedAt.slice(0, 10)),
                      },
                    ]),
              ]}
            />
          </Card>
        </>
      }
    >
      <Stack gap={7}>
        <Stack gap={3} as="section">
          <Inline gap={3} align="center" justify="between">
            <Heading level={2} size="md">
              {words.description}
            </Heading>
            {editingDescription ? null : (
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                icon="edit"
                label={isBlank(issue.description) ? words.addDescription : words.editDescription}
                onClick={() => setEditingDescription(true)}
              />
            )}
          </Inline>
          {editingDescription ? (
            <RichTextInput
              aria-label={words.description}
              defaultValue={issue.description}
              placeholder={words.descriptionPlaceholder}
              entities={sources}
              minRows={6}
              autoFocus
              submitLabel={words.save}
              cancelLabel={words.cancel}
              onCancel={() => setEditingDescription(false)}
              onSubmit={(description) => {
                change({ description }, 'description')
                setEditingDescription(false)
              }}
            />
          ) : isBlank(issue.description) ? (
            <Text tone="secondary">{words.noDescription}</Text>
          ) : (
            <Rich value={issue.description} />
          )}
        </Stack>
        <SubIssues issue={issue} />
        <Tabs
          tabs={[
            {
              value: 'comments',
              label: words.tabs.comments,
              count: issue.comments.reduce((total, entry) => total + 1 + entry.replies.length, 0),
            },
            { value: 'activity', label: words.tabs.activity, count: issue.activity.length },
          ]}
          defaultValue="comments"
        >
          <Tabs.Content value="comments">
            <Comments issue={issue} />
          </Tabs.Content>
          <Tabs.Content value="activity">
            <Timeline
              label={words.activity.label(issue.id)}
              events={issue.activity
                .toReversed()
                .map((entry) => eventOf(entry, person(entry.actorId)?.name, data.today))}
            />
          </Tabs.Content>
        </Tabs>
      </Stack>
    </DetailPage>
  )
}

/** One line of an issue's history, in words. */
function eventOf(entry: Activity, actor: string | undefined, today: string): TimelineEvent {
  const words = WORDS.issue.activity
  const name = actor ?? words.someone
  const time = momentText(entry.at, today)
  if (entry.kind === 'created') return { title: words.created(name), time, icon: 'add' }
  if (entry.kind === 'commented') return { title: words.commented(name), time, icon: 'comment' }
  const field = FIELD_LABEL[entry.field].toLowerCase()
  if (entry.field === 'title' || entry.field === 'description') {
    return { title: words.edited(name, field), time, icon: 'edit' }
  }
  if (entry.from === '') return { title: words.set(name, field), time, detail: entry.to }
  if (entry.to === '') return { title: words.cleared(name, field), time, detail: entry.from }
  return {
    title: words.changed(name, field),
    time,
    detail: words.fromTo(entry.from, entry.to),
    ...(entry.field === 'status' && entry.to === STATUS_LABEL.done
      ? { tone: 'success' as const, icon: 'confirm' as const }
      : {}),
  }
}

/** An issue's sub-issues: how far along they are, each one ticked done in place, and one more added. */
function SubIssues({ issue }: { issue: Issue }) {
  const app = useApp()
  const { state } = app
  const words = WORDS.issue
  const [title, setTitle] = useState('')
  const children = subIssuesOf(state.issues, issue.id)
  const counted = children.filter((child) => child.status !== 'cancelled')
  const done = counted.filter((child) => child.status === 'done').length

  const add = () => {
    const trimmed = title.trim()
    if (trimmed === '') return
    const id = app.create({
      ...emptyDraft(issue.projectId),
      title: trimmed,
      parentId: issue.id,
      cycleId: issue.cycleId,
    })
    setTitle('')
    toast.success(words.subAdded(id))
  }

  return (
    <Stack gap={3} as="section">
      <Inline gap={3} align="center" justify="between" wrap>
        <Heading level={2} size="md">
          {words.subIssues}
        </Heading>
        {children.length === 0 ? null : (
          <Text size="sm" tone="secondary">
            {words.subProgress(done, counted.length)}
          </Text>
        )}
      </Inline>
      {children.length === 0 ? null : (
        <>
          <Progress label={words.subIssues} value={subProgress(children)} size="sm" />
          <Stack gap={2}>
            {children.map((child) => (
              <Inline key={child.id} gap={3} align="center" wrap>
                <Checkbox
                  aria-label={words.subDone(child.id)}
                  checked={child.status === 'done'}
                  onCheckedChange={(checked) =>
                    app.edit(
                      [child.id],
                      { status: checked === true ? 'done' : 'todo' },
                      WORDS.said.status(
                        [child.id],
                        STATUS_LABEL[checked === true ? 'done' : 'todo'],
                      ),
                    )
                  }
                />
                <IssueKeyLink issue={child} withTitle />
                <StatusBadge status={child.status} />
              </Inline>
            ))}
          </Stack>
        </>
      )}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          add()
        }}
      >
        <Stack>
          <Input
            aria-label={words.addSub}
            placeholder={words.addSubPlaceholder}
            maxLength={140}
            value={title}
            onChange={setTitle}
            trailing={
              <Button
                type="submit"
                variant="ghost"
                tone="neutral"
                size="sm"
                icon="add"
                label={words.addSubAction}
                disabled={title.trim() === ''}
              />
            }
          />
        </Stack>
      </form>
    </Stack>
  )
}

/** The thread under an issue: read, replied to, and a person's own comments edited or deleted. */
function Comments({ issue }: { issue: Issue }) {
  const app = useApp()
  const { state, dispatch, me, person } = app
  const words = WORDS.issue.comments
  const sources = useEntitySources()
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const draft = state.commentDrafts[issue.id] ?? EMPTY_DOC

  const said = (body: RichTextDocument) => {
    const names = mentionedIn(body)
      .filter((id) => id !== me.id)
      .map((id) => person(id)?.name)
      .filter((name): name is string => name !== undefined)
    toast.success(
      names.length === 0
        ? WORDS.said.commentPosted
        : WORDS.said.mentioned(new Intl.ListFormat('en-GB').format(names)),
    )
  }

  const body = (entry: Reply) =>
    editing === entry.id ? (
      <RichTextInput
        aria-label={words.editField}
        defaultValue={entry.body}
        entities={sources}
        minRows={3}
        autoFocus
        submitLabel={words.saveEdit}
        cancelLabel={words.cancel}
        onCancel={() => setEditing(null)}
        onSubmit={(value) => {
          if (isBlank(value)) return
          dispatch({ type: 'editComment', issueId: issue.id, commentId: entry.id, body: value })
          setEditing(null)
        }}
      />
    ) : (
      <Rich value={entry.body} />
    )

  const own = (entry: Reply, name: string) =>
    entry.authorId !== me.id ? null : (
      <Menu
        align="end"
        trigger={
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon="overflow"
            label={words.actions(name)}
          />
        }
        items={[
          { label: words.edit, icon: 'edit', onSelect: () => setEditing(entry.id) },
          {
            label: words.delete,
            icon: 'delete',
            tone: 'danger',
            onSelect: () => setDeleting(entry.id),
          },
        ]}
      />
    )

  const comment = (entry: Comment) => {
    const name = person(entry.authorId)?.name ?? WORDS.issue.activity.someone
    return (
      <CommentThread.Comment
        key={entry.id}
        author={name}
        avatar={<Avatar name={name} />}
        time={<RelativeTime value={entry.at} />}
        edited={entry.edited}
        actions={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={words.reply}
              onClick={() => setReplyingTo(entry.id)}
            />
            {own(entry, name)}
          </>
        }
        replies={
          entry.replies.length === 0 && replyingTo !== entry.id ? undefined : (
            <>
              {entry.replies.map((reply) => {
                const replier = person(reply.authorId)?.name ?? WORDS.issue.activity.someone
                return (
                  <CommentThread.Comment
                    key={reply.id}
                    author={replier}
                    avatar={<Avatar name={replier} />}
                    time={<RelativeTime value={reply.at} />}
                    edited={reply.edited}
                    actions={own(reply, replier)}
                  >
                    {body(reply)}
                  </CommentThread.Comment>
                )
              })}
              {replyingTo === entry.id ? (
                <CommentThread.Comment author={me.name} avatar={<Avatar name={me.name} />}>
                  <RichTextInput
                    aria-label={words.replyTo(name)}
                    placeholder={words.replyPlaceholder}
                    entities={sources}
                    minRows={1}
                    autoFocus
                    submitLabel={words.replySubmit}
                    cancelLabel={words.cancel}
                    onCancel={() => setReplyingTo(null)}
                    onSubmit={(value) => {
                      if (isBlank(value)) return
                      app.addComment(issue.id, value, entry.id)
                      setReplyingTo(null)
                      said(value)
                    }}
                  />
                </CommentThread.Comment>
              ) : null}
            </>
          )
        }
      >
        {body(entry)}
      </CommentThread.Comment>
    )
  }

  return (
    <Stack gap={5}>
      {issue.comments.length === 0 ? (
        <Text tone="secondary">{words.none}</Text>
      ) : (
        <CommentThread
          label={words.label(issue.id)}
          messages={{ edited: words.edited, replies: words.replies }}
        >
          {issue.comments.map(comment)}
        </CommentThread>
      )}
      <RichTextInput
        aria-label={words.field}
        placeholder={words.placeholder}
        entities={sources}
        minRows={3}
        value={draft}
        onChange={(value) =>
          dispatch({
            type: 'commentDraft',
            issueId: issue.id,
            body: isBlank(value) ? null : value,
          })
        }
        submitLabel={words.submit}
        onSubmit={(value, editor) => {
          if (isBlank(value)) return
          app.addComment(issue.id, value, null)
          editor.clear()
          said(value)
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title={words.deleteTitle}
        description={words.deleteBody}
        confirmLabel={words.deleteConfirm}
        cancelLabel={words.deleteCancel}
        tone="danger"
        onConfirm={() => {
          if (deleting === null) return
          app.undoable(
            {
              type: 'deleteComment',
              issueId: issue.id,
              commentId: deleting,
              label: WORDS.said.commentDeleted,
            },
            WORDS.said.commentDeleted,
          )
        }}
      />
    </Stack>
  )
}
