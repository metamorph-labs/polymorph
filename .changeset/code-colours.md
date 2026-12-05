---
'@polymorph/engine': minor
'@polymorph/recipes': minor
'@polymorph/react': minor
'@polymorph/react-ui': minor
'@polymorph/vue': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid': minor
'@polymorph/solid-ui': minor
'@polymorph/angular': minor
'@polymorph/angular-ui': minor
'@polymorph/elements': minor
'@polymorph/elements-ui': minor
'@polymorph/theme': minor
'@polymorph/native': minor
---

CodeBlock takes an optional `language` (`'ts'`, `'python'`, a fence's info string) and draws the
code's comments, keywords, strings, numbers, function names and punctuation in the theme's code
colours. Diff's `lines` form takes the same `language`, ToolCall takes `inputLanguage` for a
string input, and Markdown and RichTextContent pass a fenced block's language on. A CodeBlock
with no `language`, or with one the system does not highlight, draws exactly as before.

The code colours are roles every pairing already has: a comment in `text.muted`, a keyword in
`danger.text`, a string in `success.text`, a number in `warning.text`, a function's name in
`info.text` and punctuation in `text.secondary` (`CODE_COLORS` and `CODE_TOKEN_KINDS` in the
theme). The contrast law holds each on the code surface, so a pairing emits no new custom
property.

`@polymorph/engine/syntax` is the highlighter, and each foundation re-exports it:
`codeLanguage`, `loadCodeLanguage`, `codeTokens`, `codeLines` and `CODE_LANGUAGES`. The
tokenizer and each language's grammar are fetched the first time that language is asked for, so
a page that never sets `language` loads neither. The first render is plain, on the server and in
the browser, and the colours arrive when the grammar does. `useCodeTokens` in `@polymorph/react`
is the hook the React members read the runs with.

On iOS and Android, `language` and `inputLanguage` are in the contracts and draw nothing: the
native members draw code in one colour.

In Vue, a CodeBlock's code no longer starts with the template's indentation.
