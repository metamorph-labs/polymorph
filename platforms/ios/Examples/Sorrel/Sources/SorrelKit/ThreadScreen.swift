// One conversation, as a DetailPage: the subject as its title, its labels and
// message count as the meta, the acts on it in a Toolbar, and its messages
// oldest first with the older ones of a long conversation folded away. Written
// by hand, because each message is a Card with a menu, a quote, pictures and
// files that vary by message, which a spec cannot repeat into.

import PolymorphUI
import SwiftUI

/// How many of the newest messages a long conversation shows before the fold.
private let shownMessages = 3

private let kindIcon: [AttachmentKind: PMIconRole] = [
  .picture: .visible, .pdf: .document, .sheet: .table, .document: .document, .archive: .folder,
  .calendar: .calendar,
]

struct ThreadScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var retrying = false

  private var words: MailWords { app.words.mail }

  var body: some View {
    let store = app.store
    if store.loaded, let conversation = store.conversation(id) {
      page(conversation)
        .onAppear { store.opened(id) }
    } else if store.loaded {
      MissingScreen(
        title: words.missingTitle, description: words.missingBody, action: words.backToInbox,
        onAction: { app.router.show(.mail, [.view(.folder(.inbox))]) })
    } else {
      PMDetailPage(loadStatus: app.shown(.loading), onRetry: { app.retry() }, title: "") {
        EmptyView()
      }
      .task { store.load() }
    }
  }

  private func page(_ conversation: Conversation) -> some View {
    let store = app.store
    let labels = store.labels.filter { conversation.labels.contains($0.id) }
    let subject = conversation.subject.isEmpty ? words.noSubject : conversation.subject
    let status = app.shown(.ready)
    let around = listAround()
    return PMDetailPage(
      loadStatus: status,
      onRetry: { app.retry() },
      title: subject,
      meta: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMText(words.messages(conversation.messages.count), size: .sm, tone: .secondary)
          ForEach(labels) { label in
            PMBadge(label.name, variant: .soft, tone: label.tone.badge)
          }
          if conversation.returned == true {
            PMBadge(words.returnedMark, tone: .warning, icon: .time)
          }
        }
      },
      actions: { toolbar(conversation, around: around) }
    ) {
      PMStack(gap: .s5) {
        notices(conversation)
        if conversation.fails == true {
          failed(conversation)
        } else {
          messages(conversation)
          answers(conversation)
        }
        TriageDialogs(leaving: { moveOn(from: conversation.id, in: around) })
      }
    }
  }

  // MARK: The acts

  private func toolbar(_ conversation: Conversation, around: [String]) -> some View {
    let ids = [conversation.id]
    let trashed = conversation.place == .trash
    let archived = conversation.place == .archive
    let unread = Mailbox.isUnread(conversation)
    let snoozed = Mailbox.isSnoozed(conversation, now: app.store.clock.now)
    let leave = { (change: Change) in
      app.triage(ids, change)
      moveOn(from: conversation.id, in: around)
    }
    var items: [PMToolbarItem] = []
    if trashed || archived {
      items.append(
        .item(PMToolbarCommand(id: "inbox", label: words.toInbox, icon: .inbox) {
          leave(.move(.inbox))
        }))
    } else {
      items.append(
        .item(PMToolbarCommand(id: "archive", label: words.archive, icon: .archive) {
          leave(.move(.archive))
        }))
    }
    if trashed {
      items.append(
        .item(
          PMToolbarCommand(id: "forever", label: words.forever, icon: .delete, tone: .danger) {
            app.purging = ids
          }))
    } else {
      items.append(
        .item(PMToolbarCommand(id: "delete", label: words.remove, icon: .delete) {
          leave(.move(.trash))
        }))
    }
    items.append(
      .item(
        PMToolbarCommand(
          id: "star", label: words.star, icon: .favorite, pressed: conversation.starred
        ) { app.triage(ids, .star(!conversation.starred)) }))
    items.append(.separator)
    items.append(
      .item(
        PMToolbarCommand(id: "snooze", label: snoozed ? words.unsnooze : words.snooze, icon: .time)
        {
          if snoozed { leave(.snooze(nil)) } else { app.snoozing = ids }
        }))
    items.append(
      .item(PMToolbarCommand(id: "label", label: words.label, icon: .tag) { app.labelling = ids }))
    items.append(
      .item(
        PMToolbarCommand(
          id: "unread", label: unread ? words.read : words.markUnread, icon: .mail
        ) {
          app.triage(ids, .read(unread))
          // Marking it unread is putting it back for later, so the list is where the person goes.
          if !unread { app.router.back() }
        }))
    return PMToolbar(label: words.threadActions, items: items, overflowLabel: words.moreActions)
  }

  /// The ids of the list under this screen, read before an act takes the conversation out of it.
  private func listAround() -> [String] {
    let store = app.store
    let stack = app.router.stack(app.router.tab)
    guard let at = stack.lastIndex(of: .thread(id)), at > 0, case .view(let view) = stack[at - 1]
    else { return [] }
    return Mailbox.conversations(
      store.conversations, in: view, now: store.clock.now, account: store.account
    ).map(\.id)
  }

  /// After an act takes the conversation out of the list under it, the next one in that list,
  /// the previous one or the list itself, as the person chose.
  private func moveOn(from id: String, in ids: [String]) {
    let store = app.store
    guard app.router.stack(app.router.tab).last == .thread(id) else { return }
    if let next = Mailbox.neighbour(ids, of: id, store.preferences.afterArchive),
      store.conversation(next) != nil
    {
      app.router.replaceTop(with: .thread(next))
    } else {
      app.router.back()
    }
  }

  // MARK: The notices

  @ViewBuilder
  private func notices(_ conversation: Conversation) -> some View {
    let clock = app.store.clock
    if conversation.place == .trash {
      PMAlert(words.trashNotice, tone: .warning)
    }
    if let until = conversation.snoozedUntil, until > clock.now {
      PMAlert(words.snoozeNotice(clock.whenText(until)), tone: .info)
    }
  }

  @ViewBuilder
  private func failed(_ conversation: Conversation) -> some View {
    if retrying {
      PMStack(gap: .s3) {
        PMSkeleton(shape: .text, width: .width6, label: words.retrying)
        PMSkeleton(shape: .rect, aspectRatio: 4)
      }
    } else {
      PMAlert(
        tone: .danger, title: words.failTitle,
        action: {
          PMButton(
            label: words.retry, appearance: .outlineNeutral, size: .sm, icon: .refresh,
            onClick: {
              retrying = true
              Task {
                try? await Task.sleep(for: .seconds(max(app.store.pace.loadSeconds, 0.05)))
                app.store.retry(conversation.id)
                retrying = false
              }
            })
        }
      ) {
        PMText(words.failBody)
      }
    }
  }

  // MARK: The messages

  @ViewBuilder
  private func messages(_ conversation: Conversation) -> some View {
    let messages = conversation.messages
    let unreadFrom =
      messages.firstIndex { $0.state == .received && !$0.read } ?? messages.count
    let foldBefore = min(messages.count - shownMessages, unreadFrom)
    let folded = foldBefore >= 2 ? Array(messages.prefix(foldBefore)) : []
    let shown = Array(messages.dropFirst(folded.count))
    if !folded.isEmpty {
      PMCollapsible(label: words.earlier(folded.count)) {
        PMStack(gap: .s4) {
          ForEach(folded) { MessageCard(conversation: conversation, message: $0) }
        }
      }
    }
    ForEach(shown) { MessageCard(conversation: conversation, message: $0) }
  }

  @ViewBuilder
  private func answers(_ conversation: Conversation) -> some View {
    let store = app.store
    if conversation.place != .trash {
      if let draft = store.drafts.first(where: { $0.conversationId == conversation.id }) {
        PMAlert(
          words.draftNotice, tone: .info,
          action: {
            PMButton(
              label: words.openDraft, appearance: .outlineNeutral, size: .sm, icon: .edit,
              onClick: { app.openDraft(draft.id) })
          })
      } else {
        let others = Set(
          conversation.messages.flatMap { [$0.from] + $0.to + $0.cc }.map { $0.email.lowercased() })
        PMInline(gap: .s2, wrap: true) {
          PMButton(
            label: words.reply, appearance: .softAccent, icon: .back,
            onClick: { app.answer(conversation, .reply) })
          if others.count > 2 {
            PMButton(
              label: words.replyAll, appearance: .outlineNeutral,
              onClick: { app.answer(conversation, .replyAll) })
          }
          PMButton(
            label: words.forward, appearance: .outlineNeutral, icon: .forward,
            onClick: { app.answer(conversation, .forward) })
        }
      }
    }
  }
}

extension AppModel {
  /// Starts a reply, a reply to all or a forward, and opens it.
  func answer(_ conversation: Conversation, _ mode: DraftMode, messageId: String? = nil) {
    let draft = store.answer(conversation, mode: mode, messageId: messageId)
    router.sheet = .compose(draft.id)
  }
}

/// One message: who it is from and to, when, its text, what it quotes and its files.
struct MessageCard: View {
  @Environment(AppModel.self) private var app
  let conversation: Conversation
  let message: Message

  var body: some View {
    let words = app.words.mail
    let store = app.store
    let mine = store.myAddresses.map { $0.lowercased() }
    let away = message.id.hasSuffix("-away")
    PMCard(as: .article) {
      PMStack(gap: .s4) {
        PMInline(gap: .s3, align: .start, justify: .between) {
          PMInline(gap: .s3, align: .start) {
            PMAvatar(name: message.from.name)
            PMStack(gap: .s1) {
              PMInline(gap: .s2, align: .center, wrap: true) {
                PersonName(party: message.from)
                if message.state == .sending { PMBadge(words.sending, tone: .info) }
                if away { PMBadge(words.autoReply) }
              }
              PMText(recipients(mine: mine), size: .sm, tone: .secondary)
              PMText(size: .sm, tone: .secondary) {
                PMRelativeTime(value: MailClock.iso(message.at), locale: "en-GB", mode: .both)
              }
            }
          }
          if message.state != .scheduled, conversation.place != .trash {
            PMMenu(
              trigger: {
                PMButton(
                  label: words.messageMore(message.from.name), appearance: .ghostNeutral,
                  size: .sm, icon: .overflow, iconOnly: true)
              },
              items: menu,
              align: .end)
          }
        }
        if message.state == .scheduled, let sendAt = message.sendAt {
          PMAlert(
            tone: .info, title: words.scheduledFor(store.clock.whenText(sendAt)),
            action: {
              PMButton(
                label: words.sendNow, appearance: .outlineNeutral, size: .sm,
                onClick: { store.deliver(message.id) })
            },
            secondaryAction: {
              PMButton(
                label: words.cancelSend, appearance: .ghostNeutral, size: .sm,
                onClick: { app.takeBack(message.id, saying: app.words.compose.cancelled) })
            }
          ) { EmptyView() }
        }
        PMRichTextContent(value: message.body, headingLevel: .headingLevel3)
        if let quoted = message.quoted {
          PMCollapsible(label: words.quoted) {
            PMStack(gap: .s2, p: .s3) {
              PMText(
                words.wrote(quoted.from.name, store.clock.fullTime(quoted.at)), size: .sm,
                tone: .secondary)
              PMRichTextContent(value: quoted.body, size: .sm, headingLevel: .headingLevel4)
            }
          }
        }
        Files(attachments: message.attachments)
      }
    }
  }

  private func recipients(mine: [String]) -> String {
    let words = app.words.mail
    let names = { (parties: [Party]) in
      parties.map { mine.contains($0.email.lowercased()) ? words.me : $0.name }
        .joined(separator: ", ")
    }
    let to = words.to(names(message.to))
    return message.cc.isEmpty ? to : "\(to), \(words.cc(names(message.cc)))"
  }

  private var menu: [PMMenuEntry] {
    let words = app.words.mail
    var entries: [PMMenuEntry] = [
      .item(
        PMMenuItemEntry(label: words.reply, icon: .back) {
          app.answer(conversation, .reply, messageId: message.id)
        }),
      .item(
        PMMenuItemEntry(label: words.replyAll) {
          app.answer(conversation, .replyAll, messageId: message.id)
        }),
      .item(
        PMMenuItemEntry(label: words.forward, icon: .forward) {
          app.answer(conversation, .forward, messageId: message.id)
        }),
    ]
    if !Mailbox.isMine(message) {
      entries.append(.separator)
      entries.append(
        .item(PMMenuItemEntry(label: words.writeTo, icon: .edit) { app.compose(to: [message.from]) }))
    }
    return entries
  }
}

/// A person's name. For a contact it opens their page; for anyone else, a search for the mail
/// they have sent. The person's own name is text.
struct PersonName: View {
  @Environment(AppModel.self) private var app
  let party: Party

  var body: some View {
    let store = app.store
    let email = party.email.lowercased()
    if store.myAddresses.contains(where: { $0.lowercased() == email }) {
      PMText(party.name)
    } else {
      let contact = store.contact(email: party.email)
      PMLink(
        party.name, href: contact.map { "sorrel:contact/\($0.id)" } ?? "sorrel:from/\(email)",
        onNavigate: { _ in
          if let contact {
            app.router.open(.contact(contact.id))
          } else {
            app.searchFrom(party.email)
          }
        },
        variant: .standalone)
    }
  }
}

/// A message's files: each picture as a thumbnail that opens large, then every file as a chip.
struct Files: View {
  @Environment(AppModel.self) private var app
  let attachments: [Attachment]
  @State private var open = false
  @State private var index = 0.0

  var body: some View {
    let words = app.words.mail
    let pictures = attachments.filter { $0.art != nil }
    if !attachments.isEmpty {
      PMStack(gap: .s3) {
        PMText(words.attachments(attachments.count), size: .sm, tone: .secondary)
        if !pictures.isEmpty {
          PMGrid(columns: pictures.count == 1 ? .columns2 : .columns3, gap: .s3) {
            ForEach(Array(pictures.enumerated()), id: \.element.id) { at, picture in
              PMImage(
                src: picture.art ?? "", alt: picture.alt ?? picture.name, aspectRatio: 1.5,
                fit: .cover,
                onClick: {
                  index = Double(at)
                  open = true
                })
            }
          }
          PMLightbox(
            images: pictures.map {
              PMLightboxImage(src: $0.art ?? "", alt: $0.alt ?? $0.name)
            },
            label: words.lightboxLabel, index: index, onIndexChange: { index = $0 }, open: open,
            onOpenChange: { open = $0 })
        }
        PMInline(gap: .s2, wrap: true) {
          ForEach(pictures + attachments.filter { $0.art == nil }) { attachment in
            PMAttachmentChip(
              name: attachment.name, size: attachment.size, icon: kindIcon[attachment.kind])
          }
        }
      }
    }
  }
}

/// A record that is not there: a deleted conversation, label or contact, or a made-up address.
struct MissingScreen: View {
  @Environment(AppModel.self) private var app
  let title: String
  let description: String
  let action: String
  let onAction: () -> Void

  var body: some View {
    // The web draws a PageHeader with its one way on; a DetailPage is that header on a phone.
    PMDetailPage(
      loadStatus: .ready, title: title,
      meta: { PMText(description) },
      actions: { PMButton(label: action, appearance: .softAccent, onClick: onAction) }
    ) {
      EmptyView()
    }
  }
}
