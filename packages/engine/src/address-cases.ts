/**
 * The table of cases the address rule is held to (`address.ts`): each address, and whether
 * content may hold it. The engine's law (`address.test.ts`) runs `contentAddress` over it, and
 * the run-time screen's law (`packages/screen/src/urls.test.ts`) runs the screen's copy of the
 * rule over it, so the two cannot answer one address two ways.
 *
 * It is a module of its own, and not exported by the package, because only the two laws read it.
 */
export interface ContentAddressCase {
  /** The address as content writes it. */
  address: string
  /** Whether content may put it in a link or a picture. */
  allowed: boolean
}

const allowed = (address: string): ContentAddressCase => ({ address, allowed: true })
const refused = (address: string): ContentAddressCase => ({ address, allowed: false })

export const CONTENT_ADDRESS_CASES: readonly ContentAddressCase[] = [
  // The four schemes, in any case.
  allowed('https://example.com'),
  allowed('http://example.com/a?b=c#d'),
  allowed('HTTPS://EXAMPLE.COM'),
  allowed('mailto:a@example.com'),
  allowed('tel:+442079460958'),
  // A path inside the application, a query and a fragment.
  allowed('/orders/7'),
  allowed('./orders/7'),
  allowed('../orders/7'),
  allowed('?page=2'),
  allowed('#total'),
  allowed('/a:b'),
  allowed('#x:y'),
  // The spaces a browser strips from the ends.
  allowed(' https://example.com '),
  allowed('  /orders/7'),
  // Another scheme.
  refused('javascript:alert(1)'),
  refused('JavaScript:alert(1)'),
  refused(' javascript:alert(1)'),
  refused('vbscript:x'),
  refused('data:text/html,x'),
  refused('data:image/svg+xml,x'),
  refused('blob:https://example.com/x'),
  refused('file:///etc/passwd'),
  refused('ftp://example.com/x'),
  // A control character anywhere, which a browser removes or strips.
  refused('java\tscript:alert(1)'),
  refused('java\nscript:alert(1)'),
  refused('JAVA\u0000SCRIPT:alert(1)'),
  refused('\u0001javascript:alert(1)'),
  refused('\u0001 javascript:alert(1)'),
  refused(' \u0002\t javascript:alert(1)'),
  refused('https://example.com/\n'),
  refused('https://exa\tmple.com'),
  refused('/orders/\u007f7'),
  // Another host written as a path.
  refused('//example.com/a.png'),
  refused('/\\example.com'),
  refused('\\\\example.com'),
  refused('\\/example.com'),
  // A bare name, which a reader takes for a host and a browser resolves against the page. A
  // no-break space is not a space a browser strips, so what follows it is a bare name.
  refused('orders/7'),
  refused('example.com'),
  refused('www.example.com/a'),
  refused('a.png'),
  refused('\u00a0javascript:alert(1)'),
  refused('\u00a0/orders/7'),
  // Nothing.
  refused(''),
  refused('   '),
]
