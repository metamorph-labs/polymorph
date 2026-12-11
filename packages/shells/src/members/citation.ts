import { cond, describeMember, el, fx, identity, lit, member, run, text, when } from '../dsl'
import { NAVIGATES_HERE } from './link'

const RETRY_SOURCE = {
  title: 'Webhook delivery and retries',
  href: 'https://docs.example.org/webhooks/retries',
  domain: 'docs.example.org',
  snippet:
    'Deliveries are retried with exponential backoff, up to five attempts, with the original ' +
    'idempotency key on every attempt.',
}

const BARE_SOURCE = {
  title: 'Idempotency keys',
  href: 'https://docs.example.org/idempotency',
}

/** A source whose address content may not hold, as a steered tool result could write it. */
const REFUSED_SOURCE = {
  title: 'Retry policy',
  href: 'javascript:alert(document.cookie)',
  domain: 'docs.example.org',
}

/**
 * Citation (`design/components/citation.md`): the `[1]` after a sentence, a
 * real link to the source it rests on, with HoverCard's preview of that
 * source. The preview holds nothing the destination does not, so a touch
 * reader loses only a quick look, and focus on the mark opens it.
 *
 * The visible text is the number; the accessible name is the number and the
 * title, so a list of citations is not a list of bare numbers. It opens in a
 * new tab with the safe `rel`, as Link's `external` does, unless the caller
 * listens for `navigate`: then it opens in this tab, and a click the browser
 * would follow there goes to the caller with the source's address, with the
 * browser's navigation stopped (`link.md` §Routing). `CitationSource` is
 * SourceList's, the list the numbers refer to.
 *
 * A source's address is content a third party can steer, so it passes the
 * engine's rule for an address from content (`contentAddress`): a refused one
 * draws the number alone, as a source with no address does, and never reaches
 * the caller. The preview's domain is the source's when it agrees with where
 * the link goes, else the link's own host (`sourceDomain`).
 */
export default describeMember({
  member: 'Citation',
  dir: 'ai',
  recipe: 'ai/citation',
  uses: ['CitationSource'],
  derived: {
    href: 'contentAddress(source.href)',
    domain: 'sourceDomain(source.href, source.domain)',
    navigatesHere: NAVIGATES_HERE,
    // A routed mark's click that would navigate this tab is the caller's; an unrouted mark opens
    // a new tab, which is the browser's.
    route:
      "(event: MouseEvent): void => { if (!listening.navigate || !navigatesHere(event)) return; event.preventDefault(); emit('navigate', href ?? '') }",
  },
  // A source with no address, or one content may not hold, draws the number alone, as text:
  // nothing opens, and a preview needs a control to open from.
  template: cond(
    'href === null',
    [
      el('span', { part: 'mark', class: ['mark'], attrs: { ...identity('Citation') } }, [
        text('index'),
      ]),
    ],
    [
      member(
        'HoverCard',
        {},
        {
          slots: {
            default: [
              el(
                'a',
                {
                  part: 'mark',
                  class: ['mark'],
                  attrs: {
                    href: 'href',
                    target: when('!listening.navigate', lit('_blank')),
                    rel: when('!listening.navigate', lit('noreferrer')),
                    'aria-label': '`${index}. ${source.title}`',
                    ...identity('Citation'),
                  },
                  on: { click: run('route($event)') },
                },
                [text('index')],
              ),
            ],
            content: [
              el('span', { part: 'preview', class: ['preview'] }, [
                el('span', { class: ['previewTitle'] }, [text('source.title')]),
                cond('domain !== undefined', [
                  el('span', { class: ['previewDomain'] }, [text('domain')]),
                ]),
                cond('source.snippet !== undefined', [
                  el('span', { class: ['previewSnippet'] }, [text('source.snippet')]),
                ]),
              ]),
            ],
          },
        },
      ),
    ],
  ),
  states: [
    {
      name: 'in a sentence — the mark after the claim it supports',
      many: {
        within: { member: 'Text' },
        each: [],
        also: [
          'Retries carry the original idempotency key, so a duplicate delivery is refused rather than applied twice.',
          fx('Citation', { index: 1, source: RETRY_SOURCE }),
        ],
      },
    },
    {
      name: 'two marks — the numbers are the SourceList’s',
      many: {
        within: { member: 'Text' },
        each: [],
        also: [
          'The schedule is exponential',
          fx('Citation', { index: 1, source: RETRY_SOURCE }),
          ' and the key is the same on every attempt.',
          fx('Citation', { index: 2, source: BARE_SOURCE }),
        ],
      },
    },
    {
      name: 'a refused address — the number alone, as text',
      many: {
        within: { member: 'Text' },
        each: [],
        also: [
          'A source whose address is not one a reply may link to draws its number with no link.',
          fx('Citation', { index: 1, source: REFUSED_SOURCE }),
        ],
      },
    },
    {
      name: 'a two-digit mark — the same square, wider',
      many: {
        within: { member: 'Text' },
        each: [],
        also: [
          'Eleven sources in, the mark still reads as one.',
          fx('Citation', { index: 11, source: BARE_SOURCE }),
        ],
      },
    },
  ],
})
