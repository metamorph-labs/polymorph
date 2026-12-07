import { Card, CopyButton, Inline, Stack, Text } from '@polymorph/react-ui'

/**
 * A prompt to paste into an agent app, drawn as text that wraps, with a copy button. A CodeBlock
 * keeps every line whole and scrolls it, which suits a command and not a paragraph a reader
 * should read on a phone. Each blank line in the prompt starts a paragraph, and each line is its
 * own line of text, so the numbered steps keep their lines.
 */
export function PromptCard({ prompt, label }: { prompt: string; label: string }) {
  const paragraphs = prompt.split('\n\n')
  return (
    <Card size="sm">
      <Stack gap={3}>
        <Inline justify="between" align="center" gap={3}>
          <Text size="sm" tone="secondary">
            {label}
          </Text>
          <CopyButton
            value={prompt}
            label={`Copy the ${label.toLowerCase()}`}
            copiedLabel="Copied"
          />
        </Inline>
        {paragraphs.map((paragraph, index) => (
          <Stack key={index} gap={1}>
            {paragraph.split('\n').map((line) => (
              <Text key={line} tone={index === 0 ? undefined : 'secondary'}>
                {line}
              </Text>
            ))}
          </Stack>
        ))}
      </Stack>
    </Card>
  )
}
