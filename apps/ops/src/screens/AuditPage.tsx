import { useEffect, useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Code,
  CursorPagination,
  DescriptionList,
  Drawer,
  FilterBar,
  Heading,
  JsonTree,
  Link,
  ListPage,
  SearchInput,
  Select,
  Skeleton,
  Stack,
  Table,
} from '@polymorph/react-ui'

import { PEOPLE } from '../data/catalog'
import { count } from '../format'
import { auditWindow, filterAudit, type Cursor } from '../logic/audit'
import { useApp, useFirstLoad } from '../state/store'
import { AUDIT, AUDIT_ACTION, WORDS } from '../words'
import { useClockText } from './parts'

const SIZE = 20
const KINDS = Object.keys(AUDIT.kinds) as (keyof typeof AUDIT.kinds)[]

/** The audit trail, a window at a time. A window is asked for by cursor, as a growing list is. */
export function AuditPage() {
  const { state, nameOf, loadMs } = useApp()
  const text = useClockText()
  const loading = useFirstLoad('audit')
  const [query, setQuery] = useState('')
  const [actorId, setActorId] = useState<string | null>(null)
  const [kind, setKind] = useState<string | null>(null)
  const [cursor, setCursor] = useState<Cursor>(null)
  const [pending, setPending] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const words = AUDIT

  const matching = useMemo(
    () => filterAudit(state.audit, { actorId, kind, query }),
    [state.audit, actorId, kind, query],
  )
  const window = useMemo(() => auditWindow(matching, cursor, SIZE), [matching, cursor])
  const open = state.audit.find((event) => event.id === openId)
  const filtered = query !== '' || actorId !== null || kind !== null

  // A window takes a moment to arrive, as one from a server does.
  useEffect(() => {
    if (!pending) return undefined
    const timer = globalThis.setTimeout(() => setPending(false), loadMs / 2)
    return () => globalThis.clearTimeout(timer)
  }, [pending, loadMs])

  const move = (next: Cursor) => {
    setCursor(next)
    setPending(loadMs > 0)
  }
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setCursor(null)
    }
  const clear = () => {
    setQuery('')
    setActorId(null)
    setKind(null)
    setCursor(null)
  }

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description}
        filters={
          <FilterBar
            search={
              <SearchInput
                size="sm"
                aria-label={words.search}
                placeholder={words.searchPlaceholder}
                value={query}
                onChange={filter(setQuery)}
              />
            }
            isFiltered={filtered}
            onClear={clear}
            messages={{ clear: words.clear }}
          >
            <Select
              size="sm"
              aria-label={words.actor}
              emptyOption={words.anyActor}
              options={PEOPLE.map((person) => ({ value: person.id, label: nameOf(person.id) }))}
              value={actorId}
              onChange={filter(setActorId)}
            />
            <Select
              size="sm"
              aria-label={words.kind}
              emptyOption={words.anyKind}
              options={KINDS.map((value) => ({ value, label: words.kinds[value] }))}
              value={kind}
              onChange={filter(setKind)}
            />
          </FilterBar>
        }
        summary={filtered ? words.matching(count(matching.length)) : undefined}
        empty={!loading && matching.length === 0}
        emptyState={{
          icon: 'ledger',
          title: words.emptyTitle,
          description: words.emptyBody,
          action: <Button variant="soft" label={words.clear} onClick={clear} />,
        }}
      >
        <Stack gap={4}>
          <Table label={words.title} caption={words.title}>
            <Table.Head>
              <Table.Row>
                <Table.Header>{words.columns.when}</Table.Header>
                <Table.Header>{words.columns.who}</Table.Header>
                <Table.Header>{words.columns.what}</Table.Header>
                <Table.Header>{words.columns.target}</Table.Header>
                <Table.Header>{words.columns.source}</Table.Header>
                <Table.Header>{words.columns.details}</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {loading
                ? Array.from({ length: 8 }, (_, index) => (
                    <Table.Row key={index}>
                      <Table.Cell>
                        <Skeleton
                          shape="text"
                          width="full"
                          label={index === 0 ? words.loading : undefined}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        <Skeleton shape="text" width="full" />
                      </Table.Cell>
                      <Table.Cell>
                        <Skeleton shape="text" width="full" />
                      </Table.Cell>
                      <Table.Cell>
                        <Skeleton shape="text" width="full" />
                      </Table.Cell>
                      <Table.Cell>
                        <Skeleton shape="text" width="full" />
                      </Table.Cell>
                      <Table.Cell>
                        <Skeleton shape="text" width="full" />
                      </Table.Cell>
                    </Table.Row>
                  ))
                : window.events.map((event) => (
                    <Table.Row key={event.id}>
                      <Table.Cell>{text.day(event.at)}</Table.Cell>
                      <Table.Cell>{nameOf(event.actorId)}</Table.Cell>
                      <Table.Cell>{AUDIT_ACTION[event.action] ?? event.action}</Table.Cell>
                      <Table.Cell>
                        {event.href === null ? (
                          event.target
                        ) : (
                          <Link href={event.href}>{event.target}</Link>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <Badge variant="outline">{words.sources[event.source]}</Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <Button
                          variant="ghost"
                          tone="neutral"
                          size="sm"
                          iconOnly
                          icon="info"
                          label={words.open(event.id)}
                          onClick={() => setOpenId(event.id)}
                        />
                      </Table.Cell>
                    </Table.Row>
                  ))}
            </Table.Body>
          </Table>
          <CursorPagination
            label={words.pages}
            hasPrevious={window.previous !== null}
            hasNext={window.next !== null}
            onPrevious={() => {
              if (window.previous !== null) move({ before: window.previous })
            }}
            onNext={() => {
              if (window.next !== null) move({ after: window.next })
            }}
            pending={pending}
            position={
              window.events.length === 0
                ? undefined
                : words.position(
                    count(window.first),
                    count(window.first + window.events.length - 1),
                  )
            }
            messages={{ previous: words.newer, next: words.older, end: words.end }}
          />
        </Stack>
      </ListPage>
      <Drawer
        open={open !== undefined}
        onOpenChange={(on) => {
          if (!on) setOpenId(null)
        }}
        title={open === undefined ? '' : words.drawer.title(open.id)}
        description={
          open === undefined
            ? undefined
            : `${nameOf(open.actorId)} ${AUDIT_ACTION[open.action] ?? open.action}`
        }
        closeLabel={WORDS.common.close}
      >
        {open === undefined ? null : (
          <Stack gap={5}>
            <DescriptionList
              items={[
                { term: words.drawer.when, detail: text.day(open.at) },
                { term: words.drawer.who, detail: nameOf(open.actorId) },
                { term: words.drawer.what, detail: <Code>{open.action}</Code> },
                {
                  term: words.drawer.target,
                  detail:
                    open.href === null ? open.target : <Link href={open.href}>{open.target}</Link>,
                },
                { term: words.drawer.source, detail: words.sources[open.source] },
                { term: words.drawer.address, detail: <Code>{open.ip}</Code> },
              ]}
            />
            <Stack gap={2}>
              <Heading level={3}>{words.drawer.record}</Heading>
              <JsonTree
                data={{ ...open }}
                label={words.drawer.recordLabel(open.id)}
                defaultDepth={2}
              />
            </Stack>
          </Stack>
        )}
      </Drawer>
    </>
  )
}
