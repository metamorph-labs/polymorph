import type { RegistryComponent } from '@polymorph/registry'
import { GALLERIES } from '@polymorph/react-ui/galleries'
import { Code, DescriptionList, Heading, Link, Stack, Table, Text } from '@polymorph/react-ui'
import { composeTheme, cssVarName, resolveTheme } from '@polymorph/theme'
import { useMemo } from 'react'

import { findPalette, findSystem } from '../themes'
import { contrastRows, criteria, isFocusable, KIND_WORDS, ratio } from './evidence'
import { series } from './catalogue'
import { Contract } from './Contract'

/**
 * A member's accessibility, as evidence: what its contract promises about keys, names and focus,
 * the contrast its colours reach in the theme the reader has picked, which tests check it and
 * where, the WCAG criteria those checks support, and what no check covers. Every line is read
 * from the registry, the states fixtures or the theme's contrast law, so the section changes when
 * they do.
 */

/** The web frameworks as a reader names them, in the registry's order. */
const FRAMEWORK_NAMES: Record<string, string> = {
  react: 'React',
  vue: 'Vue',
  svelte: 'Svelte',
  solid: 'Solid',
  angular: 'Angular',
  elements: 'the custom elements',
}

export function Accessibility({
  component,
  system,
  palette,
}: {
  component: RegistryComponent
  system: string
  palette: string
}) {
  const theme = useMemo(
    () => resolveTheme(composeTheme(findSystem(system), findPalette(palette))),
    [system, palette],
  )
  const rows = useMemo(() => contrastRows(component, theme), [component, theme])
  const states =
    GALLERIES.find((gallery) => gallery.component === component.name)?.entries.length ?? 0
  const frameworks = Object.entries(component.frameworks)
    .filter(([, entry]) => entry.status !== 'absent')
    .map(([name]) => FRAMEWORK_NAMES[name] ?? name)
  const ios = component.platforms.ios.status !== 'absent'
  const android = component.platforms.android.status !== 'absent'
  const supported = criteria(component, rows)
  const readsDisabled = component.tokens.includes(cssVarName('text.disabled'))

  const checks: { term: string; detail: string }[] = []
  if (states > 0) {
    checks.push({
      term: 'Accessibility scan',
      detail: `An automated scan (axe-core) of each of its ${states === 1 ? 'state' : `${states} states`}, finding no violation, in ${series(frameworks)}, on Chromium, Firefox and WebKit.`,
    })
  }
  if (component.behaviour.length > 0) {
    checks.push({
      term: 'Contract',
      detail: `Every line of its contract, the keys and focus above included, run as a test against ${series(frameworks)}.`,
    })
  }
  if (states > 0) {
    checks.push({
      term: 'Forced colours',
      detail: isFocusable(component)
        ? 'Each state, and its focus ring, drawn under forced colours, the high-contrast mode Windows offers.'
        : 'Each state drawn under forced colours, the high-contrast mode Windows offers.',
    })
  }
  checks.push({
    term: 'Contrast',
    detail:
      'The contrast of every colour above, in every built-in theme, light and dark, and in any theme of your own, which is refused if one falls short.',
  })
  if (ios) {
    checks.push({
      term: 'iPhone',
      detail:
        'Each state audited as VoiceOver reads it, at the default text size and the largest accessibility size.',
    })
  }
  if (android) {
    checks.push({
      term: 'Android',
      detail:
        'Each state audited as TalkBack reads it, with a name on everything you can act on and touch targets of at least 48dp.',
    })
  }

  return (
    <Stack gap={8}>
      <Stack gap={4}>
        <Heading level={3}>Keyboard, names and focus</Heading>
        {component.behaviour.length > 0 ? (
          <Contract component={component} />
        ) : (
          <Text tone="secondary">
            {`${component.name}’s spec has no behaviour contract yet, so this page makes no claim about its keys or focus. The scan below still checks each of its states.`}
          </Text>
        )}
      </Stack>

      {rows.length === 0 ? null : (
        <Stack gap={4}>
          <Heading level={3}>Colour contrast</Heading>
          <Text>
            {`Each colour ${component.name} draws text, a control’s edge or its focus ring in, with the lowest contrast it reaches on any background it can sit on. Measured just now in the theme you’re viewing, `}
            <Code>{`${system} · ${palette}`}</Code>.
          </Text>
          <Table caption={`${component.name} colour contrast`}>
            <Table.Head>
              <Table.Row>
                <Table.Header>Colour</Table.Header>
                <Table.Header>Used for</Table.Header>
                <Table.Header>Needs at least</Table.Header>
                <Table.Header>Lowest, light</Table.Header>
                <Table.Header>Lowest, dark</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={row.role}>
                  <Table.Cell>
                    <Code>{row.role}</Code>
                  </Table.Cell>
                  <Table.Cell>{`${KIND_WORDS[row.kind]}, on ${row.backgrounds === 1 ? 'one background' : `${row.backgrounds} backgrounds`}`}</Table.Cell>
                  <Table.Cell>{ratio(row.floor)}</Table.Cell>
                  <Table.Cell>{ratio(row.worst.light)}</Table.Cell>
                  <Table.Cell>{ratio(row.worst.dark)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <Text tone="secondary">
            {
              'Text is also held to an APCA floor, which is stricter for thin and small type. Your own theme meets the same floors, or '
            }
            <Code>polymorph theme validate</Code>
            {' refuses it and says which colour fell short.'}
            {readsDisabled
              ? ' The disabled text colour isn’t listed: WCAG exempts text on a control you can’t use.'
              : ''}
          </Text>
        </Stack>
      )}

      <Stack gap={4}>
        <Heading level={3}>How it’s checked</Heading>
        <DescriptionList
          orientation="horizontal"
          items={checks.map(({ term, detail }) => ({
            term,
            detail: <Text size="sm">{detail}</Text>,
          }))}
        />
      </Stack>

      {supported.length === 0 ? null : (
        <Stack gap={4}>
          <Heading level={3}>WCAG 2.2 criteria these checks support</Heading>
          <DescriptionList
            orientation="horizontal"
            items={supported.map(([criterion, reason]) => ({
              term: criterion,
              detail: <Text size="sm">{`Supported: ${reason}.`}</Text>,
            }))}
          />
          <Text tone="secondary">
            WCAG judges a whole page, not a component on its own, so a page passes when its content,
            order and wording do too. These checks cover the part the component owns.
          </Text>
        </Stack>
      )}

      <Stack gap={4}>
        <Heading level={3}>What isn’t checked yet</Heading>
        <Text>
          {`No one has tried ${component.name} by hand with a screen reader such as VoiceOver, NVDA or TalkBack yet. The checks above read what a screen reader reads, but they don’t listen to it. `}
          <Link href="https://github.com/metamorph-labs/polymorph/issues" external>
            Tell us what you find
          </Link>
          .
        </Text>
      </Stack>
    </Stack>
  )
}
