import { useState } from 'react'

import {
  Badge,
  Button,
  CheckboxGroup,
  Code,
  CodeBlock,
  ConfirmDialog,
  CopyButton,
  Dialog,
  FormField,
  Heading,
  Inline,
  List,
  ListPage,
  Menu,
  PasswordInput,
  Popover,
  Select,
  Stack,
  Table,
  Text,
  Input,
  toast,
} from '@polymorph/react-ui'

import { SCOPES } from '../data/catalog'
import { DAY } from '../data/seed'
import type { Token } from '../data/types'
import { ago, span } from '../format'
import { useApp, useLive } from '../state/store'
import { ACCESS, WORDS } from '../words'

type Expiry = '30' | '90' | 'never'
type Shown = { id: string; how: 'created' | 'revealed' | 'rotated' }

const usage = (secret: string) =>
  `export NIGHTJAR_TOKEN=${secret}\nnightjar login --token "$NIGHTJAR_TOKEN"\nnightjar whoami`
const SETUP =
  'brew install parcelwise/tap/nightjar\nnightjar login --token "$NIGHTJAR_TOKEN"\nnightjar services list --env production'

/** The API tokens: who made each, what it can do, and the ways to see, replace or end one. */
export function AccessPage() {
  const { state, dispatch, clock, nameOf, createToken } = useApp()
  const { now } = useLive()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState<string[]>(['deploys:read'])
  const [expiry, setExpiry] = useState<Expiry>('90')
  const [tried, setTried] = useState(false)
  const [shown, setShown] = useState<Shown | null>(null)
  const [rotatingId, setRotatingId] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const words = ACCESS

  const find = (id: string | null) => state.tokens.find((token) => token.id === id)
  const open = find(shown?.id ?? null)
  const rotating = find(rotatingId)
  const revoking = find(revokingId)
  const nameFault = name.trim() === ''
  const scopeFault = scopes.length === 0

  const create = () => {
    setTried(true)
    if (nameFault || scopeFault) return
    const id = createToken(
      name,
      scopes,
      expiry === 'never' ? null : clock.now() + Number(expiry) * DAY,
    )
    setCreating(false)
    setName('')
    setScopes(['deploys:read'])
    setExpiry('90')
    setTried(false)
    setShown({ id, how: 'created' })
  }

  const revoke = (token: Token) => {
    const index = state.tokens.findIndex((held) => held.id === token.id)
    dispatch({ type: 'revokeToken', id: token.id, at: clock.now() })
    toast.success(words.revoked(token.name), {
      action: {
        label: WORDS.common.undo,
        onClick: () => {
          dispatch({ type: 'restoreToken', token, index, at: clock.now() })
          toast.info(words.restored(token.name))
        },
      },
    })
  }

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description}
        actions={
          <>
            <Popover
              label={words.scopeHelpLabel}
              align="end"
              trigger={
                <Button variant="ghost" tone="neutral" icon="info" label={words.scopeHelp} />
              }
            >
              <List label={words.scopeHelpLabel}>
                {SCOPES.map((scope) => (
                  <List.Item key={scope.value} title={scope.value} description={scope.label} />
                ))}
              </List>
            </Popover>
            <Button icon="add" label={words.create} onClick={() => setCreating(true)} />
          </>
        }
        empty={state.tokens.length === 0}
        emptyState={{
          icon: 'key',
          title: words.emptyTitle,
          description: words.emptyBody,
          action: <Button variant="soft" label={words.create} onClick={() => setCreating(true)} />,
        }}
      >
        <Stack gap={5}>
          <Table label={words.label} caption={words.label}>
            <Table.Head>
              <Table.Row>
                <Table.Header>{words.columns.name}</Table.Header>
                <Table.Header>{words.columns.prefix}</Table.Header>
                <Table.Header>{words.columns.scopes}</Table.Header>
                <Table.Header>{words.columns.by}</Table.Header>
                <Table.Header numeric>{words.columns.used}</Table.Header>
                <Table.Header numeric>{words.columns.expires}</Table.Header>
                <Table.Header>{words.columns.actions}</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {state.tokens.map((token) => (
                <Table.Row key={token.id}>
                  <Table.Cell>{token.name}</Table.Cell>
                  <Table.Cell>
                    <Code>{`${token.prefix}…`}</Code>
                  </Table.Cell>
                  <Table.Cell>
                    <Inline gap={1} wrap>
                      {token.scopes.map((scope) => (
                        <Badge key={scope} variant="outline">
                          {scope}
                        </Badge>
                      ))}
                    </Inline>
                  </Table.Cell>
                  <Table.Cell>{nameOf(token.createdById)}</Table.Cell>
                  <Table.Cell numeric>
                    {token.lastUsedAt === null ? words.neverUsed : ago(token.lastUsedAt, now)}
                  </Table.Cell>
                  <Table.Cell numeric>
                    {token.expiresAt === null
                      ? words.never
                      : token.expiresAt <= now
                        ? words.expired
                        : words.expiresIn(span(token.expiresAt - now))}
                  </Table.Cell>
                  <Table.Cell>
                    <Menu
                      align="end"
                      trigger={
                        <Button
                          variant="ghost"
                          tone="neutral"
                          size="sm"
                          iconOnly
                          icon="overflow"
                          label={words.menu(token.name)}
                        />
                      }
                      items={[
                        {
                          label: words.reveal,
                          icon: 'key',
                          onSelect: () => setShown({ id: token.id, how: 'revealed' }),
                        },
                        {
                          label: words.rotate,
                          icon: 'refresh',
                          onSelect: () => setRotatingId(token.id),
                        },
                        { kind: 'separator' },
                        {
                          label: words.revoke,
                          icon: 'delete',
                          tone: 'danger',
                          onSelect: () => setRevokingId(token.id),
                        },
                      ]}
                    />
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <Stack gap={3} p={5}>
            <Heading level={2} size="lg">
              {words.cli.title}
            </Heading>
            <Text tone="secondary">{words.cli.body}</Text>
            <CodeBlock
              label={words.cli.label}
              copyLabel={words.cli.copy}
              copiedLabel={WORDS.common.copied}
            >
              {SETUP}
            </CodeBlock>
          </Stack>
        </Stack>
      </ListPage>
      <Dialog
        open={creating}
        onOpenChange={setCreating}
        title={words.form.title}
        description={words.form.description}
        closeLabel={WORDS.common.close}
        footer={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              label={WORDS.common.cancel}
              onClick={() => setCreating(false)}
            />
            <Button label={words.form.submit} onClick={create} />
          </>
        }
      >
        <Stack gap={4}>
          <FormField
            label={words.form.name}
            description={words.form.nameHelp}
            required
            error={tried && nameFault ? words.form.errors.name : undefined}
          >
            <Input value={name} onChange={setName} placeholder={words.form.namePlaceholder} />
          </FormField>
          <FormField
            label={words.form.scopes}
            required
            error={tried && scopeFault ? words.form.errors.scopes : undefined}
          >
            <CheckboxGroup
              options={SCOPES.map((scope) => ({ value: scope.value, label: scope.label }))}
              value={scopes}
              onChange={setScopes}
            />
          </FormField>
          <FormField label={words.form.expiry}>
            <Select
              options={(['30', '90', 'never'] as const).map((value) => ({
                value,
                label: words.form.expiries[value],
              }))}
              value={expiry}
              onChange={(value) => {
                if (value !== null) setExpiry(value as Expiry)
              }}
            />
          </FormField>
        </Stack>
      </Dialog>
      <Dialog
        open={open !== undefined}
        onOpenChange={(on) => {
          if (!on) setShown(null)
        }}
        title={
          open === undefined
            ? ''
            : shown?.how === 'created'
              ? words.secret.createdTitle(open.name)
              : shown?.how === 'rotated'
                ? words.secret.rotatedTitle(open.name)
                : words.secret.title(open.name)
        }
        description={words.secret.description}
        closeLabel={WORDS.common.close}
        footer={<Button variant="soft" label={words.secret.done} onClick={() => setShown(null)} />}
      >
        {open === undefined ? null : (
          <Stack gap={4}>
            <Inline gap={2} align="end">
              <FormField label={words.secret.field}>
                <PasswordInput readOnly value={open.secret} toggleLabel={words.secret.toggle} />
              </FormField>
              <CopyButton
                value={open.secret}
                label={words.secret.copy}
                copiedLabel={WORDS.common.copied}
              />
            </Inline>
            <Stack gap={2}>
              <Text size="sm" tone="secondary">
                {words.secret.usage}
              </Text>
              <CodeBlock
                label={words.secret.usageLabel}
                copyLabel={words.secret.copyUsage}
                copiedLabel={WORDS.common.copied}
              >
                {usage(`${open.prefix}…`)}
              </CodeBlock>
            </Stack>
          </Stack>
        )}
      </Dialog>
      <ConfirmDialog
        open={rotating !== undefined}
        onOpenChange={(on) => {
          if (!on) setRotatingId(null)
        }}
        tone="accent"
        title={words.rotateTitle(rotating?.name ?? '')}
        description={words.rotateBody}
        confirmLabel={words.rotateConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          if (rotating !== undefined) {
            dispatch({ type: 'rotateToken', id: rotating.id, at: clock.now() })
            setShown({ id: rotating.id, how: 'rotated' })
          }
          setRotatingId(null)
        }}
      />
      <ConfirmDialog
        open={revoking !== undefined}
        onOpenChange={(on) => {
          if (!on) setRevokingId(null)
        }}
        tone="danger"
        title={words.revokeTitle(revoking?.name ?? '')}
        description={words.revokeBody}
        confirmLabel={words.revokeConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          if (revoking !== undefined) revoke(revoking)
          setRevokingId(null)
        }}
      />
    </>
  )
}
