---
'@polymorph/recipes': minor
'@polymorph/engine': minor
'@polymorph/theme': minor
---

Spacing between regions is one step of the space scale smaller on a narrow screen, so a phone's
screen spends less of its width on margins and insets. A padding, gap or margin between regions
of step 6, 7 or 8 goes one step down; step 5 and under, and steps 9 and 10, stay. Sizes and the
spacing inside a control do not change.

The members step in a container narrower than `30rem`, the phone register's line, and answer the
nearest container around them, never the window. A page archetype is that container, and its
content box is its reading measure, so the line is under every page's measure at every density
(the smallest is FormPage's at compact density, 518px): a form on a desktop keeps its wide title
and Card insets, and a page in a narrow region of a wide monitor steps as a phone does. A member
with no container around it keeps its wide spacing. A page archetype steps its own padding and
gutter at `40rem` and `28rem` of the region around it.

This is a visible change on narrow screens. Nothing changes for a member in a container `30rem`
or wider, or for a page in a region `40rem` or wider. No prop, export or arrangement changes. The values at standard density, with the surface inset
every shipped system assigns (`space-6`):

| Where | Wide | Narrow, before | Narrow, after |
| --- | --- | --- | --- |
| a page's inline padding (ListPage, FormPage, DetailPage, SettingsPage, Dashboard, SearchPage, MasterDetailPage, ConversationPage) | 32 | 24 | 24 below `40rem`, 16 below `28rem` |
| a page's block padding | 24 | 16 | 16 |
| a page's content gutter (the first six; the other two are already 16) | 24 | 24 | 16 |
| AppShell `contentLayout="page"` padding | 48 | 32 | 32, the inline 16 below `28rem` |
| AppShell topbar and dock inline padding, window under `28rem` | 24 | 24 | 16 |
| a page's title (PageHeader, DetailPage, AuthPage's card), where the page's content is under `30rem` | `text.2xl` | `text.2xl` | `text.xl` |
| PageHeader's padding under it | 24 | 24 | 16 |
| Card's inset (`size="md"`), and the rows of SettingsRow.Group, in a container under `30rem` | 24 | 24 | 16 |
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

A Dialog's and a Drawer's body is now a container below `30rem` of window, so on a phone what
they hold measures the body and takes the narrow steps. On a wider window the panel's width is
its size, a measure as a page's is, so a Card or a Stack in a desktop Dialog keeps its wide
steps. The columns of a wide page (DetailPage's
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
