import { afterEach, describe, expect, it } from 'vitest'

import { modalFocusTarget } from './modal-focus'

/**
 * Where focus goes as a modal panel opens (`design/components/dialog.md`, A11y): the first tab
 * stop in the body, else the footer's primary action, else close. The members' contract
 * statements hold the common panels in every shell; this holds the choice on plain DOM.
 */

const page = document.createElement('div')

afterEach(() => {
  page.replaceChildren()
  page.remove()
})

/** Draws a panel from its parts' markup and returns it. */
function panel(body: string, footer = ''): HTMLElement {
  page.innerHTML = `
    <div id="panel" role="dialog">
      <h2>Title</h2>
      <div data-dialog-part="body">${body}</div>
      <div data-dialog-part="footer">${footer}</div>
      <div data-dialog-part="close"><button id="close">Close</button></div>
    </div>`
  document.body.append(page)
  return page.querySelector<HTMLElement>('#panel') as HTMLElement
}

describe('modalFocusTarget', () => {
  it('takes the first tab stop in the body', () => {
    const element = panel('<input id="field" aria-label="Name" />', '<button>Save</button>')
    expect(modalFocusTarget(element, 'primary')?.id).toBe('field')
  })

  it('passes over a control the reader cannot reach with Tab, as a toolbar’s other buttons', () => {
    const element = panel(
      `<div role="toolbar">
         <button id="bold" tabindex="-1">Bold</button>
         <button id="italic" tabindex="-1">Italic</button>
       </div>
       <div id="text" role="textbox" tabindex="0" contenteditable="true"></div>`,
      '<button>Save</button>',
    )
    expect(modalFocusTarget(element, 'primary')?.id).toBe('text')
  })

  it('passes over every kind of control taken out of the tab order', () => {
    const element = panel(
      `<a id="link" href="#" tabindex="-1">Help</a>
       <input id="skipped" tabindex="-2" aria-label="Skipped" />
       <select tabindex="-1" aria-label="Kind"><option>One</option></select>
       <textarea tabindex="-1" aria-label="Notes"></textarea>
       <input id="field" aria-label="Name" />`,
    )
    expect(modalFocusTarget(element, 'primary')?.id).toBe('field')
  })

  it('falls back to the primary action when the body holds no tab stop', () => {
    const element = panel(
      '<button tabindex="-1">Bold</button><p>Nothing to type.</p>',
      '<button id="cancel">Cancel</button><button id="save">Save</button>',
    )
    expect(modalFocusTarget(element, 'primary')?.id).toBe('save')
  })
})
