---
'@polymorph/native': patch
---

The Compose AppShell keeps the app's content clear of the system bars and a display cutout, in an
app drawn edge to edge (the default from API 35). The topbar's surface reaches under the status bar
and its slots start below it; the rail keeps clear of the bars at its edges; the content region
keeps clear of the navigation bar, or, with the bar on a phone, Material's bar does. A page inside
the frame pads for the on-screen keyboard only: AppShell consumes the insets it padded, and the
bar's height, so a page's keyboard padding is what the keyboard covers above the frame's foot.

What changes for an existing app: an app that padded for the system bars around AppShell with
`windowInsetsPadding` or `statusBarsPadding` keeps one padding, because those consume the insets
before AppShell reads them; an app that padded with a fixed `padding` now pads twice and drops its
own.
