import type { PictureName } from '../art/pictures'

/** What the public pages say that is a list: the feature sections, the quotes, the questions. */

export interface Feature {
  id: string
  /** The short name, for navigation. */
  name: string
  title: string
  body: string
  points: string[]
  picture: PictureName
}

export const FEATURES: readonly Feature[] = [
  {
    id: 'invoices',
    name: 'Invoices',
    title: 'An invoice in the time it takes to describe the job',
    body: 'Pick the client, list what you did, press send. Fennel numbers it, adds the right tax for where you both are and keeps your details on it so you never retype an IBAN.',
    points: [
      'Numbered in order with no gaps, as the tax office expects',
      'VAT, reverse charge and sales tax worked out per line',
      'Quotes that turn into invoices, whole or in parts',
      'Recurring invoices for retainers',
    ],
    picture: 'invoice-editor',
  },
  {
    id: 'payments',
    name: 'Getting paid',
    title: 'A pay button on every invoice',
    body: 'Your client opens the email and pays by card or bank transfer, on their phone, without making an account. You see when they opened it and when they paid.',
    points: [
      'Card and bank transfer, in 28 currencies',
      'Money in your bank in two working days on Solo',
      'Part payments and deposits',
      'No monthly minimum and no fee on transfers',
    ],
    picture: 'pay-page',
  },
  {
    id: 'reminders',
    name: 'Reminders',
    title: 'The awkward email, sent for you',
    body: 'Three polite reminders go out around the due day, in words you have approved, and stop the moment the invoice is paid. Nobody has to write "just checking in" again.',
    points: [
      'Before, on and after the due day',
      'Reword them once, in your own voice',
      'Switch them off for the client who always pays on the 25th',
      'Late fees, where your country allows them',
    ],
    picture: 'reminders',
  },
  {
    id: 'time',
    name: 'Time',
    title: 'Hours that reach an invoice',
    body: 'Run a timer or fill in the week on Friday. Hours sit against a project until they are billed, and an hour nobody has billed for a month shows up on your dashboard.',
    points: [
      'A timer in the top bar that follows you',
      'Bill a project’s hours to an invoice in one step',
      'Expenses with a photo of the receipt',
      'A weekly view for the whole studio',
    ],
    picture: 'time',
  },
  {
    id: 'reports',
    name: 'Tax and reports',
    title: 'The quarter, added up',
    body: 'What you invoiced, what you were paid and the tax in each, ready on the first day of the next quarter. Your accountant gets a seat of their own, free, and stops emailing you for spreadsheets.',
    points: [
      'Quarterly tax summary as PDF and CSV',
      'Income by month and by client',
      'A free seat for your accountant',
      'Close a period so nothing in it changes',
    ],
    picture: 'tax-summary',
  },
]

export interface Quote {
  id: string
  text: string
  person: string
  role: string
  /** The story this quote comes from, when it has one. */
  story?: string
}

export const QUOTES: readonly Quote[] = [
  {
    id: 'marta',
    text: 'I used to write the reminder, delete it, write it again more politely, and then not send it. Now it just goes, and it sounds like me.',
    person: 'Marta Osei',
    role: 'Illustrator, Lisbon',
    story: 'osei-studio',
  },
  {
    id: 'tobias',
    text: 'We found eleven thousand euros of work we had done and never billed. That paid for Fennel for about thirty years.',
    person: 'Tobias Meier',
    role: 'Founder of Wren & Co, Berlin',
    story: 'wren-and-co',
  },
  {
    id: 'niamh',
    text: 'A band can love you and still not pay you. The deposit means we both turn up on the day.',
    person: 'Niamh Gallagher',
    role: 'Sound engineer, Dublin',
    story: 'harbour-sound',
  },
  {
    id: 'kofi',
    text: 'My accountant asked what I had changed. The answer was that she could finally read my invoices.',
    person: 'Kofi Asante',
    role: 'Translator, Rotterdam',
  },
  {
    id: 'helene',
    text: 'I sent my first invoice from the tram, eleven minutes after signing up. It was paid before I got home.',
    person: 'Hélène Marchetti',
    role: 'Photographer, Marseille',
  },
  {
    id: 'yusuf',
    text: 'It does one job. I have tried the ones that do forty, and I spent my evenings configuring them.',
    person: 'Yusuf Demir',
    role: 'Web developer, Hamburg',
  },
]

export interface Faq {
  id: string
  question: string
  answer: string
}

export const FAQS: readonly Faq[] = [
  {
    id: 'free',
    question: 'Is Starter really free, or is it a trial?',
    answer:
      'It is free for as long as you like: five invoices a month to three clients, with card and transfer payments. Nothing switches off after 14 days and we never ask for a card to start it.',
  },
  {
    id: 'card',
    question: 'Do I need a card to try a paid plan?',
    answer:
      'No. Solo and Studio start with 30 days at no charge and no card. On day 30 we ask whether you want to keep the plan; if you do nothing, the account moves to Starter and keeps all its data.',
  },
  {
    id: 'yearly',
    question: 'What do I save by paying yearly?',
    answer:
      'Two months. A year of Solo is €120 where twelve monthly payments are €144, and a year of Studio is €288 where monthly comes to €348. A yearly plan can be refunded in full for the first 30 days.',
  },
  {
    id: 'fees',
    question: 'Are there fees on top of the plan?',
    answer:
      'Only on card payments: 1.9% on Starter, 1.4% on Solo and 1.2% on Studio, with no fixed part. A bank transfer costs nothing. There is no setup fee, no payout fee and no charge per invoice.',
  },
  {
    id: 'switch',
    question: 'Can I change plan later?',
    answer:
      'At any time, from Account → Plan. Moving up starts at once and you pay for the days left in the period. Moving down takes effect when the period you paid for ends, and nothing is deleted.',
  },
  {
    id: 'seats',
    question: 'What counts as a seat?',
    answer:
      'A person who signs in. Solo has one. Studio has up to ten for the one price. Your accountant’s seat is free on both and is not counted.',
  },
  {
    id: 'legal',
    question: 'Are the invoices valid where I live?',
    answer:
      'Fennel writes invoices that meet the rules of the 27 EU countries, the United Kingdom, Norway and Switzerland: sequential numbers, your tax number, tax shown per rate. For anywhere else it gives you the fields and you decide what is needed.',
  },
  {
    id: 'move',
    question: 'Can I bring my old invoices?',
    answer:
      'Yes, from a CSV file. The import shows what it understood before it saves anything, keeps your old numbers and continues the run from the highest one. On Studio a person from our team does it with you.',
  },
  {
    id: 'cancel',
    question: 'What happens to my data if I leave?',
    answer:
      'You can export everything first: a CSV for each kind of record and a PDF of every invoice. A deleted account can be restored for 30 days, and after that it is gone, except the invoice records the law makes us keep for ten years.',
  },
  {
    id: 'made-up',
    question: 'Is Fennel a real product?',
    answer:
      'No. Fennel and Fennel Works are made up, and so is everyone quoted on this site. The site, the sign-up and the app behind it are a demonstration of the Polymorph design system, and nothing you type leaves your browser.',
  },
]

/** The numbers on the home page. */
export const NUMBERS: readonly { label: string; value: string; description: string }[] = [
  {
    label: 'Median time to be paid',
    value: '9 days',
    description: 'Across every invoice sent last quarter. The usual terms are 30.',
  },
  {
    label: 'Invoices paid on time',
    value: '91%',
    description: 'Where reminders are on. It is 68% where they are off.',
  },
  {
    label: 'People who invoice with Fennel',
    value: '31,400',
    description: 'In 34 countries, most of them working alone.',
  },
  {
    label: 'Time to a first invoice',
    value: '11 min',
    description: 'From making an account to pressing Send, at the median.',
  },
]

export const ANNOUNCEMENT = {
  id: 'client-page',
  text: 'New for Studio: a page for each client, with every invoice and a pay button on each.',
  action: 'Read the changelog',
}
