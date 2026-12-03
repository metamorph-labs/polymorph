---
'@polymorph/recipes': patch
---

A Table is never narrower than its columns' own widths, at every width. Before, above a `36rem`
container the browser's table layout shrank the columns that can wrap until the table fit: an id
such as `WEB-165` broke inside itself, a column of text ran one word a line beside badge columns
at their full width, and the table often scrolled sideways all the same. Now a column of short
values keeps its values on one line, a column of long text wraps at a body cell's measure (three
of `--pm-space-10`, down from five), and when the columns do not fit at that, the table pans in
its wrapper as it already did in a narrow container. A string longer than the measure, such as an
address or a hash, still breaks inside its column, so the page never scrolls sideways. A table
whose columns fit looks as before. DataTable draws its table with this recipe, so it changes the
same way.
