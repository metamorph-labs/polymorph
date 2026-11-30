---
'@polymorph/react-ui': patch
---

`PhoneInput` renders the number it commits on Enter before the key goes on, so the form that the
Enter submits, and an application's own handler of the same key, read the committed E.164 value.
A submit made before React ran its scheduled render, such as one an application makes from its
own key handler, read the value from before the commit.
