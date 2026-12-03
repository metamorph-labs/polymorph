import { useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Diff,
  FormField,
  Heading,
  Inline,
  Link,
  List,
  MasterDetailPage,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import type { Page, Version } from '../data/types'
import { dayText, fullTime } from '../format'
import { changesOf, lineChanges, previous, versionLines } from '../logic/versions'
import { usePageActs } from '../parts/acts'
import { Missing } from '../parts/Missing'
import { PersonLink } from '../parts/Person'
import { navigate, paths } from '../router'
import { pageOf, personOf, useWiki } from '../state/store'
import { HISTORY, SHELL } from '../words'

const NONE = 'none'

function VersionDetail({ page, version }: { page: Page; version: Version }) {
  const { dispatch, now } = useWiki()
  const { undoable } = usePageActs()
  const before = previous(page, version.number)
  const [against, setAgainst] = useState<string>(
    before === undefined ? NONE : String(before.number),
  )
  const [restoring, setRestoring] = useState(false)
  const latest = page.versions[page.versions.length - 1]
  const isLatest = latest?.number === version.number
  const other = page.versions.find((held) => String(held.number) === against)

  // The older of the two is the side the comparison starts from.
  const [from, to] =
    other === undefined
      ? [undefined, version]
      : other.number < version.number
        ? [other, version]
        : [version, other]
  const fromText = from === undefined ? '' : versionLines(from)
  const toText = versionLines(to)
  const changes = lineChanges(fromText, toText)
  const name = (held: Version | undefined) =>
    held === undefined ? HISTORY.nothingBefore : HISTORY.version(held.number)

  return (
    <Stack gap={5} p={5}>
      <Stack gap={2}>
        <Inline gap={2} align="center" wrap>
          <Heading level={2}>{HISTORY.version(version.number)}</Heading>
          {isLatest ? <Badge tone="success">{HISTORY.current}</Badge> : null}
        </Inline>
        <Text>{version.note}</Text>
        <Inline gap={2} align="center" wrap>
          <PersonLink id={version.by} />
          <Text size="sm" tone="secondary">
            {fullTime(version.at)}
          </Text>
        </Inline>
      </Stack>
      <Inline gap={2} wrap align="center">
        <Link
          href={isLatest ? paths.page(page.id) : paths.page(page.id, version.number)}
          variant="button"
          buttonVariant="soft"
        >
          {HISTORY.read}
        </Link>
        {isLatest ? (
          <Text size="sm" tone="secondary">
            {HISTORY.isCurrent}
          </Text>
        ) : (
          <Button
            variant="outline"
            icon="undo"
            label={HISTORY.restore}
            onClick={() => setRestoring(true)}
          />
        )}
      </Inline>
      <FormField label={HISTORY.compare}>
        <Select
          value={against}
          onChange={(next) => setAgainst(next ?? NONE)}
          options={[
            { value: NONE, label: HISTORY.nothingBefore },
            ...page.versions
              .filter((held) => held.number !== version.number)
              .map((held) => ({
                value: String(held.number),
                label: HISTORY.compareOption(held.number, held.note),
              }))
              .reverse(),
          ]}
        />
      </FormField>
      <Inline gap={2} wrap>
        <Badge tone="success" icon="add">
          {HISTORY.added(changes.added)}
        </Badge>
        <Badge tone="danger" icon="remove">
          {HISTORY.removed(changes.removed)}
        </Badge>
      </Inline>
      {fromText === toText ? (
        <Text tone="secondary">{HISTORY.same}</Text>
      ) : (
        <Diff
          display="lines"
          before={fromText}
          after={toText}
          context={2}
          label={HISTORY.diffLabel(name(from), name(to))}
        />
      )}
      <ConfirmDialog
        open={restoring}
        onOpenChange={setRestoring}
        title={HISTORY.confirm.title(version.number)}
        description={HISTORY.confirm.body}
        confirmLabel={HISTORY.confirm.confirm}
        cancelLabel={HISTORY.confirm.cancel}
        onConfirm={() => {
          undoable(HISTORY.restored(version.number))
          dispatch({
            type: 'restoreVersion',
            pageId: page.id,
            number: version.number,
            note: HISTORY.restoredNote(version.number),
            at: now(),
          })
          navigate(paths.history(page.id, (latest?.number ?? version.number) + 1), {
            replace: true,
          })
        }}
      />
    </Stack>
  )
}

/**
 * A page's history: every published version, who published it and what they said they changed,
 * beside a comparison of the picked version with any other.
 */
export function HistoryPage({ pageId, version }: { pageId: string; version: number | null }) {
  const { state } = useWiki()
  const page = pageOf(state, pageId)
  if (page === undefined) {
    return (
      <Missing
        title={SHELL.missingPage.title}
        body={SHELL.missingPage.body}
        href={paths.home}
        action={SHELL.missingPage.action}
      />
    )
  }
  const picked = page.versions.find((held) => held.number === version)
  const latest = page.versions[page.versions.length - 1]?.number

  return (
    <MasterDetailPage
      title={HISTORY.title(page.title)}
      description={HISTORY.description(page.versions.length)}
      listLabel={HISTORY.listLabel}
      backLabel={HISTORY.back}
      onBack={() => navigate(paths.history(page.id))}
      pageBackLabel={HISTORY.pageBack}
      onPageBack={() => navigate(paths.page(page.id))}
      emptyState={{ icon: 'time', title: HISTORY.none.title, description: HISTORY.none.body }}
      list={
        <List label={HISTORY.listLabel}>
          {[...page.versions].reverse().map((held) => {
            const changes = changesOf(page, held.number)
            return (
              <List.Item
                key={held.number}
                title={`${HISTORY.version(held.number)}: ${held.note}`}
                description={HISTORY.by(personOf(state, held.by).name, dayText(held.at))}
                meta={
                  held.number === latest ? HISTORY.current : `+${changes.added} −${changes.removed}`
                }
                href={paths.history(page.id, held.number)}
                current={held.number === picked?.number}
                leading={<Avatar name={personOf(state, held.by).name} size="sm" />}
              />
            )
          })}
        </List>
      }
      detail={
        picked === undefined ? undefined : (
          <VersionDetail key={picked.number} page={page} version={picked} />
        )
      }
    />
  )
}
