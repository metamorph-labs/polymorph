---
'@polymorph/recipes': minor
'@polymorph/engine': minor
'@polymorph/theme': minor
---

Spacing between regions is one step of the space scale smaller in a container narrower than
`40rem`, so a phone's screen spends less of its width on margins and insets. A padding, gap or
margin between regions of step 6, 7 or 8 goes one step down; step 5 and under, and steps 9 and
10, stay. Sizes and the spacing inside a control do not change. The members answer the nearest
container around them, never the window, so a page in a narrow region of a wide monitor steps as
a phone does, and a member with no container around it keeps its wide spacing.

This is a visible change on narrow screens, and nothing changes in a container `40rem` or wider.
No prop, export or arrangement changes. The values at standard density, with the surface inset
every shipped system assigns (`space-6`):

| Where | Wide | Narrow, before | Narrow, after |
| --- | --- | --- | --- |
| a page's inline padding (ListPage, FormPage, DetailPage, SettingsPage, Dashboard, SearchPage, MasterDetailPage, ConversationPage) | 32 | 24 | 24 below `40rem`, 16 below `28rem` |
| a page's block padding | 24 | 16 | 16 |
| a page's content gutter (the first six; the other two are already 16) | 24 | 24 | 16 |
| AppShell `contentLayout="page"` padding | 48 | 32 | 32, the inline 16 below `28rem` |
| AppShell topbar and dock inline padding, window under `28rem` | 24 | 24 | 16 |
| a page's title (PageHeader, DetailPage, AuthPage's card) | `text.2xl` | `text.2xl` | `text.xl` |
| PageHeader's padding under it | 24 | 24 | 16 |
| Card's inset (`size="md"`), and the rows of SettingsRow.Group | 24 | 24 | 16 |
| Stack, Inline and Grid `gap`, `p`, `px`, `py` of 6, 7, 8, given or patched | 24, 32, 48 | 24, 32, 48 | 16, 24, 32 |
| a full-screen Dialog's and a Dialog sheet's padding, below `30rem` | 24 | 24 | 16 |
| the room above a phone Dialog's footer | 24 | 24 | 16 |
| the toast stack's bottom inset, below `30rem` | 24 | 24 | 16 |
| Hero's block padding | 48 / 32 | 48 / 32 | 32 / 24 |
| EmptyState's padding | 48 / 24 | 48 / 24 | 32 / 16 |
| AuthPage's card inset (Card's and its own) | 36 | 36 | 16 |
| AuthPage's column and card gaps | 24 | 24 | 16 |
| AuthPage `layout="illustrated"` below 680px: gutters, masthead padding, card gap | 24, 32, 32 | 24, 32, 32 | 16, 16, 24 |
| DescriptionList's horizontal column gap; SettingsRow's gap beside the control | 24 | 24 | 16 |
| ChoiceCard's option, FileUpload's zone and ImageEditor's dropzone padding | 24 | 24 | 16 |
| ChatThread's gap between turns; vertical Tabs' gap; DataTable's empty padding | 24 | 24 | 16 |

A Dialog's and a Drawer's body is now a container at every width, so what they hold measures the
body: at standard density the body of every Dialog size is narrower than `40rem`, so a Card or a
Stack in a desktop Dialog takes the narrow steps too. The columns of a wide page (DetailPage's
aside, Dashboard's regions, the panes of MasterDetailPage and SplitPane) are not containers, so
cards side by side keep one inset.

The theme emits one new token, `--pm-inset-surface-narrow`: the surface inset one step down when
the system assigns it step 6, 7 or 8, and the same step otherwise. A system's inset exception on
the surface class moves it with the class. It is a CSS token; the token document and the native
token sources do not carry it.

What to check after upgrading: a screen that relied on a Card's or a Stack's wide spacing on a
phone now has less of it. Nothing needs to change in application code. A screen that needs the
wide spacing in one place climbs the exception ladder (`docs/rules.md`) as for any other
spacing decision.
