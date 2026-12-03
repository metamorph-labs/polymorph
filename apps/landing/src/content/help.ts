import type { Section } from './legal'

/**
 * The help centre: articles in categories. Each article is sections of Markdown, so its page has
 * a table of contents, and its `body` for search is those sections joined.
 */

export interface HelpCategory {
  id: string
  name: string
  about: string
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  { id: 'start', name: 'Getting started', about: 'Your first invoice, your details, your team.' },
  { id: 'invoices', name: 'Invoices', about: 'Writing, sending, correcting.' },
  { id: 'payments', name: 'Getting paid', about: 'Cards, transfers, reminders, payouts.' },
  { id: 'account', name: 'Account and billing', about: 'Plans, receipts, sign-in.' },
  { id: 'data', name: 'Data and privacy', about: 'Exports, imports, who sees what.' },
]

export interface Article {
  slug: string
  category: string
  title: string
  summary: string
  /** Minutes to read. */
  minutes: number
  updatedDaysAgo: number
  sections: Section[]
  /** Fails to load once in a sitting, so the page's error state can be seen. */
  flaky?: boolean
}

const a = (
  slug: string,
  category: string,
  title: string,
  summary: string,
  minutes: number,
  updatedDaysAgo: number,
  sections: [string, string, string][],
  flaky = false,
): Article => ({
  slug,
  category,
  title,
  summary,
  minutes,
  updatedDaysAgo,
  sections: sections.map(([id, heading, body]) => ({ id, title: heading, body })),
  flaky,
})

export const ARTICLES: readonly Article[] = [
  a(
    'first-invoice',
    'start',
    'Send your first invoice',
    'From a blank page to a sent invoice in about three minutes.',
    3,
    12,
    [
      [
        'before',
        'Before you start',
        `You need two things: who the invoice is for, and what it is for. Your own details (name, address, tax number) come from **Account → Profile**, so fill those in once and every invoice carries them.`,
      ],
      [
        'write',
        'Write it',
        `1. Open **Invoices** and press **New invoice**.
2. Pick the client, or type a new name and Fennel adds them.
3. Add a line for each thing you are charging for: a description, a quantity and a rate. The amount is worked out for you.
4. Check the due day. It starts at your usual terms, 30 days unless you changed them.

The invoice is saved as a **draft** as you go. Nobody sees a draft but you.`,
      ],
      [
        'send',
        'Send it',
        `Press **Send invoice**. Your client gets an email with the amount, the due day and a button to pay. You get a copy.

The invoice now reads **Sent**. When the client opens it, you see that too.`,
      ],
      [
        'after',
        'What happens next',
        `If the client pays by card or transfer through the invoice, it turns **Paid** on its own. If they pay some other way, open the invoice and press **Mark as paid**.

On a paid plan, reminders go out for you. See *Set up automatic reminders*.`,
      ],
    ],
  ),
  a(
    'business-details',
    'start',
    'Add your business details',
    'What has to be on an invoice where you live, and where to put it.',
    2,
    48,
    [
      [
        'what',
        'What an invoice must say',
        `The rules differ by country, but nearly everywhere an invoice needs: your name or your business's, your address, your tax number if you have one, a number that does not repeat, the date, and what is being charged with any tax shown apart.

Fennel numbers invoices for you, in order, with no gaps. That is a legal requirement in most of the EU, and it is why a sent invoice cannot be deleted, only corrected with a credit note.`,
      ],
      [
        'where',
        'Where to put them',
        `Go to **Account → Profile**. The business name, country and currency are there. Changing the country changes which tax fields an invoice shows.`,
      ],
      [
        'logo',
        'Your logo and colours',
        `On a paid plan, upload a logo and pick one colour. They appear on the invoice, the email and the page your client pays on.`,
      ],
    ],
  ),
  a(
    'invite-team',
    'start',
    'Invite a teammate or your accountant',
    'Who can see what, and why the accountant seat costs nothing.',
    2,
    30,
    [
      [
        'invite',
        'Send an invitation',
        `Open **Account → Profile** and add an email address under **Team**. The person gets a link that is good for seven days.`,
      ],
      [
        'roles',
        'Roles',
        `| Role | Can do |
| --- | --- |
| Owner | Everything, including billing and deleting the account |
| Member | Write and send invoices, track time, add expenses |
| Read only | See everything, change nothing |
| Accountant | See everything, export, close a tax period |

Roles other than Owner need the Studio plan. The accountant seat is free on Solo and Studio and does not count towards your seats.`,
      ],
    ],
  ),
  a(
    'keyboard',
    'start',
    'Keyboard shortcuts',
    'Every key Fennel listens for, in one list.',
    1,
    9,
    [
      [
        'anywhere',
        'Anywhere in the app',
        `- \`N\` starts a new invoice.
- \`G\` then \`D\` goes to the dashboard.
- \`G\` then \`I\` goes to invoices.
- \`G\` then \`C\` goes to clients.
- \`/\` puts the cursor in the search field of the list you are on.
- \`?\` opens the help centre.

A key does nothing while you are typing in a field or while a menu or dialog is open.`,
      ],
      [
        'invoice',
        'On an invoice',
        `- \`E\` edits it.
- \`S\` sends a draft.
- \`P\` marks a sent invoice as paid.`,
      ],
    ],
  ),
  a(
    'recurring',
    'invoices',
    'Set up a recurring invoice',
    'For a retainer or a subscription: written once, sent on the day you choose.',
    3,
    20,
    [
      [
        'make',
        'Make one',
        `Open any invoice and choose **Repeat** from its menu. Pick how often (weekly, monthly, quarterly, yearly) and the day. Fennel writes the next one on that day with the same lines and a new number.`,
      ],
      [
        'review',
        'Send at once, or review first',
        `By default a recurring invoice is sent the moment it is written. If the amount changes from month to month, choose **Save as draft** instead: you get an email, adjust the lines and send it yourself.`,
      ],
      [
        'stop',
        'Pause or stop',
        `A recurring invoice shows a **Repeats** mark. Open it to pause it, change the day or stop it. Stopping does not touch invoices already sent.`,
      ],
    ],
  ),
  a(
    'credit-note',
    'invoices',
    'Correct an invoice you already sent',
    'Why you cannot edit a sent invoice, and what a credit note does instead.',
    3,
    64,
    [
      [
        'why',
        'Why a sent invoice is locked',
        `Once an invoice is sent, your client has a copy and so, in principle, does the tax office. Changing yours would leave the two disagreeing. So a sent invoice can be **reopened** only while nobody has paid it and only on the day it was sent.`,
      ],
      [
        'credit',
        'Issue a credit note',
        `After that, the fix is a credit note: a document that cancels all or part of an invoice.

1. Open the invoice and choose **Credit note**.
2. Keep every line to cancel the whole invoice, or remove the lines that were right.
3. Send it. The invoice now shows what was credited and what is still owed.

Then write a new invoice with the right figures, if one is needed.`,
      ],
    ],
  ),
  a(
    'currencies',
    'invoices',
    'Invoice in another currency',
    'How the exchange rate is chosen and what your reports show.',
    2,
    85,
    [
      [
        'choose',
        'Choose the currency',
        `On a paid plan, each client has a currency. An invoice for that client is written in it, and the client pays in it.`,
      ],
      [
        'rate',
        'The rate',
        `Your reports are in your own currency. Fennel converts at the European Central Bank's reference rate on the day the invoice was issued, and again on the day it was paid, and shows the difference as a gain or loss. You can type your own rate on any invoice.`,
      ],
    ],
  ),
  a(
    'quotes',
    'invoices',
    'Turn a quote into an invoice',
    'A quote your client can accept with one click.',
    2,
    110,
    [
      [
        'send',
        'Send a quote',
        `A quote is written like an invoice and sent the same way. Your client sees **Accept** and **Ask a question** where an invoice has a pay button.`,
      ],
      [
        'convert',
        'When it is accepted',
        `An accepted quote shows **Make invoice**. Press it and the lines are copied to a new draft. For a deposit, choose **Invoice part** and give a percentage; the rest stays on the quote for later.`,
      ],
    ],
  ),
  a(
    'reminders',
    'payments',
    'Set up automatic reminders',
    'Three polite emails, sent for you, that stop the moment you are paid.',
    3,
    15,
    [
      [
        'schedule',
        'The schedule',
        `On a paid plan every invoice gets three reminders unless you turn them off:

- three days **before** the due day, a heads-up;
- **on** the due day;
- seven days **after**, a nudge.

Each is a short, friendly email with the pay button. You can read and reword all three under **Account → Profile → Reminders**.`,
      ],
      [
        'off',
        'Turn them off for one client',
        `Some clients pay on a fixed run and a reminder only irritates. Open the client and switch **Reminders** off. It applies to every invoice for them.`,
      ],
      [
        'late-fee',
        'Late fees',
        `You can add a late fee, a percentage or a fixed amount, that applies a set number of days after the due day. The client is told when the invoice is sent and again in the last reminder. Check what your country allows: in the EU, business clients can be charged statutory interest; consumers usually cannot.`,
      ],
    ],
  ),
  a(
    'payouts',
    'payments',
    'When the money reaches your bank',
    'Payout times by plan, and what holds one up.',
    2,
    27,
    [
      [
        'times',
        'Payout times',
        `| Plan | Card payment reaches you in |
| --- | --- |
| Starter | 5 working days |
| Solo | 2 working days |
| Studio | The next working day |

A bank transfer goes straight from your client's bank to yours, so it takes as long as banks take: usually a day inside the euro area.`,
      ],
      [
        'held',
        'Why a payout is held',
        `Our payment partner checks the first payout to a new bank account and any payment far larger than your usual. A check takes one working day. You will see **In review** on the payment and get an email if they need a document.`,
      ],
    ],
  ),
  a(
    'card-fees',
    'payments',
    'Card fees, and how to avoid them',
    'What a card payment costs and when a transfer is the better ask.',
    2,
    52,
    [
      [
        'fee',
        'What it costs',
        `A card payment costs 1.9% on Starter, 1.4% on Solo and 1.2% on Studio. There is no fixed part and no monthly minimum. A bank transfer costs nothing.`,
      ],
      [
        'choose',
        'Choosing per invoice',
        `For a large invoice the fee adds up, so you can switch card payment off on any invoice and offer a transfer only. For small invoices a card is usually worth it: invoices with a card button are paid, on average, nine days sooner.`,
      ],
    ],
  ),
  a(
    'change-plan',
    'account',
    'Change or cancel your plan',
    'What happens to your data and your money when you move between plans.',
    2,
    8,
    [
      [
        'up',
        'Moving up',
        `Go to **Account → Plan** and choose the plan. It starts at once, and you pay only for the days left in the period you are in.`,
      ],
      [
        'down',
        'Moving down or cancelling',
        `A move down takes effect when the period you have paid for ends. Nothing is deleted. Features of the higher plan stop: recurring invoices pause, reminders stop going out, and on Starter you can write five invoices a month.`,
      ],
      [
        'refund',
        'Refunds',
        `A yearly plan cancelled within 30 days of its first payment is refunded in full, no questions. Write to hello@fennel.example.`,
      ],
    ],
  ),
  a(
    'sign-in-trouble',
    'account',
    'Trouble signing in',
    'A forgotten password, a code that did not arrive, a provider that changed.',
    2,
    19,
    [
      [
        'password',
        'You forgot the password',
        `On the sign-in page choose **Forgot password?**. We send a six-digit code to your address; type it and choose a new password. The code is good for fifteen minutes.`,
      ],
      [
        'code',
        'The code did not arrive',
        `Check the spam folder, then press **Send a new code**. Only the newest code works. If your company filters mail, ask them to allow fennel.example.`,
      ],
      [
        'provider',
        'You signed up with a provider',
        `An account made with **Continue with Google** has no password. Sign in the same way. To add a password, go to **Account → Security**.`,
      ],
    ],
  ),
  a(
    'import',
    'data',
    'Importing from a spreadsheet',
    'Bring your clients and past invoices with you.',
    4,
    33,
    [
      [
        'prepare',
        'Prepare the file',
        `Fennel reads CSV. One row per invoice line, with these columns: invoice number, date, client name, description, quantity, rate, tax rate, paid date. Only the first four are required.

Download the template from **Account → Data → Import** and paste your rows under its headings.`,
      ],
      [
        'run',
        'Run the import',
        `Upload the file. Fennel shows what it understood: how many clients, how many invoices, and any row it could not read, with the reason. Nothing is saved until you press **Import**.`,
      ],
      [
        'after',
        'Afterwards',
        `Imported invoices keep their own numbers and are marked **Imported**. New invoices continue from the highest number, so the run has no gap. An import can be undone for seven days.`,
      ],
    ],
    true,
  ),
  a(
    'export',
    'data',
    'Export everything',
    'Your data in files you can open anywhere.',
    1,
    70,
    [
      [
        'how',
        'How',
        `Go to **Account → Data** and press **Export**. You get a ZIP with a CSV for each kind of record and a PDF of every invoice. A large account takes a few minutes; we email you when it is ready.`,
      ],
      [
        'accountant',
        'For your accountant',
        `The tax summary has its own export, shaped the way accountants ask for it: one row per invoice, tax apart, paid date beside issued date.`,
      ],
    ],
  ),
  a(
    'processors',
    'data',
    'Who processes your data',
    'The companies we use to run Fennel, and what each one sees.',
    2,
    41,
    [
      [
        'list',
        'The list',
        `| Company | Job | Where |
| --- | --- | --- |
| Hollin Cloud | Hosting and backups | Frankfurt, Dublin |
| Paystile | Card payments and payouts | Amsterdam |
| Letterbox Lane | Sending email | Dublin |
| Deskhand | Support inbox | Berlin |
| Faultline | Error tracking | Stockholm |

All five are made up, as Fennel is.`,
      ],
      [
        'changes',
        'When the list changes',
        `Account owners are emailed 30 days before a company is added. You may object, and if we cannot meet the objection you may close the account with a refund of the unused period.`,
      ],
    ],
  ),
]

export const articleOf = (slug: string): Article | undefined =>
  ARTICLES.find((article) => article.slug === slug)

export const categoryOf = (id: string): HelpCategory | undefined =>
  HELP_CATEGORIES.find((category) => category.id === id)

/** An article's whole text, for search. */
export const bodyOf = (article: Article): string =>
  article.sections.map((section) => `${section.title}. ${section.body}`).join(' ')

/** The articles a visitor is most often looking for, on the help centre's first view. */
export const POPULAR = ['first-invoice', 'reminders', 'change-plan', 'sign-in-trouble'] as const
