---
'@polymorph/engine': patch
---

An icon-only Button's name tip opens on hover after a press only once the pointer has moved. A
Menu or Dialog that the press opened moves the page under the resting pointer, which enters the
trigger or the Dialog's close button again, and the tip that opened there took the first Escape,
so the Menu or Dialog stayed open. This holds in every web renderer and for the elements, which
all call the engine's `nameTip`.
