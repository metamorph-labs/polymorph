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
        loadStatus: app.shown(.ready),
        onRetry: { app.retry() },
        title: words.title,
        thread: AnyView(
          PMChatThread(
            props: .init(
              label: words.title,
              empty: AnyView(
                PMEmptyState(
                  props: .init(
                    title: words.emptyTitle, icon: .comment, description: words.emptyBody))),
              streaming: store.streaming,
              children: store.messages.isEmpty
                ? nil
                : AnyView(ForEach(store.messages) { message in turn(message) })))),
        composer: AnyView(
          PMStack(gap: .s3) {
            // The suggestions wrap under an empty thread. After the first
            // turn they are one row that scrolls sideways, so they stay in
            // reach and take one line from the thread. The row scrolls in
            // SwiftUI's own scroll view: with ScrollArea around it, Xcode's
            // accessibility audit of this screen does not finish.
            if store.messages.isEmpty {
              PMInline(gap: .s2, align: .center, wrap: true) { suggestions }
            } else {
              ScrollView(.horizontal) {
                PMInline(gap: .s2, align: .center, wrap: false) { suggestions }
              }
              .scrollIndicators(.hidden)
            }
            PMPromptInput(
              props: .init(
                onSubmit: { store.send($0) }, label: words.composerLabel, value: store.draft,
                onChange: { store.draft = $0 }, onStop: { store.stop() },
                streaming: store.streaming, placeholder: words.composerPlaceholder))
          })))
  }

  @ViewBuilder
  private var suggestions: some View {
    ForEach(store.suggestions) { suggestion in
      PMButton(
        props: .init(
          label: suggestion.prompt, appearance: .softAccent, size: .sm, disabled: store.streaming,
          onClick: { store.send(suggestion.prompt) }))
    }
  }

  @ViewBuilder
  private func turn(_ message: AssistantMessage) -> some View {
    switch message.role {
    case .user:
      PMChatMessage(
        props: .init(
          role: .user, author: app.name, children: AnyView(PMText(message.text))))
    case .assistant:
      PMChatMessage(
        props: .init(
          role: .assistant, author: words.title, status: status(message.status),
          children: AnyView(reply(message))))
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
    PMStack(gap: .s4) {
      if let reasoning = message.reasoning {
        PMReasoningDisclosure(
          props: .init(
            label: "Reasoning", streaming: message.reasoningStreaming,
            children: AnyView(PMText(reasoning, size: .sm, tone: .secondary))))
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
            name: tool.name, status: tool.result == nil ? .running : .done, summary: tool.result,
            input: .string(tool.input),
            output: tool.result.map { AnyView(PMText($0, size: .sm)) }))
      }
      if !message.text.isEmpty {
        PMMarkdown(
          props: .init(
            streaming: message.status == .streaming && message.approval == nil
              && message.sources.isEmpty,
            children: message.text))
      }
      if let approval = message.approval {
        // ApprovalCard's two tones are a warning and a danger. Booking a
        // dinner is neither, so the question is a Card with two Buttons, and
        // the decision replaces them, as ApprovalCard's outcome does.
        PMCard {
          PMStack(gap: .s3) {
            PMHeading(approval.title, level: .level3)
            PMText(approval.summary, size: .sm, tone: .secondary)
            if let decision = message.decision {
              PMInline(gap: .s2, align: .start, wrap: false) {
                PMIcon(props: .init(name: decision == .approved ? .confirm : .close, size: .sm))
                PMText(decision == .approved ? approval.approved : approval.declined, size: .sm)
              }
            } else {
              PMInline(gap: .s2, align: .center, wrap: true) {
                PMButton(props: .init(label: words.approve, onClick: { store.approve(message.id) }))
                PMButton(
                  props: .init(
                    label: words.decline, appearance: .outlineNeutral,
                    onClick: { store.decline(message.id) }))
              }
            }
          }
        }
      }
      if !message.sources.isEmpty {
        PMSourceList(
          props: .init(
            sources: message.sources.map {
              PMCitationSource(title: $0.title, href: "https://\($0.site)", domain: $0.site)
            },
            label: "Sources"))
      }
    }
  }
}
