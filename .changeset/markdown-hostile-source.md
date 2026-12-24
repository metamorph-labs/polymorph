---
'@polymorph/engine': patch
'@polymorph/native': patch
---

Markdown is parsed in time that grows with the length of the source. Before, one line of about 3 KB
could hold up `parseMarkdown`, and every `Markdown` that uses it, for several seconds: a heading
with a long run of spaces, a tilde fence that a backtick ends, or a table's delimiter row with long
runs of spaces. The Compose parser had the same expressions. Long texts of brackets or emphasis
that never close are faster too. Reported by F1Security Team HLML (@HLMLSAMDO).

Nesting has a limit. Quotes and lists, and emphasis and links, nest at most 32 levels, and markers
past that are text. Before, a few thousand levels made `parseMarkdown` throw. A table ends where the
empty cells added to its short rows would pass 10,000, and the lines from there are text. Any other
source gives the same tree as before.

On iOS, a list inside lists is drawn in time that grows with its depth. Before, each level multiplied
it, and fourteen levels held the app for seconds. A wide table with short rows no longer draws a
cell for every column of every row. A table cell that follows an empty one is drawn in its own
column; before, it moved to the empty one's.
