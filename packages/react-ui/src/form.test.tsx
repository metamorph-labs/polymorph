import { beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { formLaw } from '@polymorph/conformance/form'

import { reactAdapter } from './conformance/react'
import { GALLERIES } from './galleries'

beforeAll(installTestTheme)

/** The form law for the React members, as `@polymorph/conformance/form` states it for every shell. */
formLaw({ shell: 'React', adapter: reactAdapter, galleries: GALLERIES })
