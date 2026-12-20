import type { Palette, System } from '@polymorph/project'
import {
  Badge,
  Button,
  Card,
  FormField,
  Grid,
  Inline,
  Input,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { PairingSample } from '../../harness/studio/PairingSample'
import { useSample } from './sheet'

/**
 * The samples the design panel draws in the pairing being made: the accent beside the colour
 * controls, and a small screen for each look the mood words propose.
 */

/** The accent in both modes: the main button, a quieter one and a badge, on the page. */
export function AccentSample({ system, palette }: { system: System; palette: Palette }) {
  const sample = useSample(system, palette)
  if (!sample.resolved) return null
  return (
    <Grid columns={2} minColumns={2} gap={2}>
      {(['light', 'dark'] as const).map((mode) => (
        <PairingSample key={mode} attributes={sample.attributes} mode={mode}>
          <Stack gap={2}>
            <Inline gap={2} wrap>
              <Button label="Save" size="sm" />
              <Button label="Share" size="sm" variant="soft" />
            </Inline>
            <Inline gap={2} wrap>
              <Badge tone="accent">New</Badge>
              <Text size="sm" tone="secondary">
                {mode === 'light' ? 'Light' : 'Dark'}
              </Text>
            </Inline>
          </Stack>
        </PairingSample>
      ))}
    </Grid>
  )
}

/** A small screen in a pairing: a card, a form field and a row of buttons. */
export function LookSample({
  system,
  palette,
  mode,
}: {
  system: System
  palette: Palette
  mode: 'light' | 'dark'
}) {
  const sample = useSample(system, palette)
  if (!sample.resolved) return null
  return (
    <PairingSample attributes={sample.attributes} mode={mode}>
      <Stack gap={4}>
        <Card title="Weekly report" description="Sent every Monday" size="sm">
          <Text size="sm">Sign-ups grew by a tenth this week.</Text>
        </Card>
        <FormField label="Email">
          <Input value="ada@example.com" readOnly />
        </FormField>
        <Inline gap={2} wrap>
          <Button label="Save" />
          <Button label="Preview" variant="soft" />
          <Button label="Cancel" variant="ghost" />
        </Inline>
      </Stack>
    </PairingSample>
  )
}
