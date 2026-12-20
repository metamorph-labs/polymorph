/// <reference types="vite/client" />
/// <reference types="@polymorph/engine/vite-env" />

interface ImportMetaEnv {
  /** `signed-in` starts the app as its demo person when the browser holds no session. */
  readonly VITE_DEMO_START?: string
}
