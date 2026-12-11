import { cond, describeMember, each, el, identity, lit, member, text } from '../dsl'

export const SOURCES = [
  {
    title: 'Webhook delivery and retries',
    href: 'https://docs.example.org/webhooks/retries',
    domain: 'docs.example.org',
    snippet:
      'Deliveries are retried with exponential backoff, up to five attempts, with the original ' +
      'idempotency key on every attempt.',
  },
  {
    title: 'Idempotency keys',
    href: 'https://docs.example.org/idempotency',
    domain: 'docs.example.org',
    snippet: 'A key is honoured for 24 hours after the first request that carried it.',
  },
  {
    title: 'Incident 2026-08-14: duplicate promo codes on retry',
    href: 'https://status.example.org/incidents/2026-08-14',
    domain: 'status.example.org',
  },
]

/**
 * SourceList (`design/components/source-list.md`): the numbered list of
 * sources a reply cites, in the order the reply numbers them. An empty list
 * renders nothing. It owns `CitationSource`, the shape Citation shares.
 *
 * A source's address is content a third party can steer, so it passes the
 * engine's rule for an address from content (`contentAddress`): a refused one
 * draws the title as text, as a source with no address does. The domain is
 * the source's when it agrees with where the link goes, else the link's own
 * host (`sourceDomain`).
 */
export default describeMember({
  member: 'SourceList',
  dir: 'ai',
  recipe: 'ai/source-list',
  types: {
    // A source with no address leaves `href` out and draws its title as text. The app formats
    // the rest.
    CitationSource: '{ title: string; href?: string; domain?: string; snippet?: string }',
  },
  template: cond('sources.length > 0', [
    el(
      'section',
      { class: ['root'], attrs: { 'aria-label': 'label', ...identity('SourceList') } },
      [
        // Decorative: `label` already names the region.
        el('span', { part: 'heading', class: ['heading'], attrs: { 'aria-hidden': lit('true') } }, [
          member('Icon', { name: lit('cite'), size: lit('sm') }),
          text('label'),
        ]),
        el('ol', { part: 'list', class: ['list'] }, [
          // Keyed by position: citations point at the number, and the list is never reordered.
          each(
            'sources',
            'source',
            'position',
            [
              el('li', { part: 'item', class: ['item'] }, [
                // Hidden: the ordered list announces its numbers already.
                el(
                  'span',
                  { part: 'index', class: ['index'], attrs: { 'aria-hidden': lit('true') } },
                  [text('position + 1')],
                ),
                el('span', { part: 'body', class: ['body'] }, [
                  // A plain link, not Link, whose external style does not wrap a sentence-long
                  // title; Link's external behaviour is kept: a new tab, the safe `rel`, the glyph.
                  cond(
                    'contentAddress(source.href) !== null',
                    [
                      el(
                        'a',
                        {
                          part: 'title',
                          class: ['title'],
                          attrs: {
                            href: 'contentAddress(source.href)!',
                            target: lit('_blank'),
                            rel: lit('noreferrer'),
                          },
                        },
                        [
                          text('source.title'),
                          el('span', { class: ['glyph'] }, [
                            member('Icon', { name: lit('open-external'), size: lit('sm') }),
                          ]),
                        ],
                      ),
                    ],
                    // A source with no address, or one content may not hold: its title as text,
                    // with no link and no glyph.
                    [el('span', { part: 'title', class: ['title'] }, [text('source.title')])],
                  ),
                  cond('sourceDomain(source.href, source.domain) !== undefined', [
                    el('span', { part: 'domain', class: ['domain'] }, [
                      text('sourceDomain(source.href, source.domain)'),
                    ]),
                  ]),
                  cond('source.snippet !== undefined', [
                    el('span', { part: 'snippet', class: ['snippet'] }, [text('source.snippet')]),
                  ]),
                ]),
              ]),
            ],
            'position',
          ),
        ]),
      ],
    ),
  ]),
  states: [
    {
      name: 'three sources — title, host and the passage that answered',
      props: { sources: SOURCES, label: 'Sources' },
      expect: { 'aria-label': 'Sources' },
    },
    {
      name: 'titles only — the app knew nothing more',
      props: { sources: SOURCES.map(({ title, href }) => ({ title, href })), label: 'Sources' },
    },
    { name: 'one source', props: { sources: SOURCES.slice(0, 1), label: 'Sources' } },
    {
      name: 'a source with no address — its title as text',
      props: {
        sources: [SOURCES[0], { title: 'Retry policy (uploaded PDF)', snippet: 'Five attempts.' }],
        label: 'Sources',
      },
    },
    {
      name: 'a refused address and a domain that disagrees — a title as text, the host the link opens',
      props: {
        sources: [
          SOURCES[0],
          {
            title: 'Retry policy',
            href: 'javascript:alert(document.cookie)',
            domain: 'docs.example.org',
          },
          {
            title: 'Delivery guide',
            href: 'https://elsewhere.example.net/guide',
            domain: 'docs.example.org',
          },
        ],
        label: 'Sources',
      },
    },
    {
      name: 'empty — a reply with no sources says nothing about sources',
      props: { sources: [], label: 'Sources' },
      rendersNothing: true,
    },
  ],
})
