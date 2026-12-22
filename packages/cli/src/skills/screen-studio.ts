/**
 * The screen skill's reference for working live in Studio: the operations `apply_in_studio`
 * takes, each with its fields. The project core (`@polymorph/project`, `ops.ts`) defines them, and
 * the MCP server's live law (`packages/mcp/src/live.test.ts`) holds this table to its
 * `OPERATION_TYPES`, since this package does not depend on the core.
 */

/** Each operation, its fields beside `type` (`?` marks one that may be left out), and what it does. */
const OPERATIONS: readonly (readonly [string, string, string])[] = [
  ['element.setProp', 'screen, id, name, value?', 'Sets a prop; `value` left out removes it.'],
  [
    'element.setText',
    'screen, id, index, text, insert?',
    'Replaces the text child at `index`, inserts one there with `insert: true`, or removes it with `text: null`.',
  ],
  [
    'element.insert',
    'screen, parent, index, node, slot?, list?',
    'Puts `node`, an element with an `id` you make, into `parent`’s children, or into its prop `slot`.',
  ],
  ['element.move', 'screen, id, parent, index, slot?, list?', 'Moves an element to another place.'],
  ['element.remove', 'screen, id', 'Removes an element and what it holds.'],
  [
    'element.wrap',
    'screen, id, wrapper, count?',
    '`count` elements from `id` on become the children of `wrapper`, an element with an `id` you make.',
  ],
  ['element.unwrap', 'screen, id', 'Replaces an element with its children.'],
  ['element.setStates', 'screen, id, states?', 'The states an element shows in; left out, all.'],
  [
    'element.setChildren',
    'screen, id, children',
    'Every child at once: how a child comes to be bound to an input, or drawn with `$each` or `$when`.',
  ],
  ['element.setException', 'screen, id, exception?', 'Declares or removes an exception.'],
  [
    'state.add',
    'screen, state, index?',
    'Adds a state: `{ "id": "st_…", "name": …, "data": {} }`.',
  ],
  ['state.set', 'screen, id, name?, data?', 'Renames a state or changes its data.'],
  ['state.remove', 'screen, id', 'Removes a state.'],
  ['screen.add', 'screen, index?', 'Adds a screen spec whose every element has an `id` you make.'],
  [
    'screen.set',
    'id, field, value?',
    'Sets a field of a screen: `name`, `purpose`, `theme`, `inputs`, `types` or `platform`.',
  ],
  ['screen.replace', 'id, screen', 'Replaces a whole screen, which keeps its id.'],
  ['screen.remove', 'id', 'Removes a screen.'],
  ['project.rename', 'name', 'Renames the project.'],
  ['project.setMain', 'main', 'The project’s main pairing, `{ "system": …, "palette": … }`.'],
  ['project.reorder', 'screens?, blocks?', 'The screens’ or blocks’ order, by id.'],
  ['system.add', 'system', 'Adds a system document.'],
  ['system.set', 'name, path, value?', 'Sets a field of a system by its path, `["density"]`.'],
  ['system.rename', 'from, to', 'Renames a system.'],
  ['system.remove', 'name', 'Removes a system.'],
  ['palette.add', 'palette', 'Adds a palette document.'],
  ['palette.set', 'name, path, value?', 'Sets a field of a palette by its path, `["accentHue"]`.'],
  ['palette.rename', 'from, to', 'Renames a palette.'],
  ['palette.remove', 'name', 'Removes a palette.'],
  ['block.add', 'block, index?', 'Adds a block: `{ "id": "blk_…", "name": …, "root": … }`.'],
  ['block.set', 'id, field, value?', 'Sets a field of a block.'],
  ['block.remove', 'id', 'Removes a block.'],
  ['asset.add', 'asset, data', 'Adds an asset with its file’s bytes in base64.'],
  ['asset.remove', 'id', 'Removes an asset.'],
  [
    'frame.add',
    'frame, index?',
    'Draws a screen on the canvas: `{ "id": "frm_…", "screen": …, "x", "y", "width", "height" }`.',
  ],
  ['frame.set', 'id, field, value?', 'Moves, sizes or changes a frame.'],
  ['frame.remove', 'id', 'Removes a frame from the canvas.'],
  ['group.add', 'group, index?', 'Groups frames: `{ "id": "grp_…", "name": …, "frames": [] }`.'],
  ['group.set', 'id, name?, frames?', 'Renames a group or changes its frames.'],
  ['group.remove', 'id', 'Removes a group.'],
  ['arrow.add', 'arrow, index?', 'Draws a flow from an element to the screen it opens.'],
  ['arrow.set', 'id, from?, to?', 'Changes an arrow’s ends.'],
  ['arrow.remove', 'id', 'Removes an arrow.'],
  ['note.add', 'note, index?', 'Puts a note on the canvas.'],
  ['note.set', 'id, field, value', 'Changes a note.'],
  ['note.remove', 'id', 'Removes a note.'],
  ['thread.add', 'thread, index?', 'Starts a comment thread on an element or a state.'],
  ['thread.resolve', 'id, resolved', 'Resolves a thread, or opens it again.'],
  ['thread.remove', 'id', 'Removes a thread.'],
  ['comment.add', 'thread, comment, index?', 'Adds a comment to a thread.'],
  ['comment.remove', 'thread, id', 'Removes a comment.'],
]

export function studioLiveReference(): string {
  const rows = OPERATIONS.map(
    ([type, fields, does]) => `| \`${type}\` | ${fields.replace(/(\w+\??)/g, '`$1`')} | ${does} |`,
  ).join('\n')
  return `
# Working live in Studio

Studio is the only writer of a project it has open. You read the project and the designer's
selection through the live tools, and change the project by sending operations, which Studio
checks as it checks the designer's own edits and applies as one step of its history.

## Connecting

1. \`connect_studio\` with \`agent\`, the name Studio shows beside your steps. It answers a code
   such as \`52814-K7QM-3XRP\`.
2. Give the designer the code. They choose Connect an agent in Studio and type it; a small window
   opens, which joins Studio to you and stays open while you work.
3. \`get_studio_selection\` answers once they have. Before then it says the code is not typed yet.

The code works once, for ten minutes, and five wrong tries spend it; \`connect_studio\` again gives
a new one. The connection ends when the designer closes the window or disconnects in Studio, when
you call \`connect_studio\` with \`end: true\`, and when this server stops.

## Reading

- \`get_studio_selection\` answers the screen on show, its file and state, and what is selected, by
  id: each element's member and props, and the frames, notes and arrows selected on the canvas.
  \`changed\` names what changed since you last read: \`project\`, \`selection\`. With \`wait: true\`
  it answers when the designer next selects something, so “change this” can wait for “this”.
- \`get_studio_project\` answers the project's files as the folder would hold them, by path, with
  every id, and the \`revision\` they are at. \`paths\` reads only those files.

## Changing

\`apply_in_studio\` takes \`operations\`, applied in order as one step, and \`label\`, a few words
for the history: \`Tighten the sign-in form\`. It answers \`{ "ok": true, "step": "hst_…" }\`, or
\`{ "ok": false, "faults": [...] }\` and changes nothing: read each fault, which names the
operation's field or the file and JSON path at fault, and send the group again.

Every operation names what it changes by id. Read the ids from the selection or the project's
files, never from a position. A new screen, state, element, block, frame, group, arrow, note,
thread or comment carries an id you make: its prefix, an underscore and eight lowercase letters or
digits, unique in the project.

| Prefix | For |
| --- | --- |
| \`scr_\` | a screen |
| \`st_\` | a state |
| \`n_\` | an element |
| \`blk_\` | a block |
| \`frm_\`, \`grp_\`, \`arw_\`, \`nte_\` | a frame, group, arrow or note on the canvas |
| \`thr_\`, \`cmt_\` | a comment thread, a comment |

A prop's value is what a screen spec writes (references/screen-spec.md): a string, a number, a
binding \`{ "$": "input" }\` or an element. The checker refuses a member, a prop or a value the
vocabulary does not have, as \`validate\` does.

## The operations

| \`type\` | Fields | Does |
| --- | --- | --- |
${rows}

One group, a field change and the element it needs:

\`\`\`json
[
  { "type": "element.insert", "screen": "scr_k2m8q4xa", "parent": "n_form0001", "index": 2,
    "node": { "id": "n_rmbr0001", "component": "Checkbox", "props": { "label": "Remember me" } } },
  { "type": "element.setProp", "screen": "scr_k2m8q4xa", "id": "n_form0001", "name": "gap", "value": 4 }
]
\`\`\`
`
}
