---
"@polymorph/recipes": patch
"@polymorph/native": patch
---

A Switch that is off draws its thumb in `--pm-text-muted`, where it was the surface colour with a
hairline. The thumb's position is the state's first signal, and on a dark card the old thumb, its
border and the track's border each measured under 1.6:1 against the card (plain with neutral),
so an off Switch read as a row with no control. `--pm-text-muted` measures at least 3.1:1 against the
track and 3.4:1 against every surface in every shipped pairing and mode, over WCAG 1.4.11's 3:1
for the part that shows a component's state. The same on iOS and Android. The on thumb and the disabled thumb are
unchanged.
