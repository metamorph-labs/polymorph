// A page's comments, in a Drawer over the page: the open threads, each a
// CommentThread under the words it is about, with its replies, a reply field
// and Resolve; the resolved threads folded under them; and a new thread.
// iOS draws no selection on RichTextContent, so a new thread starts from the
// sentence the person picks in a Select, where the web starts it from the
// words they select.

import PolymorphUI
import SwiftUI

struct CommentsDrawer: View {
  @Environment(AppModel.self) private var app
  let page: Page
  @Binding var open: Bool
  /// The thread the reader tapped in the page, drawn first.
  @Binding var active: String?
  @State private var starting = false
  @State private var sentence: String?
  @State private var text = ""
  @State private var tried = false
  @State private var editing: (thread: String, comment: String)?
  @State private var edit = ""
  @State private var deleting: (thread: String, comment: String)?

  var body: some View {
    let all = app.threads(of: page.id)
    let open = all.filter(\.isOpen).sorted { first, _ in first.id == active }
    let resolved = all.filter { !$0.isOpen }
    PMDrawer(
      title: Words.Comments.title, side: .bottom, size: .lg, open: self.open,
      onOpenChange: { next in
        self.open = next
        if !next {
          active = nil
          starting = false
        }
      },
      description: Words.Comments.description(open.count), closeLabel: Words.Comments.close
    ) {
      PMStack(gap: .s6) {
        if page.isLive { composer }
        if all.isEmpty, !starting {
          PMEmptyState(
            title: Words.Comments.emptyTitle, icon: .comment, description: Words.Comments.emptyBody)
        }
        ForEach(open) { thread in
          ThreadView(
            thread: thread, page: page, onEdit: { comment, body in
              editing = (thread.id, comment)
              edit = body
            }, onDelete: { deleting = (thread.id, $0) })
        }
        if !resolved.isEmpty {
          PMCollapsible(
            label: Words.Comments.showResolved(resolved.count),
            defaultOpen: app.prefs.showResolved
          ) {
            PMStack(gap: .s6) {
              ForEach(resolved) { thread in
                ThreadView(
                  thread: thread, page: page, onEdit: { comment, body in
                    editing = (thread.id, comment)
                    edit = body
                  }, onDelete: { deleting = (thread.id, $0) })
              }
            }
          }
        }
        PMDialog(
          title: Words.Comments.edit, open: editing != nil,
          onOpenChange: { if !$0 { editing = nil } },
          footer: {
            PMInline(gap: .s3, justify: .end, wrap: true) {
              PMButton(
                label: Words.Comments.cancel, appearance: .ghostNeutral, onClick: { editing = nil })
              PMButton(
                label: Words.Comments.save,
                disabled: edit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                onClick: {
                  if let editing { app.editComment(editing.thread, editing.comment, text: edit) }
                  editing = nil
                })
            }
          }
        ) {
          PMTextarea(
            rows: 4, value: edit, onChange: { edit = $0 }, autoFocus: true,
            ariaLabel: Words.Comments.field, autosize: true)
        }
        PMConfirmDialog(
          title: Words.Comments.remove + "?", confirmLabel: Words.Comments.remove,
          onConfirm: {
            if let deleting { app.deleteComment(deleting.thread, deleting.comment) }
            deleting = nil
          }, tone: .danger, cancelLabel: Words.Comments.cancel, open: deleting != nil,
          onOpenChange: { if !$0 { deleting = nil } })
      }
    }
  }

  @ViewBuilder
  private var composer: some View {
    if starting {
      let sentences = page.body.sentences
      let missingWords = tried && text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
      PMCard(title: Words.Comments.newTitle) {
        PMStack(gap: .s4) {
          PMFormField(
            label: Words.Comments.sentence, description: Words.Comments.sentenceHelp,
            error: tried && sentence == nil ? Words.Comments.sentenceMissing : nil, required: true
          ) {
            PMSelect(
              options: sentences.enumerated().map { index, anchor in
                .option(PMSelectOption(value: String(index), label: anchor.text))
              }, placeholder: Words.Comments.sentencePlaceholder, value: sentence,
              onChange: { sentence = $0 })
          }
          PMFormField(
            label: Words.Comments.field, error: missingWords ? Words.Comments.textMissing : nil,
            required: true
          ) {
            PMTextarea(
              rows: 3, value: text, onChange: { text = $0 }, placeholder: Words.Comments.placeholder,
              autosize: true)
          }
          PMInline(gap: .s3, justify: .end, wrap: true) {
            PMButton(
              label: Words.Comments.cancel, appearance: .ghostNeutral,
              onClick: {
                starting = false
                tried = false
              })
            PMButton(
              label: Words.Comments.post, icon: .send,
              onClick: {
                tried = true
                guard let sentence, let index = Int(sentence), sentences.indices.contains(index),
                  !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                else { return }
                active = app.startThread(on: page.id, sentences[index], text: text)
                starting = false
                tried = false
                text = ""
                self.sentence = nil
              })
          }
        }
      }
    } else {
      PMInline {
        PMButton(
          label: Words.Comments.start, appearance: .outlineNeutral, icon: .add,
          onClick: { starting = true })
      }
    }
  }
}

/// One thread: the words it is about, its comments and replies, and what
/// the reader can do with it.
private struct ThreadView: View {
  @Environment(AppModel.self) private var app
  let thread: Thread
  let page: Page
  let onEdit: (String, String) -> Void
  let onDelete: (String) -> Void
  @State private var reply = ""

  var body: some View {
    let first = thread.comments.first
    let anchored = page.body.annotations.contains(thread.id)
    PMStack(gap: .s3) {
      PMText(
        anchored || !thread.isOpen ? "“\(thread.quote)”" : Words.Comments.lost, size: .sm,
        tone: .secondary)
      if let first {
        PMCommentThread(label: Words.Comments.threadLabel(thread.quote)) {
          PMCommentThread.Comment(
            author: app.name(first.by),
            avatar: { PMAvatar(name: app.name(first.by), size: .sm) },
            time: { PMRelativeTime(value: Clock.iso(first.at)) },
            edited: first.edited,
            actions: { menu(first) },
            replies: {
              ForEach(thread.comments.dropFirst()) { held in
                PMCommentThread.Comment(
                  author: app.name(held.by),
                  avatar: { PMAvatar(name: app.name(held.by), size: .sm) },
                  time: { PMRelativeTime(value: Clock.iso(held.at)) },
                  edited: held.edited,
                  actions: { menu(held) }
                ) { PMRichTextContent(value: held.body.json, size: .sm) }
              }
            }
          ) { PMRichTextContent(value: first.body.json, size: .sm) }
        }
      }
      if thread.isOpen {
        if page.isLive {
          PMTextarea(
            rows: 2, value: reply, onChange: { reply = $0 },
            placeholder: Words.Comments.replyPlaceholder, ariaLabel: Words.Comments.replyField,
            autosize: true)
        }
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(
            label: Words.Comments.resolve, appearance: .ghostNeutral, size: .sm, icon: .confirm,
            onClick: { app.resolve(thread.id) })
          if page.isLive {
            PMButton(
              label: Words.Comments.send, appearance: .outlineNeutral, size: .sm,
              disabled: reply.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              onClick: {
                app.reply(to: thread.id, text: reply)
                reply = ""
              })
          }
        }
      } else {
        PMInline(gap: .s2, align: .center, justify: .between, wrap: true) {
          PMText(Words.Comments.resolvedBy(app.name(thread.resolvedBy)), size: .sm, tone: .secondary)
          if page.isLive {
            PMButton(
              label: Words.Comments.reopen, appearance: .ghostNeutral, size: .sm,
              onClick: { app.reopen(thread.id) })
          }
        }
      }
    }
  }

  /// Edit and Delete, on the signed-in person's own comments.
  @ViewBuilder
  private func menu(_ comment: Comment) -> some View {
    if comment.by == app.meId, page.isLive {
      PMMenu(
        trigger: {
          PMButton(
            label: Words.Comments.actions(app.firstName(comment.by)), appearance: .ghostNeutral,
            size: .sm, icon: .overflow, iconOnly: true)
        },
        items: [
          .item(
            PMMenuItemEntry(
              label: Words.Comments.edit, icon: .edit,
              onSelect: { onEdit(comment.id, Markup.write(comment.body, sources: [])) })),
          .item(
            PMMenuItemEntry(
              label: Words.Comments.remove, icon: .delete, tone: .danger,
              onSelect: { onDelete(comment.id) })),
        ])
    }
  }
}
