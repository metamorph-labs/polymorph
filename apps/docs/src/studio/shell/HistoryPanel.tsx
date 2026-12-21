import { compare, projectAt, restoreVersion, type Version } from '@polymorph/project'
import { Button, FormField, Heading, Inline, Input, List, Stack, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import { describeComparison } from '../state/compare'
import { useProjectState, useRegistry, useSession } from '../state/context'
import { savedWhen } from './OpenDialog'
import { AgentStepMark } from '../live/AgentStepMark'

/**
 * The history panel: undo and redo, the latest steps by what they did, and the project's named
 * versions. A person names the project as it is now; later they restore a version, as one step
 * undo takes back, or compare it with the project now, as a list of what changed.
 */

/** How many of the latest steps the panel lists. */
const SHOWN = 30

const time = (at: string) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(at))

export function HistoryPanel() {
  const session = useSession()
  const registry = useRegistry()
  const { project, history, log, writable } = useProjectState()
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | undefined>()
  const [compared, setCompared] = useState<{ version: Version; lines: string[] } | null>(null)
  if (project === null) return null
  const versions = [...(log?.versions ?? [])].reverse()
  const past = history.past.slice(-SHOWN).reverse()

  function named() {
    const trimmed = name.trim()
    if (trimmed === '') {
      setNameError('Give this version a name.')
      return
    }
    if (session.store.nameVersion(trimmed) !== null) setName('')
  }

  function restore(version: Version) {
    if (log === null || project === null) return
    const built = restoreVersion(project, log, version.id, { registry })
    // A version the project already matches needs no step.
    if (!built.ok || built.ops.length === 0) return
    session.store.dispatch(built.ops, { label: `Restore “${version.name}”` })
    setCompared(null)
  }

  function compareWith(version: Version) {
    if (log === null || project === null) return
    const then = projectAt(log, version.snapshot, { registry })
    if (!then.ok) return
    setCompared({
      version,
      lines: describeComparison(compare(then.project, project), then.project, project),
    })
  }

  return (
    <Stack gap={6}>
      <Inline gap={2}>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="undo"
          label="Undo"
          disabled={!writable || history.past.length === 0}
          onClick={() => session.store.undo()}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="redo"
          label="Redo"
          disabled={!writable || history.future.length === 0}
          onClick={() => session.store.redo()}
        />
      </Inline>

      <Stack gap={3}>
        <Heading level={3} size="md">
          Steps
        </Heading>
        {past.length === 0 && history.future.length === 0 ? (
          <Text size="sm" tone="secondary">
            Each change you make shows here, the latest first.
          </Text>
        ) : (
          <List label="Steps">
            {history.future
              .slice(0, SHOWN)
              .reverse()
              .map((entry) => (
                <List.Item
                  key={entry.id}
                  title={entry.label}
                  description="Undone"
                  meta={time(entry.at)}
                />
              ))}
            {past.map((entry) => (
              <List.Item
                key={entry.id}
                title={entry.label}
                meta={time(entry.at)}
                trailing={<AgentStepMark entryId={entry.id} />}
              />
            ))}
          </List>
        )}
      </Stack>

      <Stack gap={3}>
        <Heading level={3} size="md">
          Versions
        </Heading>
        <FormField
          label="Name this version"
          description="Keeps your project as it is now, so you can come back to it."
          error={nameError}
        >
          <Input
            value={name}
            maxLength={80}
            disabled={!writable}
            onChange={(value) => {
              setName(value)
              setNameError(undefined)
            }}
          />
        </FormField>
        <Inline>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            label="Name it"
            disabled={!writable}
            onClick={named}
          />
        </Inline>
        {versions.length === 0 ? null : (
          <List label="Versions">
            {versions.map((version) => (
              <List.Item
                key={version.id}
                title={version.name}
                description={savedWhen(version.at)}
                trailingActions={[
                  {
                    id: 'restore',
                    label: 'Restore',
                    disabled: !writable,
                    onSelect: () => restore(version),
                  },
                  {
                    id: 'compare',
                    label: 'Compare with now',
                    onSelect: () => compareWith(version),
                  },
                ]}
                actionsLabel={(title) => `Actions for ${title}`}
              />
            ))}
          </List>
        )}
      </Stack>

      {compared === null ? null : (
        <Stack gap={3}>
          <Heading level={3} size="md">
            {`Since “${compared.version.name}”`}
          </Heading>
          {compared.lines.length === 0 ? (
            <Text size="sm" tone="secondary">
              Nothing has changed since this version.
            </Text>
          ) : (
            <List label={`What changed since ${compared.version.name}`}>
              {compared.lines.map((line, index) => (
                <List.Item key={index} title={line} />
              ))}
            </List>
          )}
          <Inline>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label="Close the comparison"
              onClick={() => setCompared(null)}
            />
          </Inline>
        </Stack>
      )}
    </Stack>
  )
}
