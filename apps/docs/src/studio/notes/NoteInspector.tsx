import {
  Button,
  FormField,
  Inline,
  NumberInput,
  SegmentedControl,
  Stack,
  Textarea,
} from '@polymorph/react-ui'

import { openComments } from '../comments/view'
import type { StudioSlotProps } from '../shell/slots'
import { changeKind, deleteNotes, duplicate, widenNote } from './actions'
import { kindWord, NOTE_LIMIT, notesById, setText, WIDTH_LIMITS, WIDTH_STEP } from './notes'

/**
 * The fields of a note selected on the canvas, for the inspector at the end edge: whether it is a
 * note or a label, its text, its width, and what can be done with it. The page draws it under the
 * inspector's heading. Typing in a field is one step of undo, however many keys it takes.
 */
export interface NoteInspectorProps extends StudioSlotProps {
  /** The note's id. */
  note: string
}

export function NoteInspector(props: NoteInspectorProps) {
  const { project, writable, dispatch } = props
  const note = notesById(project).get(props.note)
  if (note === undefined) return null
  const word = kindWord(note.kind)

  return (
    <Stack gap={4}>
      <SegmentedControl
        label="Kind"
        value={note.kind}
        disabled={!writable}
        onChange={(value) => changeKind(props, note.id, value === 'label' ? 'label' : 'note')}
        options={[
          { value: 'note', label: 'Note' },
          { value: 'label', label: 'Label' },
        ]}
      />
      <FormField label="Text">
        <Textarea
          value={note.text}
          rows={note.kind === 'note' ? 4 : 2}
          autosize
          maxLength={NOTE_LIMIT}
          disabled={!writable}
          onChange={(text) => {
            const ops = setText(project, note.id, text)
            if (ops.length > 0) {
              dispatch(ops, { label: `Edit the ${word}`, tag: `note-text:${note.id}` })
            }
          }}
        />
      </FormField>
      <FormField label="Width" description="In the canvas’s pixels, as the screens beside it.">
        <NumberInput
          value={note.width}
          min={WIDTH_LIMITS.min}
          max={WIDTH_LIMITS.max}
          step={WIDTH_STEP}
          disabled={!writable}
          onChange={(width) => {
            if (width !== null) widenNote(props, note.id, width, 'inspector')
          }}
        />
      </FormField>
      <Inline gap={2} wrap>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="comment"
          label="Comment on it"
          disabled={!writable}
          onClick={() => openComments({ draft: { note: note.id } })}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="duplicate"
          label="Duplicate"
          disabled={!writable}
          onClick={() => duplicate(props, [note.id])}
        />
        <Button
          variant="outline"
          tone="danger"
          size="sm"
          icon="delete"
          label={`Delete the ${word}`}
          disabled={!writable}
          onClick={() => deleteNotes(props, [note.id])}
        />
      </Inline>
    </Stack>
  )
}
