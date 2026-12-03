import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { toast } from '@polymorph/react-ui'

import { installTestTheme } from '@polymorph/engine/testing'

beforeAll(() => {
  installTestTheme()
})

// Each test draws the whole app. What one drew is gone before the next begins.
afterEach(() => {
  // The toasts are held outside React, so one test's would be drawn over the next.
  toast.dismiss()
  cleanup()
  window.localStorage.clear()
})
