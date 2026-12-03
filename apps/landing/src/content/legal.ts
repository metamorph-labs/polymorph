/**
 * The two legal documents, as sections a table of contents can point at. Each body is Markdown.
 * Fennel is made up, so these bind nobody. They are written at the length and in the order a
 * real small company's are.
 */

export interface Section {
  id: string
  title: string
  body: string
}

export interface LegalDoc {
  title: string
  /** Days before today the document last changed. */
  updatedDaysAgo: number
  summary: string
  sections: Section[]
}

export const TERMS: LegalDoc = {
  title: 'Terms of service',
  updatedDaysAgo: 41,
  summary:
    'The agreement between you and Fennel Works. We have kept it short enough to read in ten minutes, and each section opens with what it means in one sentence.',
  sections: [
    {
      id: 'agreement',
      title: '1. The agreement',
      body: `**In short: using Fennel means you agree to this page.**

These terms are a contract between you and Fennel Works Lda ("Fennel", "we"). They cover the website, the web app, the phone apps and the client pages your customers see. If you use Fennel for a company, you agree for that company and confirm that you may.

We may change these terms. When a change takes something away from you or adds a duty, we email the account owner at least 30 days before it applies, and the changelog says so on the day. If you do not accept a change you may close the account before it applies and we refund the unused part of anything you have paid for ahead.`,
    },
    {
      id: 'account',
      title: '2. Your account',
      body: `**In short: one person per seat, real details, and tell us if someone else gets in.**

You need an account to send an invoice. You must be at least 18 and able to enter a contract where you live. Give us a working email address, because that is where we send receipts and notices.

Each seat belongs to one person. Sharing a sign-in between people is not allowed, mainly because the activity log then stops telling you who did what. An accountant's seat is free on every paid plan.

Keep your password to yourself. If you think someone else has used your account, change the password and write to security@fennel.example. We will never ask for your password by email or phone.`,
    },
    {
      id: 'plans',
      title: '3. Plans, prices and payment',
      body: `**In short: Starter is free, paid plans bill ahead, and you can leave at any time.**

Starter costs nothing and has no time limit. Solo and Studio are paid ahead, by the month or by the year, in euros, from the day you start them. Prices on the pricing page include no tax; we add VAT where the law requires it and show it before you pay.

- **Upgrading** takes effect at once. You pay the difference for the days left in the period.
- **Downgrading** takes effect at the end of the period you have paid for. Nothing is deleted: features above the lower plan stop, and data they made stays readable.
- **Cancelling** a paid plan moves the account to Starter at the end of the period.
- **Refunds.** A yearly plan cancelled within 30 days of its first payment is refunded in full. After that we refund where the law requires it or where we got something wrong.

If a payment fails we try again three times over ten days and email you each time. After that the account moves to Starter until the payment goes through.

We may change a price. A new price applies from your next renewal, and never sooner than 60 days after we email you about it.`,
    },
    {
      id: 'payments',
      title: '4. Money your clients pay you',
      body: `**In short: a licensed partner moves the money, and we never hold it.**

When a client pays an invoice by card or transfer, the payment is handled by our payment partner, a licensed payment institution. Fennel is not a bank and does not hold your money at any point. The partner pays out to your bank account on the schedule your plan gives.

The card fee on the pricing page is what the partner and we keep of a card payment. A bank transfer has no fee. A refund you give a client returns the fee to you, less the card network's own charge, which we cannot recover.

A chargeback is a dispute between you and your client's bank. We pass on what the bank asks for and give you the invoice's history as evidence. If the bank decides against you, the amount and the bank's fee are taken from your next payout.`,
    },
    {
      id: 'content',
      title: '5. What you put in',
      body: `**In short: your data is yours, and we use it only to run the service for you.**

Your invoices, clients, timesheets, receipts and logo belong to you. You give us permission to store, copy and show them only as far as running Fennel for you needs: sending an invoice you pressed Send on, showing a client the page you shared, backing the data up.

You are responsible for what you send. An invoice must be for work or goods you actually supplied, to someone who agreed to receive them. You confirm that you have the right to store your clients' contact details and to email them.

You can export everything at any time, as CSV and PDF, from the Data section of the account.`,
    },
    {
      id: 'acceptable-use',
      title: '6. What is not allowed',
      body: `**In short: no fraud, no spam, no breaking in.**

You may not use Fennel to:

- invoice for something illegal where you or your client are, or send an invoice to someone who owes you nothing;
- send bulk email that is not an invoice, a quote, a reminder or a receipt;
- collect payment for another business that has not got an account of its own;
- probe, scan or load-test the service without our written agreement, or get around a plan's limits;
- copy the service, or build a competing one from it.

We may suspend an account that does any of these. Where we can, we tell you first and give you two working days to answer. Where money is at risk for someone else, we suspend first and write to you at once.`,
    },
    {
      id: 'availability',
      title: '7. Availability and support',
      body: `**In short: we aim to be up all the time and say plainly when we are not.**

We work to keep Fennel available around the clock. Planned maintenance happens on Sunday mornings, Lisbon time, and is announced three days ahead on the status page. The Studio plan carries an uptime promise of 99.9% a month; if we miss it, that month's fee is credited to you on request.

Support answers by email in the time your plan gives, on working days in Portugal. We do not give tax or legal advice. The tax summary is arithmetic over what you entered, and your accountant decides what goes on a return.`,
    },
    {
      id: 'ending',
      title: '8. Closing an account',
      body: `**In short: you can leave whenever you like, and we keep what the law makes us keep.**

You may delete your account from the Data section at any time. Deleting is permanent after 30 days: for those 30 days you can write to us and have it back.

We may close an account that has broken section 6, or a Starter account nobody has signed in to for 24 months, after two emails a month apart.

After an account closes we delete its data within 90 days, except invoices and payment records, which Portuguese law requires us to keep for ten years. Those are locked away from everything but a lawful request.`,
    },
    {
      id: 'liability',
      title: '9. What we are liable for',
      body: `**In short: we answer for our own mistakes, up to what you paid us in a year.**

We supply Fennel with reasonable skill and care. We do not promise that it is free of faults or that it suits a purpose you have not told us about.

If we break these terms and you lose money because of it, we are liable for losses that were a foreseeable result, up to the amount you paid us in the 12 months before the loss, or 100 euros if you paid nothing. We are not liable for lost profit, lost business, or for a client who does not pay you.

Nothing here limits liability for death or injury caused by negligence, for fraud, or for anything else the law does not allow to be limited. If you are a consumer, you keep every right your country's law gives you.`,
    },
    {
      id: 'law',
      title: '10. Law and disputes',
      body: `**In short: Portuguese law, and talk to us first.**

These terms are governed by the law of Portugal. If you are a consumer living in another EU country, you also keep the protection of the mandatory rules of that country.

If something has gone wrong, write to hello@fennel.example and a person will answer within two working days. If we cannot settle it between us within 30 days, either of us may take it to the courts of Lisbon, or, if you are a consumer, the courts where you live.`,
    },
    {
      id: 'contact',
      title: '11. How to reach us',
      body: `Fennel Works Lda, Rua do Funcho 12, 1100-204 Lisboa, Portugal. Email: hello@fennel.example.

Fennel Works is a made-up company and this address does not exist. The document is part of a demonstration of the Polymorph design system.`,
    },
  ],
}

export const PRIVACY: LegalDoc = {
  title: 'Privacy policy',
  updatedDaysAgo: 41,
  summary:
    'What we collect, why, who else sees it and how long we keep it. We sell nothing, show no adverts and run no trackers from other companies.',
  sections: [
    {
      id: 'who',
      title: '1. Who is responsible',
      body: `Fennel Works Lda, Rua do Funcho 12, Lisboa, is the controller of the data about **you**, the account holder. For the data about **your clients** that you put into Fennel, you are the controller and we are your processor: we handle it only on your instructions, under the data processing agreement that forms part of the terms.

Our data protection contact is privacy@fennel.example.`,
    },
    {
      id: 'collect',
      title: '2. What we collect',
      body: `**From you directly**

- *Account details:* your name, email address, a salted hash of your password, your business's name, country and tax number.
- *What you make:* invoices, quotes, clients, timesheets, expenses, receipts you photograph, your logo.
- *Billing:* your plan and its receipts. Card numbers go to our payment partner and never reach our servers.
- *What you write to us:* support emails and the contact form.

**As you use the service**

- *A log of actions:* who sent, edited or deleted what, and when. It is the activity log you see in the app.
- *Technical records:* the IP address, browser and time of each request, kept for 30 days to find faults and stop abuse.
- *One cookie,* which keeps you signed in. There is no other cookie, and so no cookie banner.

**From others**

- If you sign in with a provider, it tells us your name, email address and that the address is confirmed. Nothing else.
- Our payment partner tells us whether a payment succeeded.`,
    },
    {
      id: 'why',
      title: '3. Why we use it',
      body: `| What we do | The legal ground |
| --- | --- |
| Run your account, send your invoices, take payments | Our contract with you |
| Keep invoices and payment records for ten years | A legal duty under Portuguese tax law |
| Find faults, stop abuse, keep the service secure | Our legitimate interest in a service that works |
| Email you about changes to the service or the terms | Our contract with you |
| Email you the monthly product letter | Your consent, withdrawn with one click |

We do not build a profile of you, we make no decision about you by automated means, and we do not use what you put in to train a model.`,
    },
    {
      id: 'share',
      title: '4. Who else sees it',
      body: `We use five companies to run Fennel. Each sees only what its job needs, under a contract that binds it to the same rules as us.

- **Hosting**, in Frankfurt and Dublin: everything, encrypted.
- **Payments**: the amount, your payout account, your client's card details.
- **Email delivery**: the invoices and reminders you send, and our emails to you.
- **Support desk**: what you write to support.
- **Error tracking**: technical records of a fault, with names and amounts removed.

The current list, with each company's name and country, is in the help centre under "Who processes your data". We tell account owners 30 days before adding one.

We give data to an authority only on a lawful request, and we tell you unless the law forbids it. We have never sold data and will not.`,
    },
    {
      id: 'where',
      title: '5. Where it is kept',
      body: `Your data is stored in the European Union. Two of the companies above have staff outside the EU who may see data when fixing a fault; those transfers are covered by the European Commission's standard contractual clauses.

Data is encrypted in transit and at rest. Backups are taken every hour, kept for 35 days and tested each month by restoring one.`,
    },
    {
      id: 'how-long',
      title: '6. How long we keep it',
      body: `- **While the account is open:** everything you put in.
- **After you delete the account:** 30 days in which you can have it back, then deletion within a further 60 days.
- **Invoices and payment records:** ten years from the end of the year they belong to, as the law requires, locked away from every other use.
- **Technical records:** 30 days.
- **Support emails:** three years.`,
    },
    {
      id: 'rights',
      title: '7. Your rights',
      body: `You may ask us to:

- show you the data we hold about you, and give you a copy you can take elsewhere;
- correct what is wrong;
- delete it, where the law does not make us keep it;
- stop or limit a use you object to;
- stop the product letter, with the link in every one.

Most of this you can do yourself: the Data section of the account exports everything and deletes the account. For the rest, write to privacy@fennel.example and we answer within 30 days, at no charge.

If you think we have handled your data wrongly, you may complain to the Comissão Nacional de Proteção de Dados in Portugal or to the authority where you live. We would like the chance to put it right first.`,
    },
    {
      id: 'clients',
      title: '8. Your clients',
      body: `A client who receives an invoice from you has rights over the data you hold about them. If a client writes to us, we pass the request to you and help you answer it. A client page sets no cookie and records only that the invoice was opened, which is what the "opened" mark on an invoice shows you.`,
    },
    {
      id: 'changes',
      title: '9. Changes to this policy',
      body: `When this policy changes we update the date at the top and note it in the changelog. When a change affects what we do with your data, we email account owners 30 days before it applies.

Fennel Works is a made-up company. This policy is part of a demonstration of the Polymorph design system, and the app stores what you type only in this browser.`,
    },
  ],
}
