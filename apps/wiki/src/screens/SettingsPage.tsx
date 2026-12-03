import { useState } from 'react'

import {
  Button,
  Card,
  ConfirmDialog,
  DescriptionList,
  ModeSwitch,
  SectionNav,
  SegmentedControl,
  Select,
  SettingsPage as SettingsLayout,
  SettingsRow,
  Switch,
  toast,
} from '@polymorph/react-ui'

import type { Density, Preferences, StartPage, TextSize, Toolbar } from '../data/types'
import { isLive } from '../logic/tree'
import { navigate, paths, SETTINGS_SECTIONS, type SettingsSection } from '../router'
import { accountOf, personOf, useWiki } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { SETTINGS } from '../words'

const DENSITIES: readonly Density[] = ['system', 'compact', 'standard', 'comfortable']
const STARTS: readonly StartPage[] = ['home', 'activity', 'space']
const REVIEW_MONTHS = [6, 12, 24] as const

function General() {
  const { state, dispatch } = useWiki()
  const words = SETTINGS.general
  const [theme, setTheme] = useState(currentTheme)
  const preferences = accountOf(state).preferences
  const change = (patch: Partial<Preferences>) => dispatch({ type: 'preferences', patch })

  return (
    <>
      <SettingsRow.Group title={words.appearance}>
        <SettingsRow
          label={words.theme}
          description={words.themeHelp}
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
          label={words.mode}
          control={
            <ModeSwitch
              size="sm"
              label={words.modes.label}
              messages={words.modes}
              order={['system', 'light', 'dark']}
            />
          }
        />
        <SettingsRow
          label={words.density}
          description={words.densityHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.density}
              value={preferences.density}
              onChange={(next) => change({ density: next as Density })}
              options={DENSITIES.map((value) => ({ value, label: words.densities[value] }))}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.start}>
        <SettingsRow
          label={words.startPage}
          description={words.startHelp}
          control={
            <Select
              size="sm"
              value={preferences.startPage}
              options={STARTS.map((value) => ({ value, label: words.starts[value] }))}
              onChange={(next) => {
                if (next !== null) change({ startPage: next as StartPage })
              }}
            />
          }
        />
        <SettingsRow
          label={words.homeSpace}
          description={words.homeSpaceHelp}
          control={
            <Select
              size="sm"
              value={preferences.homeSpace}
              options={state.spaces.map((space) => ({ value: space.id, label: space.name }))}
              onChange={(next) => {
                if (next !== null) change({ homeSpace: next })
              }}
            />
          }
        />
      </SettingsRow.Group>
    </>
  )
}

function Reading() {
  const { state, dispatch } = useWiki()
  const words = SETTINGS.reading
  const preferences = accountOf(state).preferences
  const change = (patch: Partial<Preferences>) => dispatch({ type: 'preferences', patch })

  return (
    <>
      <SettingsRow.Group title={words.reading}>
        <SettingsRow
          label={words.textSize}
          description={words.textSizeHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.textSize}
              value={preferences.textSize}
              onChange={(next) => change({ textSize: next as TextSize })}
              options={[
                { value: 'md', label: words.sizes.md },
                { value: 'sm', label: words.sizes.sm },
              ]}
            />
          }
        />
        <SettingsRow
          label={words.contents}
          description={words.contentsHelp}
          control={
            <Switch
              checked={preferences.showContents}
              onCheckedChange={(showContents) => change({ showContents })}
            />
          }
        />
        <SettingsRow
          label={words.review}
          description={words.reviewHelp}
          control={
            <Select
              size="sm"
              value={String(preferences.reviewMonths)}
              options={REVIEW_MONTHS.map((count) => ({
                value: String(count),
                label: words.months(count),
              }))}
              onChange={(next) => {
                if (next !== null) change({ reviewMonths: Number(next) })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.writing}>
        <SettingsRow
          label={words.toolbar}
          description={words.toolbarHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.toolbar}
              value={preferences.toolbar}
              onChange={(next) => change({ toolbar: next as Toolbar })}
              options={[
                { value: 'fixed', label: words.toolbars.fixed },
                { value: 'selection', label: words.toolbars.selection },
              ]}
            />
          }
        />
        <SettingsRow
          label={words.resolved}
          description={words.resolvedHelp}
          control={
            <Switch
              checked={preferences.showResolved}
              onCheckedChange={(showResolved) => change({ showResolved })}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.following}>
        <SettingsRow
          label={words.followEdit}
          description={words.followEditHelp}
          control={
            <Switch
              checked={preferences.followOnEdit}
              onCheckedChange={(followOnEdit) => change({ followOnEdit })}
            />
          }
        />
        <SettingsRow
          label={words.followComment}
          description={words.followCommentHelp}
          control={
            <Switch
              checked={preferences.followOnComment}
              onCheckedChange={(followOnComment) => change({ followOnComment })}
            />
          }
        />
        <SettingsRow
          label={words.mentions}
          description={words.mentionsHelp}
          control={
            <Switch
              checked={preferences.notifyMentions}
              onCheckedChange={(notifyMentions) => change({ notifyMentions })}
            />
          }
        />
        <SettingsRow
          label={words.digest}
          description={words.digestHelp}
          control={
            <Switch
              checked={preferences.weeklyDigest}
              onCheckedChange={(weeklyDigest) => change({ weeklyDigest })}
            />
          }
        />
      </SettingsRow.Group>
    </>
  )
}

function Data() {
  const { state, dispatch, reset } = useWiki()
  const words = SETTINGS.data
  const [resetting, setResetting] = useState(false)
  const account = accountOf(state)
  const me = personOf(state, state.me ?? '')
  const live = state.pages.filter(isLive)

  return (
    <>
      <Card title={words.kept}>
        <DescriptionList
          orientation="horizontal"
          items={[
            { term: words.facts.pages, detail: String(live.length) },
            {
              term: words.facts.versions,
              detail: String(state.pages.reduce((sum, page) => sum + page.versions.length, 0)),
            },
            { term: words.facts.threads, detail: String(state.threads.length) },
            { term: words.facts.drafts, detail: String(Object.keys(account.drafts).length) },
            { term: words.facts.starred, detail: String(account.starred.length) },
            { term: words.facts.following, detail: String(account.following.length) },
          ]}
        />
      </Card>
      <SettingsRow.Group title={words.searchesGroup}>
        <SettingsRow
          label={words.searches}
          description={words.searchesHelp(account.recentSearches.length)}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.clearSearches}
              disabled={account.recentSearches.length === 0}
              onClick={() => {
                dispatch({ type: 'clearSearches' })
                toast({ title: words.searchesCleared, durationMs: 3000 })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.demo}>
        <SettingsRow
          label={words.reset}
          description={words.resetHelp}
          control={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              icon="refresh"
              label={words.resetButton}
              onClick={() => setResetting(true)}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.account}>
        <SettingsRow
          label={words.signOut}
          description={words.signOutHelp(me.name)}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="signout"
              label={words.signOutButton}
              onClick={() => {
                dispatch({ type: 'signOut' })
                navigate(paths.signIn, { replace: true })
                toast({ title: words.signedOut, durationMs: 3000 })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        tone="danger"
        title={words.resetConfirm.title}
        description={words.resetConfirm.body}
        confirmLabel={words.resetConfirm.confirm}
        cancelLabel={words.resetConfirm.cancel}
        onConfirm={() => {
          reset()
          setResetting(false)
          toast.success(words.resetDone, { durationMs: 4000 })
        }}
      />
    </>
  )
}

/**
 * Settings, a page for each section with its own address: how the wiki looks and opens, how
 * pages read and are written, and what this browser keeps. Each change applies as it is made.
 */
export function SettingsPage({ section }: { section: SettingsSection }) {
  return (
    <SettingsLayout title={SETTINGS.title} description={SETTINGS[section].description}>
      <SectionNav
        label={SETTINGS.nav.label}
        current={paths.settings(section)}
        items={SETTINGS_SECTIONS.map((each) => ({
          label: SETTINGS.nav.sections[each],
          href: paths.settings(each),
        }))}
      />
      {section === 'general' ? <General /> : section === 'reading' ? <Reading /> : <Data />}
    </SettingsLayout>
  )
}
