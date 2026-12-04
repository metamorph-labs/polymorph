import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { toast } from '@polymorph/react-ui'

import { installTestTheme } from '@polymorph/engine/testing'

beforeAll(() => {
  installTestTheme()
})

// Each test draws the whole app. What one drew is gone before the next begins. The address is
// not reset here: `open` sets it for the test that draws the app, and WebKit refuses a page more
// than 100 writes to its history in 10 seconds, counted over every test file the page runs.
afterEach(async () => {
  // The toasts are held outside React, so one test's would be drawn over the next.
  toast.dismiss()
  cleanup()
  window.localStorage.clear()
  // A dialog that is open when its test ends gives focus back a task after it is removed, and
  // its opener is gone by then, so focus goes to the nearest element that can take it. The next
  // test begins after that task, so the focus it sets is not moved.
  await new Promise((resolve) => setTimeout(resolve, 0))
})
