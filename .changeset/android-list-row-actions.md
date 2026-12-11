---
'@polymorph/native': patch
---

Android: `PMListItem` draws `leadingActions` and `trailingActions`. A swipe toward the row's end shows a tray of the first three enabled leading actions at its start, and a swipe toward its start the trailing ones at its end, mirrored right to left; a press on a tray's button runs its action and closes the row, and no swipe of any length runs one. A press elsewhere in the List, or a scroll that moves the row, closes it. TalkBack offers every enabled action as one of the row's custom actions. A long press, a secondary click and the keyboard's context menu key open a menu that lists every action, a disabled one disabled, and TalkBack names the long press with `actionsLabel`, "More actions for" the title by default. A row that is only read and has actions takes keyboard focus. A `PMListItem` without actions draws as before. Android draws no `more` control.
