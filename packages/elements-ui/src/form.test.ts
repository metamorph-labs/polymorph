import { beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { formLaw } from '@polymorph/conformance/form'

import { elementsAdapter } from './conformance/elements'
import { GALLERIES } from './galleries'

beforeAll(installTestTheme)

/** The form law for the custom elements, as `@polymorph/conformance/form` states it for every shell. */
formLaw({ shell: 'Elements', adapter: elementsAdapter, galleries: GALLERIES })
