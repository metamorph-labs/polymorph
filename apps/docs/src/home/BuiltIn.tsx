import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  FormField,
  Grid,
  Inline,
  Input,
  Link,
  Progress,
  SegmentedControl,
  Slider,
  Stack,
  Switch,
  Text,
} from '@polymorph/react-ui'
import { useMemo, useState } from 'react'
import { COUNTS } from 'virtual:polymorph-docs/counts'

import { Stage } from '../harness/Stage'
import { DENSITIES, DEPTHS, derive, GEOMETRIES, OWN_LOOK, STARTING, type Decisions } from './look'

/**
 * The parts are built already, and how they look is the reader's to decide. The page shows both
 * at once: a few of a look's decisions on one side, and real components that redraw as each one
 * changes on the other. The look is derived on the page by the engine that derives a product's.
 */

type Mode = 'light' | 'dark'

const title = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: title(value) }))

/** A small screen made of built-in components, with nothing styled by hand. */
function Specimen() {
  return (
    <Stack gap={4}>
      <Card title="Invite your team" headingLevel={3}>
        <Stack gap={4}>
          <Inline gap={2} wrap>
            <Avatar.Group label="Already here" max={3}>
              <Avatar name="Maya Okafor" />
              <Avatar name="Leo Hart" />
              <Avatar name="Ines Duarte" />
            </Avatar.Group>
            <Badge tone="success">3 active</Badge>
            <Badge variant="outline">2 invited</Badge>
          </Inline>
          <FormField label="Email">
            <Input type="email" placeholder="name@company.com" />
          </FormField>
          <FormField label="Role">
            <SegmentedControl
              label="Role"
              defaultValue="member"
              options={[
                { value: 'member', label: 'Member' },
                { value: 'admin', label: 'Admin' },
                { value: 'guest', label: 'Guest' },
              ]}
            />
          </FormField>
          <Switch label="Send a welcome email" defaultChecked />
          <Checkbox label="Add to every project" />
          <Progress label="Seats used" value={60} />
          <Inline gap={2} justify="end">
            <Button variant="outline" tone="neutral" label="Cancel" />
            <Button label="Send invite" />
          </Inline>
        </Stack>
      </Card>
    </Stack>
  )
}

export function BuiltIn() {
  const [decisions, setDecisions] = useState<Decisions>(STARTING)
  const [mode, setMode] = useState<Mode>('light')
  // The last look the engine accepted stays drawn while a later one is refused.
  const [drawn, setDrawn] = useState(() => derive(STARTING))
  const result = useMemo(() => derive(decisions), [decisions])
  if ('css' in result && result !== drawn) setDrawn(result)

  const decide = (next: Partial<Decisions>) => {
    setDecisions((current) => ({ ...current, ...next }))
  }

  return (
    <Stack gap={5}>
      <Grid columns={2} gap={5} align="start">
        <Card title="Your decisions" headingLevel={3}>
          <Stack gap={4}>
            <FormField label="Corners">
              <SegmentedControl
                label="Corners"
                options={options(GEOMETRIES)}
                value={decisions.geometry}
                onChange={(next) => {
                  decide({ geometry: next as Decisions['geometry'] })
                }}
              />
            </FormField>
            <FormField label="Depth">
              <SegmentedControl
                label="Depth"
                options={options(DEPTHS)}
                value={decisions.depth}
                onChange={(next) => {
                  decide({ depth: next as Decisions['depth'] })
                }}
              />
            </FormField>
            <FormField label="Density">
              <SegmentedControl
                label="Density"
                options={options(DENSITIES)}
                value={decisions.density}
                onChange={(next) => {
                  decide({ density: next as Decisions['density'] })
                }}
              />
            </FormField>
            <FormField label="Brand colour">
              <Slider
                min={0}
                max={359}
                value={decisions.hue}
                onChange={(next) => {
                  decide({ hue: next })
                }}
              />
            </FormField>
            <FormField label="Mode">
              <SegmentedControl
                label="Mode"
                options={options(['light', 'dark'])}
                value={mode}
                onChange={(next) => {
                  setMode(next as Mode)
                }}
              />
            </FormField>
            {'fault' in result ? <Text tone="secondary">{result.fault}</Text> : null}
          </Stack>
        </Card>
        <Stage
          system={OWN_LOOK}
          palette={OWN_LOOK}
          mode={mode}
          {...('css' in drawn ? { css: drawn.css } : {})}
        >
          <Specimen />
        </Stage>
      </Grid>
      <Inline gap={4} wrap>
        <Text tone="secondary">
          A look is a handful of decisions in two small files. Every component follows them, and one
          screen can still differ where it needs to.
        </Text>
        <Link variant="standalone" href="/components">
          {`Browse all ${COUNTS.components} components`}
        </Link>
        <Link variant="standalone" href="/guides/theming">
          How theming works
        </Link>
      </Inline>
    </Stack>
  )
}
