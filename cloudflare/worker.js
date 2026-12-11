const DEMO_ROUTE = /^\/demos\/([a-z0-9-]+)(?:\/.*)?$/

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request)
    if (
      response.status !== 404 ||
      request.method !== 'GET' ||
      request.headers.get('Sec-Fetch-Mode') !== 'navigate'
    ) {
      return response
    }

    const url = new URL(request.url)
    const app = DEMO_ROUTE.exec(url.pathname)?.[1]
    if (!app) return response

    url.pathname = `/demos/${app}/index.html`
    return env.ASSETS.fetch(new Request(url, request))
  },
}
