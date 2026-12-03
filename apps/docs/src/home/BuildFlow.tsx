import { Card, ChatMessage, Grid, List, Plan, type PlanStep } from '@polymorph/react-ui'

/**
 * The three parts of the page's promise, side by side: what a person asks for, what the agent
 * does with it, and what Polymorph holds true about the result. The agent's steps are the tools
 * it calls, in the order `docs/harnesses.md` describes.
 */

const STEPS: PlanStep[] = [
  {
    id: 'search',
    title: 'Looked up the components',
    description: 'Dashboard, Stat, List and Textarea already exist.',
    status: 'done',
  },
  {
    id: 'compose',
    title: 'Wrote the screen',
    description: 'Components and content. No CSS.',
    status: 'done',
  },
  {
    id: 'validate',
    title: 'Checked it and fixed one mistake',
    description: 'It reached for Modal. The checker pointed it to Dialog.',
    status: 'done',
  },
  {
    id: 'render',
    title: 'Drew it at phone and desktop width',
    description: 'No layout problems found.',
    status: 'done',
  },
]

export function BuildFlow() {
  return (
    <Grid columns={3} gap={4} align="start">
      <Card title="You direct" headingLevel={3}>
        <ChatMessage role="user" author="You">
          A support dashboard: this week’s numbers, who needs a reply, and a quick reply box. Calm,
          not corporate.
        </ChatMessage>
      </Card>
      <Card title="Your agent builds" headingLevel={3}>
        <Plan label="What the agent did" steps={STEPS} />
      </Card>
      <Card title="Polymorph keeps it right" headingLevel={3}>
        <List label="What is true of the result">
          <List.Item
            title="Only real components"
            description="Nothing invented, nothing restyled by hand."
          />
          <List.Item
            title="Readable and keyboard-ready"
            description="Contrast and keys are checked for every look."
          />
          <List.Item
            title="Yours to restyle"
            description="Change the look once and every screen follows."
          />
        </List>
      </Card>
    </Grid>
  )
}
