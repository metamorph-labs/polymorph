import {
  Accordion,
  Alert,
  Code,
  CodeBlock,
  DetailPage,
  Heading,
  Inline,
  Kbd,
  Link,
  Stack,
  Table,
  TableOfContents,
  Text,
} from '@polymorph/react-ui'

import { paths } from '../router'
import { HELP } from '../words'

/** Help: the keys, the questions people ask, and the forms a page is written in. */
export function HelpPage() {
  const sections = [
    { id: 'keys', label: HELP.keys.title },
    { id: 'questions', label: HELP.questions.title },
    { id: 'writing', label: HELP.writing.title },
    { id: 'demo', label: HELP.demo.title },
  ]
  return (
    <DetailPage
      title={HELP.title}
      meta={<Text tone="secondary">{HELP.description}</Text>}
      stickyAside
      aside={<TableOfContents label={HELP.contents} items={sections} />}
    >
      <Stack gap={8}>
        <Stack gap={4}>
          <Heading level={2} id="keys">
            {HELP.keys.title}
          </Heading>
          <Text tone="secondary">{HELP.keys.intro}</Text>
          <Table caption={HELP.keys.caption}>
            <Table.Head>
              <Table.Row>
                <Table.Header>{HELP.keys.key}</Table.Header>
                <Table.Header>{HELP.keys.does}</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {HELP.keys.rows.map(([keys, does]) => (
                <Table.Row key={keys}>
                  <Table.Cell>
                    <Kbd>{keys}</Kbd>
                  </Table.Cell>
                  <Table.Cell>{does}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </Stack>
        <Stack gap={4}>
          <Heading level={2} id="questions">
            {HELP.questions.title}
          </Heading>
          <Accordion
            type="multiple"
            defaultValue={[HELP.questions.items[0][0]]}
            items={HELP.questions.items.map(([value, label, answer]) => ({
              value,
              label,
              content: <Text>{answer}</Text>,
            }))}
          />
        </Stack>
        <Stack gap={4}>
          <Heading level={2} id="writing">
            {HELP.writing.title}
          </Heading>
          <Text tone="secondary">{HELP.writing.intro}</Text>
          <Stack gap={2}>
            <Heading level={3}>{HELP.writing.tableTitle}</Heading>
            <Text>{HELP.writing.tableBody}</Text>
            <CodeBlock
              label={HELP.writing.tableLabel}
              copyable
              copyLabel={HELP.writing.copy}
              copiedLabel={HELP.writing.copied}
            >
              {HELP.writing.tableExample}
            </CodeBlock>
          </Stack>
          <Stack gap={2}>
            <Heading level={3}>{HELP.writing.calloutTitle}</Heading>
            <Text>{HELP.writing.calloutBody}</Text>
            <Inline gap={2} wrap>
              {HELP.writing.callouts.map((word) => (
                <Code key={word}>{word}</Code>
              ))}
            </Inline>
          </Stack>
          <Stack gap={2}>
            <Heading level={3}>{HELP.writing.citeTitle}</Heading>
            <Text>{HELP.writing.citeBody}</Text>
          </Stack>
        </Stack>
        <Stack gap={4}>
          <Heading level={2} id="demo">
            {HELP.demo.title}
          </Heading>
          <Alert
            tone="info"
            action={
              <Link href={paths.settings('data')} variant="standalone">
                {HELP.demo.action}
              </Link>
            }
          >
            {HELP.demo.body}
          </Alert>
        </Stack>
      </Stack>
    </DetailPage>
  )
}
