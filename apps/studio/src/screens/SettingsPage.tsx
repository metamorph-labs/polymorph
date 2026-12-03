import { useState } from 'react'

import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DescriptionList,
  Grid,
  Inline,
  Meter,
  ModeSwitch,
  SectionNav,
  SegmentedControl,
  Select,
  SettingsPage as SettingsLayout,
  SettingsRow,
  Stack,
  Switch,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Density, Preferences, Ratio } from '../data/types'
import { bytesText, countText, dayText } from '../format'
import { PersonCard } from '../parts/Person'
import { navigate, paths, SETTINGS_SECTIONS, type SettingsSection } from '../router'
import { clearBlobs } from '../state/blobs'
import {
  ALLOWANCE,
  livePictures,
  personOf,
  preferencesOf,
  storedBytes,
  useStudio,
} from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { SETTINGS } from '../words'

const DENSITIES: readonly Density[] = ['system', 'compact', 'standard', 'comfortable']
const RATIOS: readonly Ratio[] = ['free', '1:1', '4:3', '3:2', '16:9', '4:5']
const PAGE_SIZES = [12, 24, 48] as const
const MAX_SIZES = [2, 8, 25] as const
const EXPORT_SIZES = [1200, 1600, 2400, 3200] as const

function Appearance() {
  const { state, dispatch } = useStudio()
  const words = SETTINGS.appearance
  const [theme, setTheme] = useState(currentTheme)
  const preferences = preferencesOf(state)

  return (
    <SettingsRow.Group title={words.group}>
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
            onChange={(next) =>
              dispatch({ type: 'preferences', patch: { density: next as Density } })
            }
            options={DENSITIES.map((value) => ({ value, label: words.densities[value] }))}
          />
        }
      />
    </SettingsRow.Group>
  )
}

function Studio() {
  const { state, dispatch } = useStudio()
  const words = SETTINGS.studio
  const preferences = preferencesOf(state)
  const change = (patch: Partial<Preferences>) => dispatch({ type: 'preferences', patch })

  return (
    <>
      <SettingsRow.Group title={words.library}>
        <SettingsRow
          label={words.pageSize}
          description={words.pageSizeHelp}
          control={
            <Select
              size="sm"
              value={String(preferences.pageSize)}
              options={PAGE_SIZES.map((count) => ({
                value: String(count),
                label: words.pageSizeOption(count),
              }))}
              onChange={(next) => {
                if (next !== null) change({ pageSize: Number(next) })
              }}
            />
          }
        />
        <SettingsRow
          label={words.maxSize}
          description={words.maxSizeHelp}
          control={
            <Select
              size="sm"
              value={String(preferences.maxMegabytes)}
              options={MAX_SIZES.map((megabytes) => ({
                value: String(megabytes),
                label: words.maxSizeOption(megabytes),
              }))}
              onChange={(next) => {
                if (next !== null) change({ maxMegabytes: Number(next) })
              }}
            />
          }
        />
        <SettingsRow
          label={words.confirmDelete}
          description={words.confirmDeleteHelp}
          control={
            <Switch
              checked={preferences.confirmDelete}
              onCheckedChange={(confirmDelete) => change({ confirmDelete })}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.editor}>
        <SettingsRow
          label={words.ratio}
          description={words.ratioHelp}
          control={
            <Select
              size="sm"
              value={preferences.ratio}
              options={RATIOS.map((value) => ({ value, label: words.ratios[value] }))}
              onChange={(next) => {
                if (next !== null) change({ ratio: next as Ratio })
              }}
            />
          }
        />
        <SettingsRow
          label={words.exportSize}
          description={words.exportSizeHelp}
          control={
            <Select
              size="sm"
              value={String(preferences.exportSize)}
              options={EXPORT_SIZES.map((pixels) => ({
                value: String(pixels),
                label: words.exportSizeOption(pixels),
              }))}
              onChange={(next) => {
                if (next !== null) change({ exportSize: Number(next) })
              }}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.show}>
        <SettingsRow
          label={words.follow}
          description={words.followHelp}
          control={
            <Switch checked={preferences.follow} onCheckedChange={(follow) => change({ follow })} />
          }
        />
      </SettingsRow.Group>
    </>
  )
}

function useSignOut(): () => void {
  const { dispatch } = useStudio()
  return () => {
    dispatch({ type: 'signOut' })
    navigate(paths.signIn, { replace: true })
    toast({ title: SETTINGS.data.signedOut, durationMs: 3000 })
  }
}

function Team() {
  const { state } = useStudio()
  const words = SETTINGS.team
  const signOut = useSignOut()

  return (
    <>
      <Grid columns={2} gap={4}>
        {state.people.map((person) => (
          <Card key={person.id} as="article">
            <Stack gap={3}>
              <PersonCard person={person} />
              <Inline gap={2} align="center">
                {person.id === state.me ? <Badge tone="accent">{words.you}</Badge> : null}
                <Text size="sm" tone="secondary">
                  {words.joined(dayText(person.joined))}
                </Text>
              </Inline>
            </Stack>
          </Card>
        ))}
      </Grid>
      <SettingsRow.Group title={SETTINGS.data.account}>
        <SettingsRow
          label={words.switch}
          description={words.switchHelp}
          control={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="signout"
              label={SETTINGS.data.signOutButton}
              onClick={signOut}
            />
          }
        />
      </SettingsRow.Group>
    </>
  )
}

function Data() {
  const { state, reset } = useStudio()
  const words = SETTINGS.data
  const [resetting, setResetting] = useState(false)
  const signOut = useSignOut()
  const me = personOf(state, state.me ?? '')
  const live = livePictures(state)
  const held = storedBytes(state)

  return (
    <>
      <Card title={words.kept}>
        <DescriptionList
          orientation="horizontal"
          items={[
            { term: words.facts.pictures, detail: countText(live.length) },
            {
              term: words.facts.deleted,
              detail: countText(state.pictures.length - live.length),
            },
            {
              term: words.facts.versions,
              detail: countText(
                state.pictures.reduce((sum, picture) => sum + picture.versions.length, 0),
              ),
            },
            { term: words.facts.albums, detail: countText(state.albums.length) },
            { term: words.facts.episodes, detail: countText(state.episodes.length) },
            {
              term: words.facts.takes,
              detail: countText(
                state.episodes.reduce((sum, episode) => sum + episode.takes.length, 0),
              ),
            },
          ]}
        />
      </Card>
      <Card title={words.storage}>
        <Stack gap={3}>
          <Meter
            label={words.storageLabel}
            value={held}
            max={ALLOWANCE}
            warning={ALLOWANCE * 0.7}
            danger={ALLOWANCE * 0.9}
            valueText={words.storageValue(bytesText(held), bytesText(ALLOWANCE))}
            messages={{ warning: words.warning, danger: words.danger }}
          />
          <Text size="sm" tone="secondary">
            {words.storageAbout}
          </Text>
        </Stack>
      </Card>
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
              onClick={signOut}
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
        onConfirm={async () => {
          reset()
          await clearBlobs()
          setResetting(false)
          toast.success(words.resetDone, { durationMs: 4000 })
        }}
      />
    </>
  )
}

/**
 * Settings, a page for each section with its own address: the look, the studio's preferences,
 * the team, and what this browser keeps. Each change applies as it is made.
 */
export function SettingsPage({ section }: { section: SettingsSection }) {
  return (
    <SettingsLayout title={SETTINGS.title} description={SETTINGS.descriptions[section]}>
      <SectionNav
        label={SETTINGS.nav.label}
        current={paths.settings(section)}
        items={SETTINGS_SECTIONS.map((each) => ({
          label: SETTINGS.nav.sections[each],
          href: paths.settings(each),
        }))}
      />
      {section === 'appearance' ? (
        <Appearance />
      ) : section === 'studio' ? (
        <Studio />
      ) : section === 'team' ? (
        <Team />
      ) : (
        <Data />
      )}
    </SettingsLayout>
  )
}
