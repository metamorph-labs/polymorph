import { fileURLToPath } from 'node:url'

import type { Connect, Plugin } from 'vite'

/**
 * How a development or preview server serves the screen page to a sandboxed frame.
 *
 * Studio draws each screen in `screen.html` inside an `<iframe sandbox="allow-scripts">`, so the
 * frame's document has an opaque origin and nothing it runs can reach Studio's page or storage.
 * A browser fetches a module script and a font in CORS mode. From an opaque origin each such
 * request is cross-origin, carries `Origin: null` and no `Referer`, and the server must answer it
 * with `Access-Control-Allow-Origin`, or the frame loads no code and no font.
 *
 * Vite answers only the origins of its own address by default. A request from an opaque origin
 * cannot be told apart from one by a sandboxed frame on another site, so the header is given only
 * for what the screen page loads, which the repository publishes anyway: the site's own source,
 * the workspace packages, the design data, the installed packages, the dependency bundles and
 * Vite's own client. A query that reads a file as text or as an address (`?raw`, `?url`,
 * `?inline`) or starts a worker never gets it, and neither does any other file of the checkout.
 * A preview server serves the built site, whose files are all public.
 *
 * The built site answers every file under `/assets/` with the header (`public/_headers`), since
 * a static host serves only public files.
 */
export function sandboxedScreen(): Plugin {
  return {
    name: 'pm-sandboxed-screen',
    configureServer(server) {
      server.middlewares.use(allowSandboxedFrame)
    },
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.headers.origin === 'null') {
          response.setHeader('Access-Control-Allow-Origin', '*')
        }
        next()
      })
    },
  }
}

/** The checkout, as the development server names a file outside the app (`/@fs/…`). */
const CHECKOUT = fileURLToPath(new URL('../../../../', import.meta.url))

/** Where the screen page's own requests go on a development server. */
const SERVED = [
  '/@vite/',
  '/@id/',
  '/@react-refresh',
  '/src/',
  '/node_modules/',
  ...['apps/docs/', 'packages/', 'design/', 'registry/', 'node_modules/'].map(
    (folder) => `/@fs${CHECKOUT}${folder}`,
  ),
]

/** Vite's queries that hand a file over as text or an address, or start a worker. */
const READS = ['raw', 'url', 'inline', 'worker', 'sharedworker']

/** Whether a request on a development server is for a file the screen page loads. */
export function screenPageFile(url: string): boolean {
  let address: URL
  let path: string
  try {
    address = new URL(url, 'http://localhost')
    path = decodeURIComponent(address.pathname)
  } catch {
    return false
  }
  if (path.split('/').includes('..')) return false
  if (READS.some((query) => address.searchParams.has(query))) return false
  return SERVED.some((start) => path.startsWith(start))
}

/** The middleware: the header for a sandboxed frame's request for a file the screen page loads. */
export const allowSandboxedFrame: Connect.NextHandleFunction = (request, response, next) => {
  if (request.headers.origin === 'null' && screenPageFile(request.url ?? '')) {
    response.setHeader('Access-Control-Allow-Origin', '*')
  }
  next()
}
