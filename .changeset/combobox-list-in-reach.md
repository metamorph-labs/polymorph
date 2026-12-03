---
'@polymorph/react-ui': patch
---

The open list of a React Combobox, and of a PhoneInput's countries, is in the accessibility
tree. The popover mounted a commit after the list opened, and React Aria, which hides the rest of
the page while the list is open, hid the popover with it, so a screen reader's own navigation
could not reach the options. The other renderers were unaffected.
