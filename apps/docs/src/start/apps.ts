/**
 * The agent apps the Get started page walks a reader through: how to open a chat in an empty
 * folder, and a prompt that has the agent add Polymorph to the app. The steps name the apps' own
 * menus and buttons, taken from each vendor's documentation, so they change when an app does:
 *
 * - Claude: code.claude.com/docs/en/desktop
 * - Cursor, which is now called Grok Build, as cursor.com says: docs.grok.com/build
 * - ChatGPT, whose desktop app holds Codex: learn.chatgpt.com/docs/app and /codex/quickstart
 * - Copilot in Visual Studio Code: code.visualstudio.com/docs/agents/agents-tutorial
 *
 * Claude Code and Codex install Polymorph's plugin from this repository's marketplaces. The setup
 * prompt names each CLI's commands, and the same commands through `npx` for an agent whose shell
 * has no CLI, as Claude's desktop app and ChatGPT's may not. Cursor and Copilot have no Polymorph
 * plugin, so their prompt adds the MCP server the plugin carries. Every app runs the agent on the
 * reader's own computer: a cloud agent works against a repository on GitHub, which a newcomer
 * does not have.
 */

/** The MCP server's command, read-only as in the plugin. */
const SERVER = 'npx -y @metamorph-labs/polymorph@latest mcp --read-only'

export interface AgentApp {
  value: string
  /** The tab's name: what a reader calls the app. */
  label: string
  /** How to open a chat working in a new, empty folder, in one or two sentences. */
  open: string
  /** The prompt that has the agent add Polymorph to the app. */
  setup: string
  /** What to do once the agent has added it. */
  after: string
  /** What a reader should know: the plan it needs, how it asks, where the app shows. */
  note: string
}

export const AGENT_APPS: readonly AgentApp[] = [
  {
    value: 'claude',
    label: 'Claude',
    open: 'In the Claude desktop app, open the Code tab and click New. Under the message box, choose Local and pick a new, empty folder for your app.',
    setup: `Add the Polymorph plugin to Claude Code for me by running these two commands:
claude plugin marketplace add metamorph-labs/polymorph
claude plugin install polymorph@metamorph-labs
If the claude command isn't found, use npx -y @anthropic-ai/claude-code in its place.`,
    after: 'Then start a new session in the same folder, so the plugin loads.',
    note: 'The Code tab needs a paid Claude plan. Claude asks before it runs a command, and shows your app in its Browser pane, beside the chat.',
  },
  {
    value: 'cursor',
    label: 'Cursor',
    open: 'In Grok Build, the new name for Cursor, open a new, empty folder for your app. Press Cmd+I (Ctrl+I on Windows) to open the agent.',
    setup: `Add the Polymorph MCP server to my global MCP settings: a server named polymorph that runs this command. Keep any servers already there.
${SERVER}`,
    after: 'Then start a new chat, so the server loads.',
    note: 'The free plan includes the agent, with limited use. It runs safe commands by itself and asks you about the rest.',
  },
  {
    value: 'chatgpt',
    label: 'ChatGPT',
    open: 'In the ChatGPT desktop app, switch to Codex and create a local project in a new, empty folder for your app. Then start a new chat.',
    setup: `Add the Polymorph plugin to Codex for me by running these two commands:
codex plugin marketplace add metamorph-labs/polymorph
codex plugin add polymorph@metamorph-labs
If the codex command isn't found, use npx -y @openai/codex in its place.`,
    after: 'Then start a new chat in the same project, so the plugin loads.',
    note: 'Codex, ChatGPT’s coding agent, comes with every ChatGPT plan, the free one too. It asks before it uses the internet, which setting up needs, and it can show your app in its built-in browser.',
  },
  {
    value: 'copilot',
    label: 'Copilot',
    open: 'In Visual Studio Code, signed in to GitHub Copilot, click Open in Agents at the top of the window, pick a new, empty folder for your app and choose Trust. Set the agent to Agent.',
    setup: `Add the Polymorph MCP server to my Visual Studio Code user settings: a server named polymorph that runs this command. If you can't, tell me how to add it with "MCP: Add Server".
${SERVER}`,
    after: 'Then start a new chat, so the server loads.',
    note: 'Copilot’s free plan includes the agent, with limited use. It asks before each command: choose Allow. Your app opens in the editor’s built-in browser.',
  },
]
