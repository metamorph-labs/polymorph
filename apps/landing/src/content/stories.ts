import type { PlanId } from '../data/types'

/** The customer stories. Every person and business in them is made up. */

export interface Story {
  slug: string
  business: string
  person: string
  role: string
  place: string
  trade: string
  plan: PlanId
  since: string
  title: string
  summary: string
  /** The numbers the story turns on. */
  results: { label: string; value: string; note: string }[]
  quote: string
  /** Markdown. */
  body: string
}

export const STORIES: readonly Story[] = [
  {
    slug: 'osei-studio',
    business: 'Osei Studio',
    person: 'Marta Osei',
    role: 'Illustrator',
    place: 'Lisbon',
    trade: 'Illustration',
    plan: 'solo',
    since: '2025',
    title: 'Marta stopped chasing, and got paid twelve days sooner',
    summary:
      'An illustrator with fourteen clients and one afternoon a month she used to lose to "just checking in" emails.',
    results: [
      { label: 'Days to be paid', value: '16', note: 'down from 28' },
      { label: 'Invoices paid late', value: '6%', note: 'down from 31%' },
      { label: 'Hours on admin a month', value: '1', note: 'down from 5' },
    ],
    quote:
      'I used to write the reminder, delete it, write it again more politely, and then not send it. Now it just goes, and it sounds like me.',
    body: `## Before

Marta draws book covers, packaging and the occasional mural. She had been freelance for six years and invoiced from a word-processor template, numbered by hand. Twice she sent two clients the same number.

The template was not the real problem. The real problem was the fourth week of every month. "I'd open the bank app, work out who hadn't paid, and feel sick about emailing them. These are people I like. I'd put it off, and then it was six weeks."

Nearly a third of her invoices were paid late. Not because her clients were difficult: because nobody had reminded them, and an invoice from a freelancer is easy to lose in a publisher's inbox.

## What changed

She moved to Fennel in an evening. Her fourteen clients came across from a spreadsheet, and her first invoice went out the next morning.

The thing she noticed first was small. "It told me when Rosalind opened the invoice. I'd always wondered whether they'd even seen it."

Then the reminders. Marta rewrote the three default emails in her own voice (the first one now opens "No rush at all") and switched them on for everyone but the museum, which pays on a fixed run on the 25th and does not need telling.

> I used to write the reminder, delete it, write it again more politely, and then not send it. Now it just goes, and it sounds like me.

## A year on

Her invoices are paid in sixteen days on average, where it was twenty-eight. Late ones fell from 31% to 6%, and the ones that are late are late by days, not months.

She uses the card button on small jobs and switches it off on the big ones, where the fee would be real money and the client pays by transfer anyway.

The afternoon a month is hers again. "I draw in it. Which is the job."`,
  },
  {
    slug: 'wren-and-co',
    business: 'Wren & Co',
    person: 'Tobias Meier',
    role: 'Founder',
    place: 'Berlin',
    trade: 'Brand design studio, six people',
    plan: 'studio',
    since: '2024',
    title: 'Six designers, one set of books, no Friday scramble',
    summary:
      'A studio that billed by the hour from six different spreadsheets, and found a tenth of its hours had never been invoiced.',
    results: [
      { label: 'Hours that reach an invoice', value: '99%', note: 'up from about 90%' },
      { label: 'Time to close a month', value: '40 min', note: 'down from a day' },
      { label: 'Invoices sent a month', value: '55', note: 'by six people' },
    ],
    quote:
      'We found eleven thousand euros of work we had done and never billed. That paid for Fennel for about thirty years.',
    body: `## Before

Wren & Co designs identities for restaurants, bakeries and small hotels. Six people, most projects billed by the hour against an estimate.

Each designer kept their own timesheet. On the last Friday of the month, Tobias collected six spreadsheets, worked out which hours belonged to which client, and wrote the invoices. It took most of a day, and he knew it was leaky. "If someone forgot to write down a Tuesday, that Tuesday was free."

## What changed

Everyone now runs the timer in Fennel, or fills in the week on Friday if they forgot. Hours sit against a project until they are billed, and an unbilled hour older than 30 days turns up on Tobias's dashboard.

When the studio imported its old timesheets to get started, Fennel matched them against old invoices. About a tenth of the hours over two years had never been billed.

> We found eleven thousand euros of work we had done and never billed. That paid for Fennel for about thirty years.

They did not chase the old hours. They did change how they work: an invoice is now drafted by whoever led the project, and Tobias approves it before it goes. Approval takes him a few minutes a day instead of one long Friday.

## What they would tell another studio

"Turn on approvals from the start," Tobias says. "Not because you don't trust people. Because the second pair of eyes catches the line someone forgot, and that line is money."

The studio's accountant has her own seat, which costs nothing. At the end of each quarter she exports the tax summary herself and no longer emails to ask for it.`,
  },
  {
    slug: 'harbour-sound',
    business: 'Harbour Sound',
    person: 'Niamh Gallagher',
    role: 'Sound engineer',
    place: 'Dublin',
    trade: 'Recording and mixing',
    plan: 'solo',
    since: '2025',
    title: 'Deposits up front, in three currencies',
    summary:
      'A sound engineer whose clients are bands in Ireland, Britain and the United States, and who was once left unpaid for a whole album.',
    results: [
      { label: 'Sessions with a deposit', value: '100%', note: 'up from none' },
      { label: 'Currencies invoiced', value: '3', note: 'EUR, GBP, USD' },
      { label: 'Unpaid sessions since', value: '0', note: 'in fourteen months' },
    ],
    quote:
      'A band can love you and still not pay you. The deposit means we both turn up on the day.',
    body: `## Before

Niamh records and mixes bands in a converted boathouse. Her clients are in three countries and most of them are four people who split everything, which means four people who each think one of the others has paid.

In 2024 she mixed an album for a band that broke up the week it was finished. Nobody paid. "It was eleven days of work. I had no deposit, no contract, just a nice email thread."

## What changed

Every session now starts with a quote. The band accepts it with one click, which is the contract, and Fennel invoices half at once. The session is not in her calendar until that half is paid.

Because the quote and both invoices are one thread, nobody argues about what was agreed. The second invoice goes out the day the mixes are delivered, and the reminders do the rest.

> A band can love you and still not pay you. The deposit means we both turn up on the day.

Her American clients are invoiced in dollars and her British ones in pounds. Fennel converts at the day's reference rate for her own reports, so her tax summary is in euros without a spreadsheet in between.

## Fourteen months on

Not one unpaid session. Two bands balked at the deposit and went elsewhere, and Niamh counts that as the system working.

She is still on the Solo plan and does not expect to leave it. "It's me and a boathouse. I don't need seats. I need the money to arrive."`,
  },
]

export const storyOf = (slug: string): Story | undefined =>
  STORIES.find((story) => story.slug === slug)
