/**
 * The agent apps the Get started page walks a reader through, each as the few steps from
 * nothing to a chat working in an empty folder on their computer. The steps name the apps' own
 * menus and buttons, taken from each vendor's documentation, so they change when an app does:
 *
 * - Claude: code.claude.com/docs/en/desktop
 * - Cursor, which is now called Grok Build: docs.grok.com/build
 * - ChatGPT, whose desktop app holds Codex: learn.chatgpt.com/docs/app and /codex/quickstart
 * - Copilot in Visual Studio Code: code.visualstudio.com/docs/agents/agents-tutorial
 *
 * Every app runs the agent on the reader's own computer. A cloud agent (Claude Code on the web,
 * Codex in the cloud) works against a repository on GitHub, which a newcomer does not have.
 */

export interface AgentApp {
  value: string
  /** The tab's name: what a reader calls the app. */
  label: string
  /** The app's download page, and the link's words. */
  download: string
  downloadLabel: string
  /** The steps, in order, each one sentence. */
  steps: readonly string[]
  /** What a reader should know before they start: the plan it needs, how it asks, where the app shows. */
  note: string
}

export const AGENT_APPS: readonly AgentApp[] = [
  {
    value: 'claude',
    label: 'Claude',
    download: 'https://claude.ai/download',
    downloadLabel: 'Download Claude',
    steps: [
      'Download the Claude desktop app and sign in.',
      'Open the Code tab and click New. Under the message box, choose Local and pick a new, empty folder for your app.',
      'Paste the prompt and press Enter.',
    ],
    note: 'The Code tab needs a paid Claude plan. Claude asks before it runs a command, and shows your app in its Browser pane, beside the chat.',
  },
  {
    value: 'cursor',
    label: 'Cursor',
    download: 'https://cursor.com/downloads',
    downloadLabel: 'Download Grok Build',
    steps: [
      'Download Grok Build, the new name for Cursor, and sign in.',
      'Open a new, empty folder for your app.',
      'Press Cmd+I (Ctrl+I on Windows) to open the agent, paste the prompt and send it.',
    ],
    note: 'The free plan includes the agent, with limited use. It runs safe commands by itself and asks you about the rest.',
  },
  {
    value: 'chatgpt',
    label: 'ChatGPT',
    download: 'https://chatgpt.com/download',
    downloadLabel: 'Download ChatGPT',
    steps: [
      'Download the ChatGPT desktop app and sign in.',
      'Switch to Codex, and create a local project in a new, empty folder for your app.',
      'Start a new chat, paste the prompt and send it.',
    ],
    note: 'Codex, ChatGPT’s coding agent, comes with every ChatGPT plan, the free one too. It asks before it uses the internet, which setting up the app needs, and it can show your app in its built-in browser.',
  },
  {
    value: 'copilot',
    label: 'Copilot',
    download: 'https://code.visualstudio.com/download',
    downloadLabel: 'Download Visual Studio Code',
    steps: [
      'Download Visual Studio Code and sign in to GitHub Copilot.',
      'Click Open in Agents at the top of the window, pick a new, empty folder for your app, and choose Trust.',
      'Set the agent to Agent, paste the prompt and send it.',
    ],
    note: 'Copilot’s free plan includes the agent, with limited use. It asks before each command: choose Allow. Your app opens in the editor’s built-in browser.',
  },
]
