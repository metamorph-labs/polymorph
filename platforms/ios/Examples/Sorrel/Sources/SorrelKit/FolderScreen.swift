// A folder or a label: its conversations, newest first, as a ListPage.
// Written by hand, because a row's long press opens a ContextMenu built from
// the conversation, Select turns the rows into choices, and the list grows by
// a CursorPagination that appends; a spec repeats rows into a List but cannot
// wrap each one in a menu built from its item.

import PolymorphUI
import SwiftUI

/// How many conversations a list shows at first, and adds each time Show more is pressed.
let listWindow = 40

struct FolderScreen: View {
  @Environment(AppModel.self) private var app
  let view: MailView
  @State private var windows = 1
  @State private var emptying = false

  private var words: MailWords { app.words.mail }

  var body: some View {
    let store = app.store
    if case .label(let id) = view, store.loaded, store.label(id) == nil {
      MissingScreen(
        title: words.missingLabelTitle, description: words.missingLabelBody,
        action: words.backToInbox, onAction: { app.router.show(.mail, [.view(.folder(.inbox))]) })
    } else {
      page
        .task { store.load() }
        .onDisappear {
          app.selecting = false
          app.selection = []
        }
    }
  }

  private var title: String {
    switch view {
    case .folder(let folder): words.folder(folder)
    case .label(let id): app.store.label(id)?.name ?? words.labelList
    }
  }

  private var drafts: Bool { view == .folder(.drafts) }

  private var page: some View {
    let store = app.store
    let all = Mailbox.conversations(
      store.conversations, in: view, now: store.clock.now, account: store.account)
    let held = store.writtenDrafts
      .filter { store.account.admits($0.account) }
      .sorted { $0.savedAt > $1.savedAt }
    let total = drafts ? held.count : all.count
    let shown = Array(all.prefix(windows * listWindow))
    let status = app.shown(store.loaded ? (total == 0 ? .empty : .ready) : .loading)
    return PMListPage(
      loadStatus: status,
      onRetry: { app.retry() },
      title: title,
      emptyState: emptyState,
      description: description(all: all, total: total),
      actions: { actions(all: all) },
      onRefresh: { Task { await app.checkMail() } },
      refreshing: store.refreshing,
      refreshLabel: words.refresh,
      filters: {
        PMSegmentedControl(
          options: AccountFilter.allCases.map {
            PMSegmentedControlOption(value: $0.rawValue, label: words.accounts[$0] ?? "")
          },
          label: words.account,
          value: store.account.rawValue,
          onChange: { store.account = AccountFilter(rawValue: $0) ?? .all })
      }
    ) {
      if drafts {
        draftRows(held)
      } else {
        PMStack(gap: .s4) {
          rows(shown)
          TriageDialogs()
          emptyTrash(all)
          PMCursorPagination(
            hasPrevious: false, hasNext: shown.count < all.count,
            onNext: { windows += 1 },
            position: words.position(shown.count, all.count),
            label: words.moreLabel,
            messages: PMCursorPaginationMessages(
              previous: "", next: words.more, more: words.more, end: words.moreEnd),
            mode: .append)
        }
      }
    }
  }

  /// The question before the trash is emptied, drawn nowhere until it is asked.
  private func emptyTrash(_ all: [Conversation]) -> some View {
    PMConfirmDialog(
      title: words.emptyTitle,
      confirmLabel: words.emptyTrash,
      onConfirm: {
        let ids = all.map(\.id)
        app.store.purge(ids)
        app.announce(words.purged(ids.count), tone: .success)
      },
      description: words.emptyDescription(all.count),
      tone: .danger,
      cancelLabel: words.foreverCancel,
      open: emptying,
      onOpenChange: { emptying = $0 })
  }

  private func description(all: [Conversation], total: Int) -> String {
    switch view {
    case .folder(.inbox):
      words.inboxDescription(unread: all.filter(Mailbox.isUnread).count, total: all.count)
    case .folder(.drafts): words.draftsDescription(total)
    default: words.count(total)
    }
  }

  private var emptyState: PMEmptyStateProps {
    let empty: MailWords.Empty
    let icon: PMIconRole
    switch view {
    case .folder(let folder):
      empty = words.empty[folder] ?? words.emptyLabel
      icon = folder.icon
    case .label:
      empty = words.emptyLabel
      icon = .tag
    }
    let writes = [MailView.folder(.inbox), .folder(.sent), .folder(.drafts)].contains(view)
    return PMEmptyStateProps(
      title: empty.title, icon: icon, description: empty.description,
      action: writes
        ? AnyView(
          PMButton(label: words.writeOne, appearance: .softAccent, onClick: { app.compose() }))
        : nil)
  }

  @ViewBuilder
  private func actions(all: [Conversation]) -> some View {
    PMInline(gap: .s2, wrap: true) {
      if view == .folder(.trash), !all.isEmpty {
        PMButton(
          label: words.emptyTrash, appearance: .outlineDanger, icon: .delete,
          onClick: { emptying = true })
      } else {
        PMButton(
          label: words.compose, appearance: .solidAccent, icon: .edit,
          onClick: { app.compose() })
      }
      if !drafts, !all.isEmpty {
        PMButton(
          label: app.selecting ? words.doneSelecting : words.selectMode,
          appearance: .outlineNeutral,
          onClick: {
            app.selecting.toggle()
            app.selection = []
          })
      }
    }
  }

  private func rows(_ shown: [Conversation]) -> some View {
    let store = app.store
    let me = store.persona?.name ?? ""
    return PMList(label: title) {
      ForEach(shown) { conversation in
        let subject = conversation.subject.isEmpty ? words.noSubject : conversation.subject
        let ticked = app.selection.contains(conversation.id)
        PMContextMenu(entries: app.triageEntries(menuTargets(conversation))) {
          PMList.Item(
            title: subject,
            description: words.line(
              rowHead(conversation, me: me), Mailbox.snippet(conversation)),
            onSelect: {
              if app.selecting {
                toggle(conversation.id)
              } else {
                app.router.open(.thread(conversation.id))
              }
            },
            current: app.selecting && ticked,
            trailing: {
              PMInline(gap: .s1, align: .center) {
                if Mailbox.isUnread(conversation) {
                  PMBadge(words.unreadMark, tone: .accent, dot: true)
                }
                if Mailbox.hasAttachments(conversation) {
                  PMIcon(name: .attach, size: .sm, label: words.attachmentMark)
                }
                if conversation.starred {
                  PMIcon(name: .favorite, size: .sm, label: words.starredMark)
                }
                if app.selecting {
                  PMCheckbox(
                    checked: ticked ? .checked : .unchecked,
                    onCheckedChange: { _ in toggle(conversation.id) },
                    ariaLabel: words.select(subject))
                }
              }
            })
        }
      }
    }
  }

  /// The second line's start: when, what marks it, and who is in it.
  private func rowHead(_ conversation: Conversation, me: String) -> String {
    let store = app.store
    let clock = store.clock
    let time =
      view == .folder(.snoozed) && conversation.snoozedUntil != nil
      ? clock.whenText(conversation.snoozedUntil!)
      : clock.rowTime(Mailbox.latestAt(conversation))
    let hasDraft = store.drafts.contains { $0.conversationId == conversation.id }
    let marks = [
      hasDraft ? words.draftMark : nil,
      Mailbox.hasScheduled(conversation) ? words.scheduledMark : nil,
      conversation.returned == true ? words.returnedMark : nil,
    ].compactMap { $0 }
    let people = words.messagesCount(
      Mailbox.correspondents(conversation, me: me, meWord: words.me),
      conversation.messages.count)
    return ([time] + marks + [people]).joined(separator: " · ")
  }

  /// A long press acts on every ticked conversation when the pressed one is ticked too.
  private func menuTargets(_ conversation: Conversation) -> [Conversation] {
    let store = app.store
    if app.selection.contains(conversation.id) {
      return app.selection.compactMap(store.conversation)
    }
    return [conversation]
  }

  private func toggle(_ id: String) {
    if let index = app.selection.firstIndex(of: id) {
      app.selection.remove(at: index)
    } else {
      app.selection.append(id)
    }
  }

  private func draftRows(_ held: [Draft]) -> some View {
    let clock = app.store.clock
    return PMList(label: title) {
      ForEach(held) { draft in
        PMList.Item(
          title: draft.subject.isEmpty ? words.noSubject : draft.subject,
          description: words.draftLine(
            draft.to.isEmpty
              ? words.toNobody : words.toNames(draft.to.map(\.name).joined(separator: ", ")),
            RichText.excerpt(draft.body, length: 80)),
          meta: clock.rowTime(draft.savedAt),
          onSelect: { app.openDraft(draft.id) },
          leading: { PMIcon(name: .edit) })
      }
    }
  }
}

/// The bar over the tab bar while conversations are ticked: how many, and the acts on all of them.
struct SelectionDock: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let words = app.words.mail
    let store = app.store
    let held = app.selection.compactMap(store.conversation)
    if app.router.tab == .mail, app.selecting, !held.isEmpty {
      PMStack(px: .s6, py: .s4) {
        PMCard(as: .section) {
          PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
            PMText(words.selected(held.count))
            PMInline(gap: .s2, align: .center) {
              PMButton(
                label: words.archive, appearance: .outlineNeutral, icon: .archive,
                onClick: { act(held, .move(.archive)) })
              PMMenu(
                trigger: {
                  PMButton(label: words.moreActions, appearance: .outlineNeutral, icon: .overflow)
                },
                items: app.triageEntries(held, after: { clear() }))
              PMButton(
                label: words.clearSelection, appearance: .ghostNeutral, icon: .close,
                iconOnly: true,
                onClick: { clear() })
            }
          }
        }
      }
    }
  }

  private func act(_ held: [Conversation], _ change: Change) {
    app.triage(held.map(\.id), change)
    clear()
  }

  private func clear() {
    app.selection = []
  }
}
