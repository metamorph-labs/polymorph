---
'@polymorph/react-ui': patch
---

An `ImageEditor` centres its image in the commit that shows it. Before, an image that loaded into a
stage already measured was painted once at the stage's top left corner and centred a frame later.
