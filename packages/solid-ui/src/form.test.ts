import { beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { formLaw } from '@polymorph/conformance/form'

import { solidAdapter } from './conformance/solid'
import { GALLERIES } from './galleries'

beforeAll(installTestTheme)

/** The form law for the Solid members, as `@polymorph/conformance/form` states it for every shell. */
formLaw({ shell: 'Solid', adapter: solidAdapter, galleries: GALLERIES })
