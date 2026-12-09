// One space: its pages as a Tree in a MasterDetailPage, and the page picked
// in the tree beside it, or in its place on a phone, with what it holds and
// the ways to open, reorder, move and archive it. A Tree in a list pane, a
// detail of facts and a menu that changes with the page are more than the
// screen spec composes, so this screen is Swift.

import PolymorphUI
import SwiftUI

struct SpaceScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var selected: String?
  @State private var moving = false
  @State private var refreshing = false

  var body: some View {
    Group {
      if let space = app.space(id) {
        screen(space)
      } else {
        PMDetailPage(loadStatus: .ready, title: Words.Space.missingTitle) {
          PMEmptyState(
            title: Words.Space.missingTitle, icon: .folder, description: Words.Space.missingBody)
        }
      }
    }
    .task(id: id) { await app.visit("space") }
  }

  private func screen(_ space: Space) -> some View {
    let items = app.forced == .empty ? [] : Tree.items(app.pages, space: space.id)
    let page = app.page(selected).flatMap { $0.isLive && $0.spaceId == space.id ? $0 : nil }
    // The props carry the detail as optional: the convenience initializer
    // counts a detail that draws nothing as given (findings.md).
    return PMMasterDetailPage(
      props: PMMasterDetailPageProps(
      loadStatus: app.shown("space", .ready),
      onRetry: { app.retry() },
      title: space.name,
      list: PMContent(Group {
        if items.isEmpty {
          PMEmptyState(
            title: Words.Space.emptyTitle, icon: .document, description: Words.Space.emptyBody,
            action: {
              // One action that wraps: EmptyState's own row of two does not (findings.md).
              PMInline(gap: .s3, justify: .center, wrap: true) {
                PMButton(
                  label: Words.Space.emptyAction, icon: .add,
                  onClick: { app.router.newPage = NewPageRequest(spaceId: space.id) })
                PMButton(
                  label: Words.Space.templates, appearance: .outlineNeutral,
                  onClick: { app.router.open(.templates) })
              }
            })
        } else {
          PMTree(
            label: Words.Space.treeLabel(space.name), items: items,
            defaultExpanded: Set(Tree.ancestors(app.pages, of: selected ?? "").map(\.id)),
            value: selected, onChange: { selected = $0 })
        }
      }),
      listLabel: Words.Space.treeLabel(space.name),
      emptyState: PMEmptyStateProps(
        title: Words.Space.noneTitle, icon: .document, description: Words.Space.noneBody),
      backLabel: Words.Space.back,
      onBack: { selected = nil },
      description: space.summary,
      actions: PMContent(
        PMButton(
          label: Words.Space.newPage, appearance: .outlineNeutral, icon: .add,
          onClick: { app.router.newPage = NewPageRequest(spaceId: space.id, parentId: selected) })),
      detail: page.map { PMContent(detail($0)) },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      }, refreshing: refreshing))
  }

  private func detail(_ page: Page) -> some View {
    let under = Tree.descendants(app.pages, of: page.id).filter { app.page($0)?.isLive == true }
    let open = app.threads(of: page.id).filter(\.isOpen).count
    let outline = page.body.outline.filter { $0.level == 1 }.map(\.label)
    return PMStack(gap: .s6) {
      PMStack(gap: .s2) {
        PMHeading(page.title, level: .level2, size: .lg)
        PMText(Events.brief(page.body.opening, 160), tone: .secondary)
      }
      PMInline(gap: .s2, wrap: true) {
        PMButton(
          label: Words.Space.open, icon: .next, onClick: { app.router.open(.page(page.id)) })
        PMButton(
          label: Words.Space.up, appearance: .outlineNeutral, icon: .up, iconOnly: true,
          disabled: !Tree.canShift(app.pages, page.id, by: -1),
          onClick: {
            app.shift(page.id, by: -1)
            app.say(Words.Space.movedUp(page.title), tone: .info)
          })
        PMButton(
          label: Words.Space.down, appearance: .outlineNeutral, icon: .down, iconOnly: true,
          disabled: !Tree.canShift(app.pages, page.id, by: 1),
          onClick: {
            app.shift(page.id, by: 1)
            app.say(Words.Space.movedDown(page.title), tone: .info)
          })
        PMMenu(
          trigger: {
            PMButton(
              label: Words.Space.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
          },
          items: [
            .item(PMMenuItemEntry(label: Words.Page.move, icon: .forward, onSelect: { moving = true })),
            .item(
              PMMenuItemEntry(
                label: Words.Page.addChild, icon: .add,
                onSelect: {
                  app.router.newPage = NewPageRequest(spaceId: page.spaceId, parentId: page.id)
                })),
            .item(
              PMMenuItemEntry(
                label: Words.Page.history, icon: .time,
                onSelect: { app.router.open(.history(page.id)) })),
            .separator,
            .item(
              PMMenuItemEntry(
                label: Words.Page.archive, icon: .archive,
                onSelect: {
                  selected = nil
                  app.archive(page.id)
                })),
          ])
      }
      PMDescriptionList(items: [
        fact(Words.Space.updated, app.clock.dayText(page.updatedAt)),
        fact(Words.Space.by, app.name(page.updatedBy)),
        fact(
          Words.Space.length,
          Words.Space.wordCount(page.body.wordCount, page.body.readingMinutes)),
        fact(Words.Space.versions, String(page.latest)),
        fact(Words.Space.comments, String(open)),
        fact(Words.Space.under, String(under.count)),
      ])
      PMStack(gap: .s2) {
        PMHeading(Words.Space.outline, level: .level3, size: .md)
        PMText(
          outline.isEmpty ? Words.Space.noOutline : ListFormatter.localizedString(byJoining: outline),
          tone: .secondary)
      }
      MoveDialog(page: page, open: $moving)
    }
  }
}
