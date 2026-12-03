import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Combobox,
  ConfirmDialog,
  DatePicker,
  ErrorSummary,
  FormField,
  FormPage,
  Grid,
  Input,
  NumberInput,
  RichTextInput,
  Select,
  Stack,
  TagInput,
  toast,
  TreeSelect,
} from '@polymorph/react-ui'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import { PRIORITIES, STATUSES, type Priority, type Status } from '../data/types'
import { fromDay, toDay } from '../format'
import { phaseOf } from '../logic/cycles'
import { cleanLabel } from '../logic/issues'
import { draftErrors, draftFor } from '../logic/templates'
import { navigate, paths } from '../router'
import { componentTree } from '../shell/parts'
import { EMPTY_DOC, useEntitySources } from '../shell/rich'
import type { IssueDraft } from '../state/reduce'
import { useApp } from '../state/store'
import { WORDS } from '../words'

const FIELD_ID = { title: 'new-issue-title', project: 'new-issue-project', due: 'new-issue-due' }

/**
 * The whole new-issue form. What is written is kept in the app's state as it is typed, so leaving
 * the page, or reloading it, does not lose the draft.
 */
export function NewIssuePage() {
  const app = useApp()
  const { data, state, dispatch, project } = app
  const words = WORDS.create
  const sources = useEntitySources()
  const [restored] = useState(() => state.issueDraft !== null && state.issueDraft.title !== '')
  const [tried, setTried] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const draft = state.issueDraft ?? draftFor('blank', state.filters.projectId)
  const set = (patch: Partial<IssueDraft>) =>
    dispatch({ type: 'issueDraft', draft: { ...draft, ...patch } })

  const errors = tried ? draftErrors(draft, data.today) : []
  const errorOf = (field: keyof typeof FIELD_ID) =>
    errors.find((error) => error.field === field)?.message
  const home = project(draft.projectId)
  const siblings = state.issues.filter((issue) => issue.projectId === draft.projectId)

  const leave = () => {
    dispatch({ type: 'issueDraft', draft: null })
    navigate(paths.issues)
  }

  const submit = () => {
    if (draftErrors(draft, data.today).length > 0) {
      setTried(true)
      return
    }
    const id = app.create(draft)
    dispatch({ type: 'issueDraft', draft: null })
    toast.success(WORDS.said.created(id))
    navigate(paths.issue(id))
  }

  return (
    <FormPage
      title={words.title}
      description={words.pageDescription}
      backLabel={words.back}
      onBack={() => navigate(paths.issues)}
      onSubmit={submit}
      leadingAction={
        <Button
          variant="ghost"
          tone="danger"
          label={words.discard}
          onClick={() => (state.issueDraft === null ? leave() : setDiscarding(true))}
        />
      }
      actions={<Button type="submit" icon="confirm" label={words.submit} />}
    >
      {restored ? <Alert tone="info">{words.restored}</Alert> : null}
      <ErrorSummary
        title={words.errors.summary}
        errors={errors.map((error) => ({ label: error.message, fieldId: FIELD_ID[error.field] }))}
      />
      <Card>
        <Stack gap={5}>
          <FormField
            id={FIELD_ID.title}
            label={words.fields.title}
            required
            error={errorOf('title')}
          >
            <Input
              placeholder={words.fields.titlePlaceholder}
              value={draft.title}
              onChange={(title) => set({ title })}
              autoFocus
            />
          </FormField>
          <FormField label={words.fields.description}>
            <RichTextInput
              placeholder={words.fields.descriptionPlaceholder}
              entities={sources}
              minRows={6}
              value={draft.description ?? EMPTY_DOC}
              onChange={(description) => set({ description })}
            />
          </FormField>
        </Stack>
      </Card>
      <Card>
        <Stack gap={5}>
          <Grid columns={2} gap={5}>
            <FormField
              id={FIELD_ID.project}
              label={words.fields.project}
              required
              error={errorOf('project')}
            >
              <Select
                placeholder={words.fields.projectPlaceholder}
                options={data.projects.map((entry) => ({ value: entry.id, label: entry.name }))}
                value={draft.projectId}
                onChange={(projectId) => set({ projectId, componentId: null, parentId: null })}
              />
            </FormField>
            <FormField label={words.fields.component}>
              <TreeSelect
                label={words.fields.componentTree}
                emptyOption={words.fields.noComponent}
                items={componentTree(home?.components ?? [])}
                value={draft.componentId}
                onChange={(componentId) => set({ componentId })}
              />
            </FormField>
          </Grid>
          <Grid columns={2} gap={5}>
            <FormField label={words.fields.status}>
              <Select
                options={STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] }))}
                value={draft.status}
                onChange={(status) =>
                  status === null ? undefined : set({ status: status as Status })
                }
              />
            </FormField>
            <FormField label={words.fields.priority}>
              <Select
                options={PRIORITIES.map((priority) => ({
                  value: priority,
                  label: PRIORITY_LABEL[priority],
                }))}
                value={draft.priority}
                onChange={(priority) =>
                  priority === null ? undefined : set({ priority: priority as Priority })
                }
              />
            </FormField>
          </Grid>
          <Grid columns={2} gap={5}>
            <FormField label={words.fields.assignee}>
              <Combobox
                clearable
                placeholder={words.fields.assigneePlaceholder}
                emptyMessage={words.fields.noPeople}
                options={state.people.map((person) => ({
                  value: person.id,
                  label: person.name,
                  description: person.role,
                }))}
                value={draft.assigneeId}
                onChange={(assigneeId) => set({ assigneeId })}
              />
            </FormField>
            <FormField label={words.fields.cycle}>
              <Select
                emptyOption={words.fields.noCycle}
                options={data.cycles
                  .filter((cycle) => phaseOf(cycle, data.today) !== 'past')
                  .map((cycle) => ({
                    value: cycle.id,
                    label: cycle.name,
                    description: WORDS.cycles.phase[phaseOf(cycle, data.today)],
                  }))}
                value={draft.cycleId}
                onChange={(cycleId) => set({ cycleId })}
              />
            </FormField>
          </Grid>
          <Grid columns={2} gap={5}>
            <FormField label={words.fields.estimate}>
              <NumberInput
                min={0}
                max={40}
                suffix={words.fields.estimateSuffix}
                value={draft.estimate}
                onChange={(estimate) => set({ estimate })}
              />
            </FormField>
            <FormField id={FIELD_ID.due} label={words.fields.due} error={errorOf('due')}>
              <DatePicker
                clearable
                value={toDay(draft.due)}
                onChange={(day) => set({ due: fromDay(day) })}
              />
            </FormField>
          </Grid>
          <FormField label={words.fields.labels} description={words.fields.labelsHint}>
            <TagInput
              value={draft.labels}
              validate={(raw) => {
                const label = cleanLabel(raw)
                return label === '' ? null : label
              }}
              onChange={(labels) => set({ labels })}
            />
          </FormField>
          <FormField label={words.fields.parent}>
            <Combobox
              clearable
              placeholder={words.fields.parentPlaceholder}
              emptyMessage={words.fields.noIssues}
              options={siblings.map((issue) => ({
                value: issue.id,
                label: `${issue.id} ${issue.title}`,
              }))}
              value={draft.parentId}
              onChange={(parentId) => set({ parentId })}
            />
          </FormField>
        </Stack>
      </Card>
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={words.discardTitle}
        description={words.discardBody}
        confirmLabel={words.discardConfirm}
        cancelLabel={words.discardCancel}
        tone="danger"
        onConfirm={leave}
      />
    </FormPage>
  )
}
