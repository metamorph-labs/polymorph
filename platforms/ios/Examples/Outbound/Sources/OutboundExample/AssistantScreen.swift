// The assistant, as a ConversationPage: the thread over the composer. Written
// by hand, because the thread is a list of turns and each turn shows what it
// holds: its reasoning, its plan, its tool calls, its text, an approval card
// and its sources.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct AssistantScreen: View {
  @Environment(AppModel.self) private var app
  let store: AssistantStore

  private var words: Words.Assistant { app.words.assistant }

  var body: some View {
    PMConversationPage(
      props: .init(
        loadStatus: app.shown(.ready), onRetry: { app.retry() },
        composer: AnyView(
          UI.stack(gap: .s3) {
            // The suggestions wrap under an empty thread. After the first
            // turn they are one row that scrolls sideways, so they stay in
            // reach and take one line from the thread.
            if store.messages.isEmpty {
              UI.inline(gap: .s2) { suggestions }
            } else {
              PMScrollArea(
                props: .init(
                  children: AnyView(UI.inline(gap: .s2, wrap: false) { suggestions }),
                  label: AssistantScreen.suggestionsLabel, orientation: .horizontal))
            }
            PMPromptInput(
              props: .init(
                label: words.composerLabel, onChange: { store.draft = $0 },
                onStop: { store.stop() }, onSubmit: { store.send($0) },
                placeholder: words.composerPlaceholder, streaming: store.streaming,
                value: store.draft))
          }),
        thread: AnyView(
          PMChatThread(
            props: .init(
              children: store.messages.isEmpty
                ? nil
                : AnyView(ForEach(store.messages) { message in turn(message) }),
              empty: AnyView(
                PMEmptyState(
                  props: .init(
                    description: words.emptyBody, icon: .comment, title: words.emptyTitle))),
              label: words.title, streaming: store.streaming))),
        title: words.title))
  }

  /// The suggested prompts' row, for assistive technology. Not in the product's words.
  static let suggestionsLabel = "Suggestions"

  @ViewBuilder
  private var suggestions: some View {
    ForEach(store.suggestions) { suggestion in
      PMButton(
        props: .init(
          disabled: store.streaming, label: suggestion.prompt,
          onClick: { store.send(suggestion.prompt) }, size: .sm, appearance: .softAccent))
    }
  }

  @ViewBuilder
  private func turn(_ message: AssistantMessage) -> some View {
    switch message.role {
    case .user:
      PMChatMessage(
        props: .init(
          author: app.name, children: AnyView(UI.text(message.text)), role: .user))
    case .assistant:
      PMChatMessage(
        props: .init(
          author: words.title, children: AnyView(reply(message)), role: .assistant,
          status: status(message.status)))
    }
  }

  private func status(_ status: AssistantMessage.Status) -> PMChatMessageStatus {
    switch status {
    case .streaming: .streaming
    case .complete: .complete
    case .stopped: .stopped
    }
  }

  private func planStatus(_ status: String) -> PMPlanStatus {
    switch status {
    case "done": .done
    case "active": .running
    default: .pending
    }
  }

  @ViewBuilder
  private func reply(_ message: AssistantMessage) -> some View {
    UI.stack(gap: .s4) {
      if let reasoning = message.reasoning {
        PMReasoningDisclosure(
          props: .init(
            children: AnyView(UI.text(reasoning, tone: .secondary, size: .sm)),
            label: "Reasoning", streaming: message.reasoningStreaming))
      }
      if let plan = message.plan {
        PMPlan(
          props: .init(
            label: plan.title,
            steps: plan.steps.enumerated().map { index, step in
              PMPlanStep(id: String(index), title: step.title, status: planStatus(step.status))
            }))
      }
      ForEach(Array(message.tools.enumerated()), id: \.offset) { _, tool in
        PMToolCall(
          props: .init(
            input: .string(tool.input), name: tool.name,
            output: tool.result.map { AnyView(UI.text($0, size: .sm)) },
            status: tool.result == nil ? .running : .done, summary: tool.result))
      }
      if !message.text.isEmpty {
        PMMarkdown(
          props: .init(
            children: message.text,
            streaming: message.status == .streaming && message.approval == nil
              && message.sources.isEmpty))
      }
      if let approval = message.approval {
        // ApprovalCard's two tones are a warning and a danger. Booking a
        // dinner is neither, so the question is a Card with two Buttons, and
        // the decision replaces them, as ApprovalCard's outcome does.
        UI.card {
          UI.stack(gap: .s3) {
            UI.heading(approval.title, level: .level3)
            UI.text(approval.summary, tone: .secondary, size: .sm)
            if let decision = message.decision {
              UI.inline(gap: .s2, align: .start, wrap: false) {
                PMIcon(props: .init(name: decision == .approved ? .confirm : .close, size: .sm))
                UI.text(decision == .approved ? approval.approved : approval.declined, size: .sm)
              }
            } else {
              UI.inline(gap: .s2) {
                PMButton(props: .init(label: words.approve, onClick: { store.approve(message.id) }))
                PMButton(
                  props: .init(
                    label: words.decline, onClick: { store.decline(message.id) },
                    appearance: .outlineNeutral))
              }
            }
          }
        }
      }
      if !message.sources.isEmpty {
        PMSourceList(
          props: .init(
            label: "Sources",
            sources: message.sources.map {
              PMCitationSource(title: $0.title, href: "https://\($0.site)", domain: $0.site)
            }))
      }
    }
  }
}
