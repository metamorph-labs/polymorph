/**
 * The changelog. Each entry is dated a number of days before today, so the page is always
 * current. Bodies are Markdown.
 */

export type ChangeKind = 'new' | 'improved' | 'fixed'

export interface Change {
  id: string
  daysAgo: number
  title: string
  kinds: ChangeKind[]
  body: string
}

export const CHANGES: readonly Change[] = [
  {
    id: 'client-page',
    daysAgo: 4,
    title: 'One page for each client',
    kinds: ['new'],
    body: `Studio accounts can now give each client a page of their own: every invoice you have sent them, what is paid, what is open, and a pay button on each.

- The address is long and unguessable, and you can replace it at any time.
- The page sets no cookie and asks for no sign-in.
- Find it on the client, under **Share**.`,
  },
  {
    id: 'reminder-preview',
    daysAgo: 11,
    title: 'Read a reminder before it goes',
    kinds: ['improved'],
    body: `Each invoice now shows its reminder schedule with the exact words of the next email. Press **Skip this one** to hold a single reminder back without switching them off.`,
  },
  {
    id: 'rounding',
    daysAgo: 11,
    title: 'VAT rounds per line where the law says so',
    kinds: ['fixed'],
    body: `Invoices issued from Italy and Spain rounded VAT on the total. Both countries require it per line. Totals on existing invoices are unchanged; new ones round correctly. Thank you to Daniela, who spotted a cent.`,
  },
  {
    id: 'part-payments',
    daysAgo: 19,
    title: 'Part payments',
    kinds: ['new'],
    body: `A client can now pay part of an invoice, and you can record a part payment made another way. The invoice shows what has come in and what is still owed, and reminders mention only the rest.`,
  },
  {
    id: 'faster-list',
    daysAgo: 26,
    title: 'The invoice list opens in a third of the time',
    kinds: ['improved'],
    body: `Accounts with several thousand invoices waited two or three seconds for the list. It now opens in under one, and filters apply as you type.`,
  },
  {
    id: 'timer-menu',
    daysAgo: 34,
    title: 'Start the timer from anywhere',
    kinds: ['new', 'improved'],
    body: `The timer has moved into the top bar, so it follows you between pages. Press \`T\` to start or stop it. The running time shows in the browser tab.`,
  },
  {
    id: 'pdf-fonts',
    daysAgo: 34,
    title: 'PDFs keep their accents',
    kinds: ['fixed'],
    body: `Names with characters such as ő, ł and ș were drawn with a fallback font in the PDF. They now use the same typeface as the rest of the invoice.`,
  },
  {
    id: 'terms-update',
    daysAgo: 41,
    title: 'Terms and privacy policy, rewritten',
    kinds: ['improved'],
    body: `Both documents are shorter, and each section now opens with one sentence that says what it means. Nothing you are entitled to has been removed. The one change of substance: a yearly plan can now be refunded in full for 30 days, where it was 14.`,
  },
  {
    id: 'quotes-deposit',
    daysAgo: 52,
    title: 'Deposits from a quote',
    kinds: ['new'],
    body: `An accepted quote can be invoiced in parts. Choose **Invoice part**, give a percentage or an amount, and the rest stays on the quote until you bill it.`,
  },
  {
    id: 'csv-import',
    daysAgo: 63,
    title: 'Import shows you what it understood',
    kinds: ['improved'],
    body: `Before anything is saved, an import now lists the clients and invoices it found and every row it could not read, with the reason. An import can be undone for seven days.`,
  },
  {
    id: 'late-fee',
    daysAgo: 78,
    title: 'Late fees',
    kinds: ['new'],
    body: `Add a late fee, a percentage or a fixed amount, that applies a set number of days after the due day. The client is told when the invoice is sent and again in the last reminder.`,
  },
  {
    id: 'safari-date',
    daysAgo: 78,
    title: 'Due day off by one in Safari',
    kinds: ['fixed'],
    body: `For accounts west of Greenwich, Safari showed the due day one day early in the invoice editor. The stored date was right and so were the emails; only the editor was wrong.`,
  },
  {
    id: 'accountant-seat',
    daysAgo: 96,
    title: 'A free seat for your accountant',
    kinds: ['new'],
    body: `Solo and Studio accounts can invite one accountant at no cost. They see everything, export what they need and can close a tax period so that nothing in it changes afterwards.`,
  },
  {
    id: 'currencies-28',
    daysAgo: 121,
    title: 'Six more currencies',
    kinds: ['improved'],
    body: `You can now invoice in Czech koruna, Hungarian forint, Romanian leu, Bulgarian lev, Icelandic króna and Turkish lira. That makes 28.`,
  },
  {
    id: 'dark',
    daysAgo: 150,
    title: 'A dark mode that follows your device',
    kinds: ['new'],
    body: `Fennel now has a dark mode. It follows your device unless you choose otherwise under **Account → Appearance**. Invoices your clients see stay light, because paper is.`,
  },
  {
    id: 'reminders-launch',
    daysAgo: 188,
    title: 'Automatic reminders',
    kinds: ['new'],
    body: `Three reminders for every invoice: before the due day, on it and a week after. Reword them once and they go out in your voice. They stop the moment an invoice is paid.`,
  },
]

export const PAGE_SIZE = 5
