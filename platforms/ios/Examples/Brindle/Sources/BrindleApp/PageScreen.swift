// One page, as a DetailPage written by hand: breadcrumbs and facts above it,
// the notices a page can carry, its table of contents, its document with the
// comment anchors, its sources and the pages under it. The comments open in a
// Drawer; moving, sharing and deleting are dialogs over the page. The screen
// spec's DetailPage does not compose a document drawn part by part, a drawer
// of threads or a menu that changes with the page, so this screen is Swift.
//
// A page id the wiki does not hold draws the missing record. The flaky page
// fails its first load, so the failed state and its retry can be seen.

import PolymorphUI
import SwiftUI

struct PageScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  /// The version to read, when it is not the latest.
  let version: Int?
  @State private var commenting = false
  @State private var active: String?
  @State private var moving = false
  @State private var sharing = false
  @State private var deleting = false
  @State private var refreshing = false

  var body: some View {
    Group {
      if let page = app.page(id) {
        screen(page)
      } else {
        PageMissing()
      }
    }
    .task(id: id) { await app.visit("page:\(id)") }
  }

  private var status: PMLoadStatus {
    if let forced = app.forced { return forced }
    guard app.visited.contains("page:\(id)") else { return .loading }
    return app.loads(id) ? .ready : .failed(message: Words.Page.failed)
  }

  /// The version shown, when it is an older one.
  private func old(_ page: Page) -> Version? {
    guard let version, version != page.latest else { return nil }
    return page.versions.first { $0.number == version }
  }

  private func screen(_ page: Page) -> some View {
    let old = old(page)
    // A launch that holds every screen empty shows the page with no words.
    let doc = app.forced == .empty ? Doc([]) : old?.body.withoutAnnotations ?? page.body
    let open = app.threads(of: page.id).filter(\.isOpen)
    return PMDetailPage(
      loadStatus: status,
      onRetry: {
        app.retry(id)
        Task { await app.visit("page:\(id)") }
      },
      title: old?.title ?? page.title,
      meta: { meta(page, old: old) },
      actions: { actions(page, open: open.count) },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      }, refreshing: refreshing
    ) {
      ScrollViewReader { proxy in
        PMStack(gap: .s6) {
          notices(page, old: old)
          if doc.isEmpty {
            PMEmptyState(
              title: Words.Page.emptyTitle, icon: .edit, description: Words.Page.emptyBody,
              action: {
                if page.isLive {
                  PMButton(
                    label: Words.Page.emptyAction, appearance: .outlineNeutral, icon: .edit,
                    onClick: { app.router.editor = EditRequest(pageId: page.id) })
                }
              })
          } else {
            if app.prefs.showContents, doc.outline.count >= 2 {
              PMCollapsible(label: Words.Page.contents, defaultOpen: false) {
                PMTableOfContents(
                  label: Words.Page.contents,
                  items: doc.outline.map {
                    PMTableOfContentsItem(id: $0.id, label: $0.label, level: PMTableOfContentsItemLevel(rawValue: $0.level))
                  })
              }
            }
            PageBody(
              doc: doc, sources: old == nil ? page.sources : [],
              size: app.prefs.textSize == "sm" ? .sm : .md,
              address: Words.Page.link(page.id),
              commenting: old == nil
                ? Commenting(
                  open: open.map(\.id), active: active,
                  onSelect: { thread in
                    active = thread
                    commenting = true
                  })
                : nil,
              onSources: { proxy.scrollTo("sources", anchor: .top) })
          }
          if old == nil, !page.sources.isEmpty {
            PMSourceList(
              sources: page.sources.map {
                PMCitationSource(
                  title: $0.title, href: $0.href.map { "page:\($0)" }, domain: $0.origin,
                  snippet: $0.snippet)
              }, label: Words.Page.sourcesLabel
            )
            .id("sources")
          }
          children(page)
          dialogs(page)
        }
        .environment(
          \.openURL,
          OpenURLAction { url in
            if url.scheme == nil, let fragment = url.fragment {
              proxy.scrollTo(fragment, anchor: .top)
              return .handled
            }
            let text = url.absoluteString
            if text.hasPrefix("page:") || text.hasPrefix("/pages/") {
              follow(text)
              return .handled
            }
            return .systemAction
          })
      }
    }
  }

  private func follow(_ text: String) {
    var path = text
    if path.hasPrefix("page:") { path = String(path.dropFirst(5)) }
    if path.hasPrefix("/pages/") {
      let target = path.dropFirst(7).split(separator: "#").first.map(String.init) ?? ""
      app.router.open(.page(target))
    }
  }

  // MARK: Above the page

  private func meta(_ page: Page, old: Version?) -> some View {
    let crumbs =
      [PMBreadcrumbItem(label: app.space(page.spaceId)?.name ?? "", href: "space:\(page.spaceId)")]
      + Tree.ancestors(app.pages, of: page.id).map {
        PMBreadcrumbItem(label: $0.title, href: "page:\($0.id)")
      }
    let by = old?.by ?? page.updatedBy
    let at = old?.at ?? page.updatedAt
    let doc = old?.body ?? page.body
    return PMStack(gap: .s3) {
      PMBreadcrumbs(
        items: crumbs,
        onNavigate: { href in
          if href.hasPrefix("space:") {
            app.router.open(.space(String(href.dropFirst(6))))
          } else {
            follow(href)
          }
        }, maxItems: 3, label: Words.Page.breadcrumbs)
      PMInline(gap: .s2, align: .center, wrap: true) {
        if !page.isLive { PMBadge(Words.Page.archived, variant: .soft, tone: .warning, icon: .archive) }
        if let old { PMBadge(Words.Page.version(old.number), variant: .outline, tone: .neutral) }
        if app.draft(page.id) != nil { PMBadge(Words.Page.draft, variant: .soft, tone: .accent, icon: .edit) }
        PMText(
          Words.Page.updated(app.name(by), app.clock.ago(at)) + " · "
            + Words.Page.readingTime(doc.readingMinutes), size: .sm, tone: .secondary)
      }
    }
  }

  private func actions(_ page: Page, open: Int) -> some View {
    let starred = app.isStarred(page.id)
    let following = app.isFollowing(page.id)
    var items: [PMMenuEntry] = [
      .item(
        PMMenuItemEntry(
          label: starred ? Words.Page.starred : Words.Page.star, icon: .favorite,
          onSelect: { app.toggleStar(page.id) })),
      .item(
        PMMenuItemEntry(
          label: following ? Words.Page.following : Words.Page.follow, icon: .notification,
          onSelect: { app.toggleFollow(page.id) })),
      .item(PMMenuItemEntry(label: Words.Page.share, icon: .share, onSelect: { sharing = true })),
      .item(
        PMMenuItemEntry(
          label: Words.Page.history, icon: .time, onSelect: { app.router.open(.history(page.id)) })),
      .separator,
    ]
    if page.isLive {
      items += [
        .item(PMMenuItemEntry(label: Words.Page.move, icon: .forward, onSelect: { moving = true })),
        .item(
          PMMenuItemEntry(
            label: Words.Page.addChild, icon: .add,
            onSelect: {
              app.router.newPage = NewPageRequest(spaceId: page.spaceId, parentId: page.id)
            })),
        .item(
          PMMenuItemEntry(
            label: Words.Page.showInTree, icon: .folder,
            onSelect: { app.router.open(.space(page.spaceId)) })),
        .separator,
        .item(
          PMMenuItemEntry(
            label: Words.Page.archive, icon: .archive,
            onSelect: {
              app.archive(page.id)
            })),
      ]
    } else {
      items.append(
        .item(
          PMMenuItemEntry(
            label: Words.Page.restore, icon: .undo, onSelect: { app.unarchive(page.id) })))
    }
    items.append(
      .item(
        PMMenuItemEntry(
          label: Words.Page.remove, icon: .delete, tone: .danger, onSelect: { deleting = true })))
    return PMInline(gap: .s2, wrap: true) {
      if page.isLive {
        PMButton(
          label: app.draft(page.id) == nil ? Words.Page.edit : Words.Page.continueDraft,
          icon: .edit, onClick: { app.router.editor = EditRequest(pageId: page.id) })
      }
      PMButton(
        label: Words.Page.comments(open), appearance: .outlineNeutral, icon: .comment,
        onClick: {
          active = nil
          commenting = true
        })
      PMMenu(
        trigger: {
          PMButton(
            label: Words.Page.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
        }, items: items)
    }
  }

  // MARK: Notices

  @ViewBuilder
  private func notices(_ page: Page, old: Version?) -> some View {
    if let archivedAt = page.archivedAt {
      PMBanner(
        Words.Banner.archived(app.clock.dayText(archivedAt)), tone: .warning,
        action: {
          PMButton(
            label: Words.Banner.restore, appearance: .outlineNeutral, size: .sm,
            onClick: { app.unarchive(page.id) })
        })
    }
    if let old {
      PMBanner(
        Words.Banner.oldVersion(old.number, page.latest, app.clock.dayText(old.at)), tone: .info,
        action: {
          PMButton(
            label: Words.Banner.current, appearance: .outlineNeutral, size: .sm,
            onClick: {
              app.router.back()
              app.router.open(.page(page.id))
            })
        })
    } else if page.isLive, app.isStale(page) {
      PMBanner(
        Words.Banner.stale(app.clock.dayText(page.reviewedAt)), tone: .warning,
        action: {
          PMButton(
            label: Words.Banner.confirm, appearance: .outlineNeutral, size: .sm,
            onClick: { app.confirmReviewed(page.id) })
        })
    }
  }

  // MARK: Below the page

  @ViewBuilder
  private func children(_ page: Page) -> some View {
    let under = Tree.children(app.pages, space: page.spaceId, parent: page.id)
    if page.isLive, !under.isEmpty {
      PMStack(gap: .s3) {
        PMHeading(Words.Page.children, level: .level2, size: .md)
        PMList(label: Words.Page.children) {
          ForEach(under) { child in
            PMList.Item(
              title: child.title, description: Events.brief(child.body.opening, 90),
              onSelect: { app.router.open(.page(child.id)) },
              leading: { PMIcon(name: .document) })
          }
        }
      }
    }
  }

  @ViewBuilder
  private func dialogs(_ page: Page) -> some View {
    MoveDialog(page: page, open: $moving)
    CommentsDrawer(page: page, open: $commenting, active: $active)
    PMDialog(
      title: Words.Page.share, open: sharing, onOpenChange: { sharing = $0 },
      description: Words.Page.shareTitle
    ) {
      PMFormField(label: Words.Page.shareField) {
        PMInput(
          trailing: {
            PMCopyButton(
              value: Words.Page.link(page.id), label: Words.Page.shareCopy,
              copiedLabel: Words.Page.copied, size: .sm)
          }, readOnly: true, value: Words.Page.link(page.id))
      }
    }
    PMConfirmDialog(
      title: Words.Page.deleteTitle(page.title), confirmLabel: Words.Page.deleteConfirm,
      onConfirm: {
        deleting = false
        app.router.back()
        app.delete(page.id)
      }, description: Words.Page.deleteBody, tone: .danger, cancelLabel: Words.Page.deleteCancel,
      open: deleting, onOpenChange: { deleting = $0 })
  }
}

/// A page id the wiki does not hold.
struct PageMissing: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: Words.Page.missingTitle) {
      PMEmptyState(
        title: Words.Page.missingTitle, icon: .search, description: Words.Page.missingBody,
        action: {
          PMButton(
            label: Words.Page.missingAction, appearance: .outlineNeutral,
            onClick: { app.router.show(.home) })
        })
    }
  }
}

// MARK: - Moving a page

/// The dialog that puts a page in another space or under another page.
struct MoveDialog: View {
  @Environment(AppModel.self) private var app
  let page: Page
  @Binding var open: Bool
  @State private var space = ""
  @State private var parent: String?

  var body: some View {
    let same = space == page.spaceId && parent == page.parentId
    let allowed = Tree.canMove(app.pages, page.id, under: parent)
    PMDialog(
      title: Words.Move.title(page.title), open: open,
      onOpenChange: { next in
        if next { reset() }
        open = next
      },
      description: Words.Move.description,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: Words.Move.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: Words.Move.confirm, disabled: same || !allowed,
            onClick: {
              open = false
              app.move(page.id, space: space, parent: parent)
            })
        }
      }
    ) {
      PMStack(gap: .s5) {
        PMFormField(label: Words.Move.space) {
          PMSelect(
            options: app.spaces.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
            value: space,
            onChange: { value in
              if let value, value != space {
                space = value
                parent = nil
              }
            })
        }
        PMFormField(
          label: Words.Move.parent, description: same ? Words.Move.same : Words.Move.parentHelp
        ) {
          PMTreeSelect(
            label: Words.Move.parent, items: Tree.items(app.pages, space: space, without: page.id),
            value: parent, onChange: { parent = $0 }, emptyOption: Words.Move.top)
        }
      }
    }
    .onAppear(perform: reset)
    .onChange(of: open) { _, next in if next { reset() } }
  }

  private func reset() {
    space = page.spaceId
    parent = page.parentId
  }
}
