#!/usr/bin/env node
// Writes Sorrel's bundled data from the web app's seed (`apps/mail/src/data`), so the phone and
// the web start from the same mail. The seed is built under a fixed clock for each persona, and
// every instant in it is written as minutes from that clock: the app adds them to the moment it
// starts, so the mail is as fresh on a phone as on the web. The out-of-office reply's dates and
// words follow the day of launch too, so the file keeps only the sentence that names who covers.
//
// Run from the repository's root: `node platforms/android/examples/sorrel/data/seed.mjs`.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createJiti } from 'jiti'

const ROOT = resolve(import.meta.dirname, '../../../../..')
const OUT = resolve(import.meta.dirname, '../core/src/main/resources/sorrel/data.json.txt')
const CLOCK = '2026-12-09T12:00:00.000Z'
const NOW = Date.parse(CLOCK)

const jiti = createJiti(import.meta.url)
const { buildSeed } = await jiti.import(resolve(ROOT, 'apps/mail/src/data/seed.ts'))

/** An ISO instant as whole minutes from the clock: negative in the past. */
const minutes = (instant) => Math.round((Date.parse(instant) - NOW) / 60_000)

const party = ({ name, email }) => ({ name, email })

const attachment = ({ id, name, kind, size, art, alt }) => ({
  id,
  name,
  kind,
  size,
  ...(art === undefined ? {} : { art, alt }),
})

function message(held) {
  return {
    id: held.id,
    from: party(held.from),
    to: held.to.map(party),
    cc: held.cc.map(party),
    at: minutes(held.at),
    body: held.body,
    ...(held.quoted === undefined
      ? {}
      : {
          quoted: {
            from: party(held.quoted.from),
            at: minutes(held.quoted.at),
            body: held.quoted.body,
          },
        }),
    attachments: held.attachments.map(attachment),
    read: held.read,
    state: held.state,
    ...(held.sendAt === undefined ? {} : { sendAt: minutes(held.sendAt) }),
  }
}

function conversation(held) {
  return {
    id: held.id,
    account: held.account,
    subject: held.subject,
    messages: held.messages.map(message),
    labels: held.labels,
    starred: held.starred,
    place: held.place,
    ...(held.snoozedUntil === undefined ? {} : { snoozedUntil: minutes(held.snoozedUntil) }),
    ...(held.fails === true ? { fails: true } : {}),
  }
}

function draft(held) {
  return {
    id: held.id,
    mode: held.mode,
    ...(held.conversationId === undefined ? {} : { conversationId: held.conversationId }),
    ...(held.messageId === undefined ? {} : { messageId: held.messageId }),
    account: held.account,
    to: held.to.map(party),
    cc: held.cc.map(party),
    subject: held.subject,
    body: held.body,
    attachments: held.attachments.map(attachment),
    savedAt: minutes(held.savedAt),
  }
}

/** The sentence of the out-of-office message that names who covers, which is all that is fixed. */
const cover = (preferences) => preferences.outOfOffice.message.split('\n\n')[1] ?? ''

function persona(id) {
  const seed = buildSeed(CLOCK, id)
  const { preferences } = seed
  return {
    labels: seed.labels,
    contacts: seed.contacts,
    conversations: seed.conversations.map(conversation),
    drafts: seed.drafts.map(draft),
    filters: seed.filters,
    preferences: {
      name: preferences.name,
      undoSeconds: preferences.undoSeconds,
      markReadOnOpen: preferences.markReadOnOpen,
      afterArchive: preferences.afterArchive,
      liveReplies: preferences.liveReplies,
      signatures: preferences.signatures,
      cover: cover(preferences),
    },
    arrivals: seed.arrivals.map((held) => ({
      ...(held.conversationId === undefined ? {} : { conversationId: held.conversationId }),
      account: held.account,
      subject: held.subject,
      from: party(held.from),
      body: held.body,
      attachments: held.attachments.map(attachment),
      labels: held.labels,
    })),
    replies: seed.replies,
  }
}

const first = buildSeed(CLOCK, 'maya')
const data = {
  product: first.product,
  personas: first.personas,
  seeds: { maya: persona('maya'), theo: persona('theo') },
}
writeFileSync(OUT, `${JSON.stringify(data)}\n`)
console.log(`wrote ${OUT}`)
