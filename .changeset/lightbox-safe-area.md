---
'@polymorph/native': patch
---

On iOS, Lightbox's controls and pictures sit inside the safe area, `space.4` from its edges, as
the web's panel pads each safe-area inset. Before, the close Button was drawn under the status bar
and the position on the home indicator, because the scrim, which reaches the screen's edges, made
the panel grow past the safe area with it. The scrim still covers the whole screen.
