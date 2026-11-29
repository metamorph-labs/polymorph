// The assistant: a scripted conversation. `data.json` holds three turns and a
// fallback; a suggested prompt plays its turn and anything typed plays the
// fallback. A turn is played as a list of frames, one small change each (a
// few words of reasoning, a plan, a tool call starting, its result, a few
// words of the reply), a short delay apart, so the text streams as a model's
// would. Stopping ends the turn where it is: what has arrived stays, and what
// had not (the rest of the reply, the approval, the sources) never does.

import Foundation
import Observation

/// One turn of the thread as the screen draws it.
struct AssistantMessage: Identifiable, Hashable, Sendable {
  enum Role: Sendable {
    case user, assistant
  }

  enum Status: Sendable {
    case streaming, complete, stopped
  }

  enum Decision: Sendable {
    case approved, declined
  }

  struct Tool: Hashable, Sendable {
    var name: String
    var input: String
    /// `nil` while the call runs.
    var result: String?
  }

  var id: Int
  var role: Role
  var status: Status = .complete
  var text = ""
  var reasoning: String?
  /// Whether the reasoning is still arriving.
  var reasoningStreaming = false
  var plan: AssistantScript.Plan?
  var tools: [Tool] = []
  var approval: AssistantScript.Approval?
  var decision: Decision?
  var sources: [AssistantScript.Source] = []
  /// The trip an approval books into.
  var tripId: String?
}

/// One change to the turn being played.
enum AssistantFrame: Hashable, Sendable {
  case reasoning(String)
  case reasoningEnded
  case plan(AssistantScript.Plan)
  case toolStarted(AssistantScript.ToolCall)
  case toolEnded(index: Int, result: String)
  case text(String)
  case approval(AssistantScript.Approval)
  case sources([AssistantScript.Source])
}

extension AssistantScript.Turn {
  /// The turn as frames, in the order a person sees them arrive.
  var frames: [AssistantFrame] {
    var frames: [AssistantFrame] = []
    if let reasoning {
      frames += Self.chunks(reasoning).map(AssistantFrame.reasoning)
      frames.append(.reasoningEnded)
    }
    if let plan { frames.append(.plan(plan)) }
    for (index, call) in (toolCalls ?? []).enumerated() {
      frames.append(.toolStarted(call))
      frames.append(.toolEnded(index: index, result: call.result))
    }
    frames += Self.chunks(text).map(AssistantFrame.text)
    if let approval { frames.append(.approval(approval)) }
    if let sources, !sources.isEmpty { frames.append(.sources(sources)) }
    return frames
  }

  /// A text in pieces of three words, each keeping the space or line break after it, so the
  /// pieces joined are the text.
  static func chunks(_ text: String, words: Int = 3) -> [String] {
    var pieces: [String] = []
    var piece = ""
    var count = 0
    var inWord = false
    for character in text {
      if character.isWhitespace {
        if inWord { count += 1 }
        inWord = false
      } else {
        if !inWord, count == words {
          pieces.append(piece)
          piece = ""
          count = 0
        }
        inWord = true
      }
      piece.append(character)
    }
    if !piece.isEmpty { pieces.append(piece) }
    return pieces
  }
}

@MainActor @Observable
final class AssistantStore {
  private let app: AppModel
  /// Waits between two frames. The app sleeps; a test returns at once.
  private let pause: @Sendable () async -> Void

  private(set) var messages: [AssistantMessage] = []
  private(set) var pending: [AssistantFrame] = []
  private var player: Task<Void, Never>?
  var draft = ""

  init(
    app: AppModel,
    pause: @escaping @Sendable () async -> Void = { try? await Task.sleep(for: .milliseconds(90)) }
  ) {
    self.app = app
    self.pause = pause
  }

  var suggestions: [AssistantScript.Suggestion] { app.data.assistant.suggestions }

  /// Whether a turn is arriving.
  var streaming: Bool { messages.last?.status == .streaming }

  /// Sends a prompt: a suggested one plays its turn, anything else the fallback.
  func send(_ prompt: String) {
    let text = prompt.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, !streaming else { return }
    draft = ""
    let script = app.data.assistant
    let key = script.suggestions.first { $0.prompt == text }?.id ?? "fallback"
    guard let turn = script.turns[key] ?? script.turns["fallback"] else { return }
    messages.append(AssistantMessage(id: messages.count, role: .user, text: text))
    messages.append(
      AssistantMessage(
        id: messages.count, role: .assistant, status: .streaming, tripId: turn.tripId))
    pending = turn.frames
    player = Task { [weak self] in
      while let self, !Task.isCancelled, self.streaming {
        await self.pause()
        if Task.isCancelled { return }
        self.advance()
      }
    }
  }

  /// Applies the next frame; the turn is complete when none is left.
  func advance() {
    guard streaming, let last = messages.indices.last else { return }
    guard !pending.isEmpty else {
      messages[last].status = .complete
      return
    }
    switch pending.removeFirst() {
    case .reasoning(let piece):
      messages[last].reasoning = (messages[last].reasoning ?? "") + piece
      messages[last].reasoningStreaming = true
    case .reasoningEnded:
      messages[last].reasoningStreaming = false
    case .plan(let plan):
      messages[last].plan = plan
    case .toolStarted(let call):
      messages[last].tools.append(.init(name: call.name, input: call.input, result: nil))
    case .toolEnded(let index, let result):
      if messages[last].tools.indices.contains(index) {
        messages[last].tools[index].result = result
      }
    case .text(let piece):
      messages[last].text += piece
    case .approval(let approval):
      messages[last].approval = approval
    case .sources(let sources):
      messages[last].sources = sources
    }
    if pending.isEmpty { messages[last].status = .complete }
  }

  /// Ends the turn where it is.
  func stop() {
    player?.cancel()
    player = nil
    pending = []
    guard streaming, let last = messages.indices.last else { return }
    messages[last].status = .stopped
    messages[last].reasoningStreaming = false
    // A call that had not answered never will.
    messages[last].tools.removeAll { $0.result == nil }
  }

  /// Books what an approval card offers, into the trip its turn names.
  func approve(_ id: Int) {
    guard let index = messages.firstIndex(where: { $0.id == id }),
      let approval = messages[index].approval, messages[index].decision == nil
    else { return }
    messages[index].decision = .approved
    if let trip = messages[index].tripId {
      app.add(approval.adds, spending: approval.spends, to: trip)
    }
  }

  func decline(_ id: Int) {
    guard let index = messages.firstIndex(where: { $0.id == id }),
      messages[index].approval != nil, messages[index].decision == nil
    else { return }
    messages[index].decision = .declined
  }
}
