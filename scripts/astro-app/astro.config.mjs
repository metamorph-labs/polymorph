import react from '@astrojs/react'
import { defineConfig } from 'astro/config'

/**
 * Astro renders a member with no client directive on the server only, so its stylesheet reaches
 * the page only through the server build's module graph. A published polymorph module imports its
 * stylesheet through the package's `imports` map, which gives Node (the `node` condition) an
 * empty module. The server environments therefore bundle the `@polymorph` packages and resolve
 * them without the `node` condition, and Astro links every member's stylesheet in `<head>`.
 * `prerender` is the environment a static page is built in, and `ssr` the one a page rendered on
 * request is built in.
 */
const server = {
  resolve: {
    noExternal: [/^@polymorph\//],
    conditions: ['module', 'development|production'],
  },
}

// The React integration renders each member on the server: a member with no client directive is
// the server's HTML and loads no script, and an island with `client:load` hydrates.
export default defineConfig({
  integrations: [react()],
  vite: { environments: { ssr: server, prerender: server } },
})
