---
'@polymorph/native': patch
---

A third round of fixes to the SwiftUI members from the native demo apps. A content-high sheet
(Tour's step, a sheet Dialog, ConfirmDialog's typed confirmation, a bottom Drawer, and a Menu or
Popover on a phone) opens at its content's height, up to its cap, instead of at the cap. An Image
with `width` and `height` keeps that size where nothing offers a width, as a List item's leading
mark. PricingTable's lines are static text, so Xcode's accessibility audit no longer holds them to
a control's hit region. On the tab bar's root page, AppShell draws a band of `bg.app` behind the
status bar, so scrolled content no longer runs under the clock. An ErrorSummary link moves focus
into the FormField drawn with its `fieldId` wherever the field is drawn, not only in a FormPage.
FormField's `labelEnd` moves under the label where the label's longest word would not fit beside
it, and wraps there to the field's width. An Input keeps the height of its line where a stack
offers it less, so its box holds the text UIKit draws at the largest text sizes. Table's list names each value by its column, keeps figures at their side and gives an empty
cell no line, and a cell with no content keeps its column in the table and the list.
