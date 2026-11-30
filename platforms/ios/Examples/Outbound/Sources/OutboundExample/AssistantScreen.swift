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
        // The suggestions are a row over the field while it is empty: a
        // press writes one into the field, and the person sends it.
        composer: AnyView(
          PMPromptInput(
            onSubmit: { store.send($0) }, label: words.composerLabel, value: store.draft,
            onChange: { store.draft = $0 }, onStop: { store.stop() },
            streaming: store.streaming, placeholder: words.composerPlaceholder,
            suggestedPrompts: store.suggestions.map(\.prompt)))))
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

  /// A step that was running when the turn was stopped is stopped.
  private func planStatus(_ status: String, stopped: Bool) -> PMPlanStatus {
    switch status {
    case "done": .done
    case "active": stopped ? .stopped : .running
    default: .pending
    }
  }

  /// A call that had not answered when the turn was stopped is stopped.
  private func toolStatus(_ tool: AssistantMessage.Tool, stopped: Bool) -> PMToolCallStatus {
    tool.result != nil ? .done : stopped ? .stopped : .running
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
              PMPlanStep(
                id: String(index), title: step.title,
                status: planStatus(step.status, stopped: message.status == .stopped))
            }))
      }
      ForEach(Array(message.tools.enumerated()), id: \.offset) { _, tool in
        PMToolCall(
          props: .init(
            name: tool.name, status: toolStatus(tool, stopped: message.status == .stopped),
            summary: tool.result,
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
        PMApprovalCard(
          title: approval.title,
          onApprove: { store.approve(message.id) },
          onDeny: { store.decline(message.id) },
          description: approval.summary,
          tone: .neutral,
          decision: message.decision.map { $0 == .approved ? .approved : .denied },
          approveLabel: words.approve,
          denyLabel: words.decline,
          messages: PMApprovalCardMessages(approved: approval.approved, denied: approval.declined))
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
