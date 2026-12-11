---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/conformance': patch
---

The arrow keys follow the `dir` around a member in every web framework. In a right-to-left
SegmentedControl, ModeSwitch, Radio group or ChoiceCard group, ArrowLeft moves to the next option
and ArrowRight to the previous one (`roveRadio` reads the group's direction). In React, Calendar,
DateRangePicker's month grid, the date and time segments of DatePicker, DateRangePicker and
TimeInput, and ColorInput's plane and rails follow the `dir` around them where it differs from
the direction of their locale, which React Aria went by alone. ColorInput's picker hands React
Aria the same language in a script read the member's way, so a number in its value text may lose
its region's grouping there. Safari reads that locale's direction from its language alone, so
there the picker takes the page's `lang` if it is read the member's way, and otherwise Arabic or
English, and React Aria's own words in the picker are in that language; the picker's `messages`
keep a host's words. The conformance law runs every key statement of every contract a
second time in a document that says `dir="rtl"`, with ArrowLeft and ArrowRight swapped.
