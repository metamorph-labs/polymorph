import { useState } from 'react'

import {
  Button,
  Card,
  Code,
  ConfirmDialog,
  DescriptionList,
  FormField,
  Inline,
  ModeSwitch,
  SegmentedControl,
  Select,
  SettingsPage as SettingsLayout,
  SettingsRow,
  Stack,
  Switch,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import type { Density, Length, Preferences, Tone } from '../data/types'
import { navigate, paths } from '../router'
import { personOf, preferencesOf, STORED, useApp } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { CHAT, SETTINGS } from '../words'

const DENSITIES: readonly Density[] = ['system', 'compact', 'standard', 'comfortable']
const TONES: readonly Tone[] = ['plain', 'warm', 'formal']
const LENGTHS: readonly Length[] = ['brief', 'standard', 'thorough']

/**
 * Settings: how Understory looks, how Fern replies, and what this browser keeps. Each change
 * applies as it is made, except the instructions, which are saved with their button.
 */
export function SettingsPage() {
  const { state, dispatch, reset } = useApp()
  const words = SETTINGS
  const [theme, setTheme] = useState(currentTheme)
  const [resetting, setResetting] = useState(false)
  const preferences = preferencesOf(state)
  const [draft, setDraft] = useState<string | null>(null)
  const instructions = draft ?? preferences.instructions
  const change = (patch: Partial<Preferences>) => dispatch({ type: 'preferences', patch })
  const me = personOf(state, state.me)

  return (
    <SettingsLayout title={words.title} description={words.description}>
      <SettingsRow.Group title={words.appearance.title}>
        <SettingsRow
          label={words.appearance.theme}
          description={words.appearance.themeHelp}
          control={
            <Select
              size="sm"
              options={[...THEMES]}
              value={theme}
              onChange={(next) => {
                if (next === null) return
                setTheme(next)
                void chooseTheme(next)
              }}
            />
          }
        />
        <SettingsRow
          label={words.appearance.mode}
          control={
            <ModeSwitch
              size="sm"
              label={words.appearance.modes.label}
              messages={words.appearance.modes}
              order={['system', 'light', 'dark']}
            />
          }
        />
        <SettingsRow
          label={words.appearance.density}
          description={words.appearance.densityHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.appearance.density}
              value={preferences.density}
              onChange={(next) => change({ density: next as Density })}
              options={DENSITIES.map((value) => ({
                value,
                label: words.appearance.densities[value],
              }))}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.fern.title}>
        <SettingsRow
          label={words.fern.tone}
          description={words.fern.toneHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.fern.tone}
              value={preferences.tone}
              onChange={(next) => change({ tone: next as Tone })}
              options={TONES.map((value) => ({ value, label: CHAT.tones[value] }))}
            />
          }
        />
        <SettingsRow
          label={words.fern.length}
          description={words.fern.lengthHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.fern.length}
              value={preferences.length}
              onChange={(next) => change({ length: next as Length })}
              options={LENGTHS.map((value) => ({ value, label: CHAT.lengths[value] }))}
            />
          }
        />
        <SettingsRow
          label={words.fern.reasoning}
          description={words.fern.reasoningHelp}
          control={
            <Switch
              checked={preferences.showReasoning}
              onCheckedChange={(showReasoning) => change({ showReasoning })}
            />
          }
        />
      </SettingsRow.Group>
      <Card title={words.fern.instructions}>
        <Stack gap={3}>
          <FormField label={words.fern.instructionsLabel} description={words.fern.instructionsHelp}>
            <Textarea value={instructions} onChange={setDraft} rows={4} maxLength={400} />
          </FormField>
          <Inline gap={2} justify="end">
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={words.fern.discard}
              disabled={draft === null || draft === preferences.instructions}
              onClick={() => setDraft(null)}
            />
            <Button
              size="sm"
              label={words.fern.save}
              disabled={draft === null || draft.trim() === preferences.instructions}
              onClick={() => {
                change({ instructions: instructions.trim() })
                setDraft(null)
                toast.success(words.fern.saved, { durationMs: 3000 })
              }}
            />
          </Inline>
        </Stack>
      </Card>
      <Card title={words.data.kept}>
        <DescriptionList
          orientation="horizontal"
          items={[
            { term: words.data.facts.where, detail: <Code>{STORED}</Code> },
            { term: words.data.facts.projects, detail: String(state.projects.length) },
            { term: words.data.facts.sources, detail: String(state.sources.length) },
            { term: words.data.facts.conversations, detail: String(state.conversations.length) },
            { term: words.data.facts.artifacts, detail: String(state.artifacts.length) },
            {
              term: words.data.facts.versions,
              detail: String(
                state.artifacts.reduce((sum, artifact) => sum + artifact.versions.length, 0),
              ),
            },
          ]}
        />
      </Card>
      <SettingsRow.Group title={words.demo.title}>
        <SettingsRow
          label={words.demo.loading}
          description={words.demo.loadingHelp}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.demo.loadingButton}
              onClick={() => {
                dispatch({ type: 'reload', fail: false })
                navigate(paths.projects)
              }}
            />
          }
        />
        <SettingsRow
          label={words.demo.failing}
          description={words.demo.failingHelp}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.demo.failingButton}
              onClick={() => {
                dispatch({ type: 'reload', fail: true })
                navigate(paths.projects)
              }}
            />
          }
        />
        <SettingsRow
          label={words.demo.reset}
          description={words.demo.resetHelp}
          control={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              icon="refresh"
              label={words.demo.resetButton}
              onClick={() => setResetting(true)}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.account.title}>
        <SettingsRow
          label={words.account.signOut}
          description={words.account.signOutHelp(me.name)}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="signout"
              label={words.account.signOutButton}
              onClick={() => {
                dispatch({ type: 'signOut' })
                navigate(paths.signIn, { replace: true })
                toast({ title: words.account.signedOut, durationMs: 3000 })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        tone="danger"
        title={words.demo.resetConfirm.title}
        description={words.demo.resetConfirm.body}
        confirmLabel={words.demo.resetConfirm.confirm}
        cancelLabel={words.demo.resetConfirm.cancel}
        onConfirm={() => {
          reset()
          setResetting(false)
          toast.success(words.demo.resetDone, { durationMs: 4000 })
        }}
      />
    </SettingsLayout>
  )
}
