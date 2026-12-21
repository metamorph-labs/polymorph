import {
  CodeBlock,
  Collapsible,
  Grid,
  Heading,
  Link,
  List,
  PageHeader,
  Separator,
  Stack,
  Tabs,
  Text,
} from '@polymorph/react-ui'

import {
  AGENT_FILES,
  MCP_LIVE_TOOLS,
  MCP_READ_TOOLS,
  MCP_WRITE_TOOLS,
  REGISTRY_ACCESS,
} from '../reference/facts'
import {
  AGENT_SETUP,
  GUIDE,
  INIT_WRITES,
  MCP_CONFIG,
  needs,
  OWN_THE_CODE,
  QUICK_START,
  STARTER,
  RELEASE,
  TARGETS,
  THEME_STEPS,
  type Snippet,
} from '../reference/install'
import { Section, Step } from '../reference/Section'
import { DocsLayout } from '../harness/DocsLayout'
import { useMeta } from '../meta'
import { GuideNav, INSTALL_PAGE } from '../shell/GuideNav'

/**
 * The install reference, for a developer outside this repository: the quickest way to a running
 * app, then each framework and platform, then a theme of their own, then the tools for a coding
 * agent. A reader who is not a developer starts on the Get started page (`StartPage.tsx`).
 * The prose is for a person setting up an app. The agent's tools sit in a Collapsible, because a
 * person needs them only to look one up.
 *
 * Every command, package name and file comes from `src/reference/install.ts` and
 * `src/reference/facts.ts`, which read the registry and are held to their sources by tests.
 */

/** Where a reader gets Node.js, which the tools need at 24 or later (`packages/tools/package.json`). */
const NODE_DOWNLOAD = 'https://nodejs.org/en/download'

/** A command-line flag in prose, with a word joiner after its dashes so a line never breaks there. */
const FLAG = (name: string): string => `--\u2060${name}`

type ReadTool = (typeof MCP_READ_TOOLS)[number]
type WriteTool = (typeof MCP_WRITE_TOOLS)[number]
type LiveTool = (typeof MCP_LIVE_TOOLS)[number]

/**
 * What each MCP tool does, in a reader's words, from `docs/tooling.md`. Keyed by the server's own
 * tool names, so a tool the server adds is a type error here until it has a line.
 */
const TOOL_HELP: Record<ReadTool | WriteTool | LiveTool, string> = {
  search_components: 'Finds components by name, purpose or prop.',
  get_component: 'Everything about one component: its props, variants and states.',
  get_install_plan: 'Shows what polymorph add would copy, before it copies anything.',
  get_system_card: 'Every component and rule in one read. Agents start here.',
  get_theme_axes: 'The axes, systems, palettes and token names a theme is made of.',
  validate: 'Checks code or a screen spec against the lint rules and says how to fix each problem.',
  fix: 'Rewrites the problems that have exactly one right answer.',
  propose_theme: 'Turns a few words about a feel into a theme, and checks it.',
  render_screen:
    'Draws a screen at phone and desktop width and sends back the pictures, with any layout problems it found.',
  check_project:
    'Checks a Studio design project’s folder after an edit, and says where each problem is.',
  open_in_studio:
    'Makes a link that opens a theme, or a screen in its theme, in Studio, so a designer can see it and change it.',
  emit_screen: 'Writes a screen from its spec, for your framework, SwiftUI or Compose.',
  install: 'Copies components into your project, the way polymorph add does.',
  save_theme: 'Saves a theme that passed its checks as two JSON files.',
  fix_file: 'Applies the one-answer fixes to a file where it stands.',
  new_project: 'Starts an empty Studio design project in a folder, with your theme or a house one.',
  connect_studio:
    'Gives a code the designer types into Studio’s Connect an agent, so the agent can work in the project they have open.',
  get_studio_selection:
    'Reads what the designer has selected in Studio, and waits for it to change.',
  get_studio_project: 'Reads the project open in Studio, or the parts of it the agent asks for.',
  apply_in_studio:
    'Sends a change to Studio, which checks it and makes it one step the designer can undo.',
}

/** A numbered step: what to do on one side, what to copy on the other. */
function CopyStep({
  step,
  index,
  titled = true,
  level = 3,
}: {
  step: Snippet
  index?: number
  /** False when a heading above already names the step, so only its help is drawn. */
  titled?: boolean
  /** The step's heading level: 4 under a third-level heading, 3 under a section's own. */
  level?: 3 | 4
}) {
  return (
    <Grid columns={2} gap={5}>
      {titled ? (
        <Step
          level={level}
          title={index === undefined ? step.title : `${index + 1}. ${step.title}`}
          help={step.help}
        />
      ) : (
        <Text size="sm" tone="secondary">
          {step.help}
        </Text>
      )}
      <CodeBlock copyable label={step.title} language={step.language}>
        {step.code}
      </CodeBlock>
    </Grid>
  )
}

/** The tools as a list, so a phone reads each one whole. */
function ToolList({
  label,
  tools,
}: {
  label: string
  tools: readonly (ReadTool | WriteTool | LiveTool)[]
}) {
  return (
    <List label={label}>
      {tools.map((tool) => (
        <List.Item key={tool} title={tool} description={TOOL_HELP[tool]} />
      ))}
    </List>
  )
}

export function InstallPage() {
  useMeta({
    title: 'Install reference',
    description:
      'Start a new app with one command, or add Polymorph to the app you already have, in React, Vue, Svelte, Solid, Angular, plain HTML, iOS or Android.',
  })
  return (
    <DocsLayout navLabel="Guides" nav={<GuideNav current={INSTALL_PAGE.path} />}>
      <Stack gap={8}>
        <PageHeader
          title="Install reference"
          description={`Every way to set up a new app or add Polymorph to one you already have. Everything here installs the latest release, ${RELEASE}. New to Polymorph? The Get started page has a prompt your agent can follow.`}
          actions={
            <Link variant="button" buttonVariant="outline" tone="neutral" href={GUIDE}>
              Full setup guide
            </Link>
          }
        />

        <Section
          id="quick-start"
          title="The quickest way in"
          lede={`Run this to get a new app with the components, a theme and a first page, all set up. It’s a React app unless you add ${FLAG('framework')} vue, svelte, solid or angular. There’s nothing to download first.`}
        >
          <Grid columns={2} gap={6}>
            <Stack gap={3}>
              <CodeBlock copyable label="Quick start" language="bash">
                {QUICK_START}
              </CodeBlock>
              <Text size="sm" tone="secondary">
                You’ll need{' '}
                <Link href={NODE_DOWNLOAD} external>
                  Node.js
                </Link>{' '}
                24 or later.{' '}
                {`Installing from ${REGISTRY_ACCESS.host} instead of npm? Add --registry github, and have a token ready.`}
              </Text>
              <Heading level={3}>Or start with an app layout</Heading>
              <Text>
                {`Add ${FLAG('template')} app to get navigation, a list page and a settings page with a light and dark switch, all wired up and tested at phone and desktop sizes. It takes ${FLAG('framework')} too.`}
              </Text>
              <CodeBlock copyable label="Start from a frame" language="bash">
                {STARTER}
              </CodeBlock>
            </Stack>
            <Stack gap={3}>
              <Heading level={3}>What you get</Heading>
              <List label="What polymorph init writes">
                {INIT_WRITES.map((item) => (
                  <List.Item
                    key={item.file}
                    title={item.title}
                    description={item.description}
                    meta={item.file}
                  />
                ))}
              </List>
            </Stack>
          </Grid>
        </Section>

        <Separator />

        <Section
          id="frameworks"
          title="Pick your framework"
          lede="The same components and themes work in all of them. Start a new app, or follow the steps to add Polymorph to one you have."
        >
          <Tabs tabs={TARGETS.map((target) => ({ value: target.value, label: target.label }))}>
            {TARGETS.map((target) => (
              <Tabs.Content key={target.value} value={target.value}>
                <Stack gap={7}>
                  <Stack gap={2}>
                    <Text>{target.intro}</Text>
                    {target.floor === undefined ? null : (
                      <Text size="sm" tone="secondary">
                        {needs(target.floor)}
                      </Text>
                    )}
                  </Stack>
                  {target.create === undefined ? null : (
                    <Stack gap={5}>
                      <Heading level={3}>{target.create.title}</Heading>
                      <CopyStep step={target.create} titled={false} />
                    </Stack>
                  )}
                  <Stack gap={7}>
                    <Heading level={3}>
                      {target.addTitle ?? 'Add it to an app you already have'}
                    </Heading>
                    {target.add.map((step, index) => (
                      <CopyStep key={step.title} step={step} index={index} level={4} />
                    ))}
                  </Stack>
                  <Link variant="standalone" href={`${GUIDE}${target.anchor}`}>
                    {`Read the full ${target.label} guide`}
                  </Link>
                </Stack>
              </Tabs.Content>
            ))}
          </Tabs>
        </Section>

        <Separator />

        <Section
          id="own-the-code"
          title="Own the code instead"
          lede="Rather have the components’ code in your own project? polymorph add copies the ones you pick, styles and all, and you can change them however you like."
        >
          <CopyStep step={OWN_THE_CODE} />
        </Section>

        <Separator />

        <Section
          id="your-theme"
          title="Make it look like yours"
          lede="A theme is two small files. The system sets the shape of things, like corners, spacing, type and motion, and the palette sets the colours. Any system works with any palette. Already have a brand? Pin your exact colours in the palette and declare your own icons, and Polymorph keeps them just as you give them."
        >
          <Stack gap={6}>
            <CopyStep index={0} step={THEME_STEPS[0]!} />
            <CopyStep index={1} step={THEME_STEPS[1]!} />
            <Text tone="secondary">
              Not sure where to start? Copy a look from the{' '}
              <Link href="/systems">systems page</Link> and change what you like, or describe the
              feel you want and let your agent draft one.
            </Text>
          </Stack>
        </Section>

        <Separator />

        <Section
          id="agents"
          title="Build with your coding agent"
          lede="Polymorph works with Claude Code, Codex, Cursor and other coding agents. Your agent can look up the right component, check its own work and see what it built."
        >
          <Stack gap={7}>
            <Stack gap={6}>
              <CopyStep step={AGENT_SETUP[0]!} />
              <CopyStep step={AGENT_SETUP[1]!} />
            </Stack>
            <Grid columns={2} gap={6}>
              <Step
                title="Using another agent?"
                help="Add this to its MCP settings and start it in your app’s folder. A new app already has it, in .mcp.json."
              >
                <CodeBlock copyable label="MCP server config" language="json">
                  {MCP_CONFIG}
                </CodeBlock>
              </Step>
              <Step
                title="Docs your agent can read"
                help="Plain-text versions of the docs, made for agents to read."
              >
                <Stack gap={4}>
                  <Stack gap={1}>
                    <Link variant="standalone" href={AGENT_FILES.index} external>
                      {AGENT_FILES.index}
                    </Link>
                    <Text size="sm" tone="secondary">
                      Start here: a short introduction and the rules.
                    </Text>
                  </Stack>
                  <Stack gap={1}>
                    <Link variant="standalone" href={AGENT_FILES.card} external>
                      {AGENT_FILES.card}
                    </Link>
                    <Text size="sm" tone="secondary">
                      Every component and its options, in one file.
                    </Text>
                  </Stack>
                  <Stack gap={1}>
                    <Link variant="standalone" href={AGENT_FILES.full} external>
                      {AGENT_FILES.full}
                    </Link>
                    <Text size="sm" tone="secondary">
                      All of that, plus the rules in full.
                    </Text>
                  </Stack>
                </Stack>
              </Step>
            </Grid>
            <Collapsible label="See every tool your agent gets">
              <Grid columns={2} gap={6}>
                <Stack gap={3}>
                  <Heading level={3}>Looking things up</Heading>
                  <ToolList label="Tools that only read" tools={MCP_READ_TOOLS} />
                </Stack>
                <Stack gap={3}>
                  <Heading level={3}>Making changes</Heading>
                  <Text size="sm" tone="secondary">
                    Each one checks first, and changes nothing if the check fails.
                  </Text>
                  <ToolList label="Tools that write to your project" tools={MCP_WRITE_TOOLS} />
                </Stack>
                <Stack gap={3}>
                  <Heading level={3}>Working with a designer in Studio</Heading>
                  <Text size="sm" tone="secondary">
                    Nothing changes until the designer types the agent’s code in Studio, and every
                    change is a step they can undo.
                  </Text>
                  <ToolList label="Tools that work in Studio" tools={MCP_LIVE_TOOLS} />
                </Stack>
              </Grid>
            </Collapsible>
          </Stack>
        </Section>
      </Stack>
    </DocsLayout>
  )
}
