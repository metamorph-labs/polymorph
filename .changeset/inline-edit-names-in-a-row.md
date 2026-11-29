---
"@polymorph/native": patch
---

Compose: an InlineEdit inside a SettingsRow keeps its own names for its edit, save and cancel
controls ("Edit Name", "Save", "Cancel"). The row's field context named all three by the row's
label, so TalkBack could not tell save from cancel.
