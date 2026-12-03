import { countText } from '../format'

/** Every word the public site's frame and pages write. The long content is in `content/`. */

export const PRODUCT = 'Fennel'
export const COMPANY = 'Fennel Works'

export const SITE = {
  skip: 'Skip to content',
  navigation: {
    label: 'Site',
    product: 'Product',
    resources: 'Resources',
    features: 'Features',
    pricing: 'Pricing',
    customers: 'Customers',
    changelog: 'Changelog',
    help: 'Help',
    open: 'Open the menu',
    close: 'Close the menu',
    expand: 'Expand the menu',
    collapse: 'Collapse the menu',
  },
  account: {
    signIn: 'Sign in',
    start: 'Start free',
    open: 'Open Fennel',
    menu: (name: string) => `Account of ${name}`,
    dashboard: 'Dashboard',
    settings: 'Account',
    signOut: 'Sign out',
  },
  announcement: { dismiss: 'Close the announcement' },
  mode: { label: 'Colour mode', light: 'Light', dark: 'Dark', system: 'Device' },
  look: {
    label: 'Appearance',
    system: 'Design system',
    palette: 'Palette',
    mode: 'Colour mode',
    modes: { light: 'Light', dark: 'Dark', system: 'Device' },
  },
  footer: {
    label: 'Footer',
    tagline: 'Invoices that get paid, for people who work for themselves.',
    columns: {
      product: 'Product',
      company: 'Company',
      help: 'Help',
      legal: 'Legal',
    },
    links: {
      features: 'Features',
      pricing: 'Pricing',
      changelog: 'Changelog',
      customers: 'Customers',
      contact: 'Contact',
      help: 'Help centre',
      firstInvoice: 'Send your first invoice',
      shortcuts: 'Keyboard shortcuts',
      terms: 'Terms of service',
      privacy: 'Privacy policy',
      processors: 'Who processes your data',
    },
    madeUp:
      'Fennel and Fennel Works are made up, and so is everyone quoted here. This site is a demonstration of the Polymorph design system. Nothing you type leaves your browser.',
    rights: (year: number) => `© ${year} Fennel Works Lda, Lisboa. Not a real company.`,
  },
  toasts: { signedOut: 'You are signed out' },
  notFound: {
    title: 'There is nothing at this address',
    body: 'The page may have moved, or the link may have been mistyped. The home page and the help centre both still exist.',
    home: 'Go to the home page',
    help: 'Search the help centre',
  },
}

export const HOME = {
  title: 'Invoices that get paid',
  lede: 'Fennel writes the invoice, puts a pay button on it and sends the reminder you keep putting off. For freelancers and studios of up to ten.',
  start: 'Start free',
  pricing: 'See the prices',
  noCard: 'Free for five invoices a month. No card to start.',
  picture: {
    caption: 'The dashboard on a Monday morning. Press any picture on this page to see it larger.',
    label: 'Pictures of Fennel',
  },
  how: {
    title: 'What it does',
    lede: 'Four jobs that sit between finishing the work and having the money.',
    more: 'More about this',
  },
  numbers: {
    title: 'In numbers',
    note: 'Figures for the last full quarter. They are as made up as the rest of Fennel.',
  },
  quotes: {
    title: 'From people who use it',
    label: 'What customers say',
    previous: 'Previous quote',
    next: 'Next quote',
    story: 'Read the story',
  },
  close: {
    title: 'Send one invoice and see',
    body: 'It takes about eleven minutes from here to a sent invoice. If it is not for you, there is nothing to cancel.',
    start: 'Make an account',
    talk: 'Ask us something first',
  },
}

export const FEATURES_PAGE = {
  title: 'Everything between the work and the money',
  lede: 'Five things Fennel does, each explained on this page. It does not do your bookkeeping, your payroll or your project plans, and that is on purpose.',
  toc: 'On this page',
  enlarge: (name: string) => `See larger: ${name}`,
  pictures: 'Pictures of Fennel',
  whatYouGet: 'What you get',
  plans: {
    all: 'On every plan',
    paid: 'On Solo and Studio',
  },
  shortcuts: {
    title: 'Made for the keyboard',
    body: 'Every list, form and menu in Fennel works without a mouse. A few keys are worth learning on the first day.',
    rows: [
      { keys: ['N'], does: 'New invoice' },
      { keys: ['G', 'I'], does: 'Go to invoices' },
      { keys: ['/'], does: 'Search the list you are on' },
      { keys: ['?'], does: 'Open the help centre' },
    ],
    all: 'All the shortcuts',
    then: 'then',
  },
  not: {
    title: 'What Fennel leaves to others',
    label: 'What Fennel does not do, and why',
    body: 'We would rather do one job well. Fennel has no double-entry ledger, no payroll, no stock and no project boards. It exports cleanly to the tools that do those, and your accountant has a free seat to take what they need.',
  },
  glossary: {
    reverseCharge: {
      term: 'reverse charge',
      title: 'Reverse charge',
      text: 'When you sell to a business in another EU country, the buyer accounts for the VAT, not you. The invoice shows no tax and says why.',
    },
  },
  taxNote: { before: 'Fennel applies the', after: 'on its own when both tax numbers are present.' },
  close: { title: 'See what it costs', action: 'Go to pricing', start: 'Start free' },
}

export const PRICING = {
  title: 'One price, and a free plan that stays free',
  lede: 'Pay by the month, or by the year and keep two months. Every paid plan starts with 30 days at no charge and asks for no card.',
  period: { label: 'Billing period', monthly: 'Monthly', yearly: 'Yearly' },
  saving: 'Two months free on yearly',
  perMonth: 'a month',
  free: 'Free',
  billedYearly: (amount: string) => `${amount} billed once a year`,
  billedMonthly: 'Billed each month',
  forever: 'For as long as you like',
  popular: 'Most chosen',
  plans: {
    free: {
      for: 'For the first few invoices, or a side job.',
      action: 'Start free',
      points: ['5 invoices a month', '3 clients', 'Card and transfer payments', 'Income reports'],
    },
    solo: {
      for: 'For one person who invoices for a living.',
      action: 'Try Solo for 30 days',
      points: [
        'Invoices and clients without limit',
        'Automatic reminders and late fees',
        'Recurring invoices, quotes with deposits',
        'Timer, expenses, tax summary',
        'A free seat for your accountant',
      ],
    },
    studio: {
      for: 'For a studio of up to ten.',
      action: 'Try Studio for 30 days',
      points: [
        'Everything in Solo',
        'Ten seats for one price',
        'Roles and approval before sending',
        'A page for each client',
        'Next-day payouts, support in four hours',
      ],
    },
  },
  compare: {
    title: 'Every feature, by plan',
    caption: 'What each plan includes',
    feature: 'Feature',
    included: 'Included',
    notIncluded: 'Not included',
    about: (feature: string) => `About: ${feature}`,
    show: 'Show the full comparison',
    lede: (count: number) =>
      `${countText(count)} rows in six groups. Press the mark beside a feature for what it means.`,
  },
  faq: { title: 'Questions people ask before paying', more: 'Something else?', contact: 'Ask us' },
}
