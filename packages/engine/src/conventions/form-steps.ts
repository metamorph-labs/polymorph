'use client'

import { focusFromScript } from './page-arrival'

/**
 * Where focus goes when the step of a FormPage's flow changes
 * (`design/archetypes/form-page.md`, A flow of steps). A flow of steps inside
 * one page draws its progress as a Stepper, whose current step carries
 * `aria-current="step"`. The page reads the step from that mark in the
 * document, as it reads a field's `aria-invalid` on a failed submit, so the
 * step is not a second fact the caller passes that could disagree with the
 * Stepper. Every web renderer's FormPage calls this with its root.
 *
 * When the current step changes after the page is drawn, the new step's
 * heading takes focus a frame later, once the step is drawn: the first heading
 * after the Stepper, or the page's `<h1>` when no heading follows it. A screen
 * reader reads the heading, and the next Tab reaches the step's first control.
 * Without the move, the control that was pressed (the way on, the way back, a
 * completed step of the Stepper) keeps focus, or loses it to the document when
 * it leaves with the old step. The heading takes focus as a page arrival's does
 * (`focusFromScript`): `tabindex="-1"` for the move, given back when focus
 * leaves it.
 *
 * Focus moves only from inside the page or from the document's body. Focus
 * anywhere else, such as a dialog over the page, was put there by the reader or
 * the product, and stays. The step the page is first drawn on is no change,
 * and neither is the step of a Stepper that appears later.
 */

/** The Stepper, found by the identity every renderer writes on its list. */
const STEPPER = '[data-member="stepper"]'

const HEADINGS = 'h1, h2, h3, h4, h5, h6, [role="heading"]'

/**
 * Follows the step of the flow inside `page`, and moves focus to the step's
 * heading each time it changes. `focus` is FormPage's `stepFocus`: with
 * `none`, the page follows nothing. Returns the function that stops following.
 */
export function followFormSteps(
  page: HTMLElement | null | undefined,
  focus: 'heading' | 'none' = 'heading',
): () => void {
  if (
    page == null ||
    focus === 'none' ||
    typeof MutationObserver === 'undefined' ||
    typeof requestAnimationFrame === 'undefined'
  ) {
    return () => {}
  }
  let held = currentStep(page)
  let frame = 0
  const observer = new MutationObserver(() => {
    const step = currentStep(page)
    // A page with no Stepper keeps the step it last drew, so a Stepper drawn again holds it.
    if (step === null || step === held) return
    const first = held === null
    held = step
    if (first) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => toStep(page))
  })
  observer.observe(page, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-current'],
  })
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
}

/**
 * The position of the Stepper's current step, `-1` when it marks none, or
 * `null` when the page draws no Stepper.
 */
function currentStep(page: HTMLElement): number | null {
  const stepper = page.querySelector(STEPPER)
  if (stepper === null) return null
  return Array.from(stepper.querySelectorAll(':scope > li')).findIndex(
    (step) => step.getAttribute('aria-current') === 'step',
  )
}

/** Moves focus to the step's heading, unless focus is outside the page. */
function toStep(page: HTMLElement): void {
  if (!page.isConnected) return
  const focused = document.activeElement
  if (focused !== null && focused !== document.body && !page.contains(focused)) return
  const heading = stepHeading(page)
  if (heading !== null && heading !== focused) focusFromScript(heading)
}

/** The first heading after the Stepper, else the page's `<h1>`. */
function stepHeading(page: HTMLElement): HTMLElement | null {
  const stepper = page.querySelector(STEPPER)
  const headings = Array.from(page.querySelectorAll<HTMLElement>(HEADINGS))
  const after =
    stepper === null
      ? undefined
      : headings.find(
          (heading) =>
            !stepper.contains(heading) &&
            (stepper.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
        )
  return after ?? headings.find((heading) => heading.localName === 'h1') ?? null
}
