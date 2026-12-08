---
'@polymorph/native': patch
---

Fourteen of the new members render in SwiftUI and Compose: `Toolbar`, `ToggleGroup`, `Listbox`,
`SortableList`, `VirtualList`, `NotificationCenter`, `EmojiPicker`, `Reactions`, `SignaturePad`,
`Testimonial`, `EventCalendar`, `FeatureGrid`, `VideoPlayer` and `PricingTable`. Each is the
platform's own control where the platform has one: SortableList is a `List` with the system
reorder control on iOS, VirtualList is a lazy list, NotificationCenter opens a sheet on a phone,
and VideoPlayer is AVKit's player on iOS. On Android VideoPlayer draws the player an app provides
through `LocalPMVideoEngine`, as AudioPlayer draws the app's audio engine, so the member module
takes no media dependency. EventCalendar on a phone lists a week's days one under another and
marks a month's days that hold events. On a tablet its month and week draw each event for reading
and a day's button opens the day view, where every event takes its press at the hit target's
size. The emoji table reaches both platforms as a generated file, written from the engine's. `SiteHeader`, `SiteFooter` and `TransferList` have no phone
rendering, and the platform maps name the member to use in their place.
