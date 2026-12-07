import { type ComponentStates } from '@polymorph/react'
import { FormField } from './FormField'
import { SignaturePad, type SignaturePadMessages, type SignatureStroke } from './SignaturePad'

/** States fixture, from `design/components/signature-pad.md`'s States table. */

/** A signature as the pad records it: a running line of loops, a stroke under it and a dot. */
const SIGNATURE: SignatureStroke[] = [
  {
    points: [
      { x: 0.28, y: 0.32, weight: 0.5 },
      { x: 0.259, y: 0.366, weight: 0.35 },
      { x: 0.249, y: 0.458, weight: 0.24 },
      { x: 0.259, y: 0.574, weight: 0.17 },
      { x: 0.292, y: 0.689, weight: 0.12 },
      { x: 0.35, y: 0.783, weight: 0.14 },
      { x: 0.426, y: 0.839, weight: 0.23 },
      { x: 0.512, y: 0.85, weight: 0.33 },
      { x: 0.597, y: 0.816, weight: 0.41 },
      { x: 0.668, y: 0.747, weight: 0.47 },
      { x: 0.72, y: 0.659, weight: 0.52 },
      { x: 0.746, y: 0.57, weight: 0.57 },
      { x: 0.75, y: 0.497, weight: 0.63 },
      { x: 0.736, y: 0.455, weight: 0.7 },
      { x: 0.713, y: 0.451, weight: 0.77 },
      { x: 0.694, y: 0.484, weight: 0.81 },
      { x: 0.689, y: 0.548, weight: 0.82 },
      { x: 0.706, y: 0.629, weight: 0.81 },
      { x: 0.746, y: 0.711, weight: 0.8 },
      { x: 0.81, y: 0.777, weight: 0.8 },
      { x: 0.89, y: 0.815, weight: 0.8 },
      { x: 0.977, y: 0.818, weight: 0.8 },
      { x: 1.059, y: 0.785, weight: 0.8 },
      { x: 1.125, y: 0.725, weight: 0.8 },
      { x: 1.17, y: 0.65, weight: 0.8 },
      { x: 1.189, y: 0.576, weight: 0.81 },
      { x: 1.187, y: 0.517, weight: 0.83 },
      { x: 1.169, y: 0.487, weight: 0.86 },
      { x: 1.147, y: 0.492, weight: 0.89 },
      { x: 1.131, y: 0.529, weight: 0.9 },
      { x: 1.131, y: 0.593, weight: 0.89 },
      { x: 1.154, y: 0.67, weight: 0.87 },
      { x: 1.202, y: 0.744, weight: 0.85 },
      { x: 1.272, y: 0.8, weight: 0.83 },
      { x: 1.355, y: 0.828, weight: 0.81 },
      { x: 1.441, y: 0.822, weight: 0.8 },
      { x: 1.519, y: 0.783, weight: 0.78 },
      { x: 1.58, y: 0.72, weight: 0.76 },
      { x: 1.618, y: 0.646, weight: 0.75 },
      { x: 1.631, y: 0.577, weight: 0.75 },
      { x: 1.623, y: 0.526, weight: 0.76 },
      { x: 1.603, y: 0.506, weight: 0.79 },
      { x: 1.581, y: 0.519, weight: 0.81 },
      { x: 1.569, y: 0.565, weight: 0.78 },
      { x: 1.575, y: 0.632, weight: 0.7 },
      { x: 1.605, y: 0.709, weight: 0.56 },
      { x: 1.66, y: 0.778, weight: 0.39 },
      { x: 1.734, y: 0.827, weight: 0.27 },
      { x: 1.819, y: 0.845, weight: 0.19 },
    ],
  },
  {
    points: [
      { x: 0.2, y: 0.86, weight: 0.5 },
      { x: 0.39, y: 0.835, weight: 0.35 },
      { x: 0.58, y: 0.811, weight: 0.28 },
      { x: 0.77, y: 0.789, weight: 0.33 },
      { x: 0.96, y: 0.772, weight: 0.4 },
      { x: 1.15, y: 0.76, weight: 0.46 },
      { x: 1.34, y: 0.752, weight: 0.5 },
      { x: 1.53, y: 0.75, weight: 0.52 },
      { x: 1.72, y: 0.751, weight: 0.49 },
      { x: 1.91, y: 0.754, weight: 0.38 },
      { x: 2.1, y: 0.76, weight: 0.27 },
    ],
  },
  { points: [{ x: 1.93, y: 0.36, weight: 0.5 }] },
]

const GERMAN: SignaturePadMessages = {
  clear: 'Löschen',
  undo: 'Rückgängig',
  hint: 'Hier unterschreiben',
  empty: 'Nicht unterschrieben',
  signed: 'Unterschrieben',
}

export const states: ComponentStates = {
  component: 'SignaturePad',

  entries: [
    {
      name: 'empty — ready to sign',
      render: () => <SignaturePad label="Signature" />,
      expect: { 'data-signed': null, 'data-size': 'md' },
    },
    {
      name: 'signed — a signature drawn',
      render: () => <SignaturePad label="Signature" defaultValue={SIGNATURE} />,
      expect: { 'data-signed': '' },
    },
    {
      name: 'small — the shape a dense form takes',
      render: () => <SignaturePad label="Signature" size="sm" />,
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'large — a pad handed to the person who signs',
      render: () => <SignaturePad label="Signature" size="lg" defaultValue={SIGNATURE} />,
      expect: { 'data-size': 'lg', 'data-signed': '' },
    },
    {
      name: 'disabled',
      render: () => <SignaturePad label="Signature" disabled defaultValue={SIGNATURE} />,
      expect: { 'data-disabled': '' },
    },
    {
      name: 'read-only — a signature already given',
      render: () => <SignaturePad label="Signature" readOnly defaultValue={SIGNATURE} />,
      expect: { 'data-readonly': '', 'data-signed': '' },
    },
    {
      name: 'invalid — still to sign',
      render: () => <SignaturePad label="Signature" invalid />,
      expect: { 'data-invalid': '' },
    },
    {
      name: 'localized — the words in German',
      render: () => <SignaturePad label="Unterschrift" messages={GERMAN} />,
    },
    {
      name: 'in a FormField, in error',
      render: () => (
        <FormField label="Signature" error="Sign to accept the delivery.">
          <SignaturePad label="Signature" />
        </FormField>
      ),
    },
  ],

  /*
   * Focus and hover are the surface's own, which no prop reaches. Signed,
   * disabled, read-only and invalid are props. A stroke being drawn shows
   * nothing of its own beyond the ink, so it has no selector.
   */
  requiredSelectors: [':hover', ':focus-visible'],
}
