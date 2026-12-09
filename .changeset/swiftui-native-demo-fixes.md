---
'@polymorph/native': patch
---

Fixes to the SwiftUI members that the native demo apps found. AppShell's `dock` stays above a
page pushed over the root. SegmentedControl gives up its padding, then shrinks its words a
little, before it cuts a label. An icon beside a label, a Checkbox's box and SplitButton's menu
half grow with Dynamic Type, and SplitButton's seam keeps to the drawn button. At the
accessibility text sizes a page title, a Stat's label, a Stepper's step names and an Avatar's
initials stop growing before a word breaks, and a Dashboard's stat row is one column on a phone.
A linked Card is one element with its content. Return in a Combobox's search, a TagInput or an
InlineEdit no longer submits the FormPage around it. FormPage's actions row puts its actions
under the leading action when the two do not fit side by side. A SettingsRow whose control is a
Text reads its label, then the Text. In a DataTable row whose cells stay apart, the button that
opens the row is named by the row. The month grid of Calendar, DatePicker and DateRangePicker
jumps by month and year: its header opens a month wheel and a year wheel, as the system's date
picker does.
