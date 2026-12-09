import { beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { formLaw } from '@polymorph/conformance/form'

import { svelteAdapter } from './conformance/svelte'
import { GALLERIES } from './galleries'

beforeAll(installTestTheme)

/** The form law for the Svelte members, as `@polymorph/conformance/form` states it for every shell. */
formLaw({ shell: 'Svelte', adapter: svelteAdapter, galleries: GALLERIES })
