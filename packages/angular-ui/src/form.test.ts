import { beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { formLaw } from '@polymorph/conformance/form'

import { angularAdapter } from './conformance/angular'
import { GALLERIES } from './galleries'

beforeAll(installTestTheme)

/** The form law for the Angular members, as `@polymorph/conformance/form` states it for every shell. */
formLaw({ shell: 'Angular', adapter: angularAdapter, galleries: GALLERIES })
