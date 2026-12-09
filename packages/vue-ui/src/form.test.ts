import { beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { formLaw } from '@polymorph/conformance/form'

import { vueAdapter } from './conformance/vue'
import { GALLERIES } from './galleries'

beforeAll(installTestTheme)

/** The form law for the Vue members, as `@polymorph/conformance/form` states it for every shell. */
formLaw({ shell: 'Vue', adapter: vueAdapter, galleries: GALLERIES })
