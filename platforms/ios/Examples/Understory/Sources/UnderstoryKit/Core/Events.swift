// What a reply is made of. A reply arrives as events, each one a small change to
// the reply's message or to the artifact it is writing, and `apply` makes that
// change (`apps/research/src/logic/engine/events.ts`).

import Foundation

public enum TurnEvent: Sendable {
  /// Reasoning that arrives. The first one opens the reasoning.
  case reasoning(String)
  /// The reasoning is over, after this many seconds.
  case reasoned(seconds: Int)
  case plan(steps: [(id: String, title: String)])
  case step(id: String, status: StepStatus, description: String? = nil)
  /// A tool call starts. With `approval`, it waits for the person's answer first.
  case tool(
    id: String, name: String, summary: String, icon: String? = nil, input: JSONValue? = nil,
    approval: Bool = false)
  case tooled(
    id: String, status: ToolStatus, output: String? = nil, duration: String? = nil,
    message: String? = nil)
  /// The passages the reply cites, in the order its `[n]` marks number them.
  case sources([Cite])
  case text(String)
  /// An artifact opens: a new one, or with `artifactId` a new version of one that exists.
  case openArtifact(
    artifactId: String? = nil, title: String, kind: ArtifactKind, meta: ArtifactMeta? = nil,
    note: String)
  case artifactText(String)
  case artifactDone
  /// A request for the person's permission. The run waits after it.
  case approval(
    id: String, title: String, description: String, detail: String, tone: String,
    approveLabel: String,
    denyLabel: String)
  case fail
  case done
}

/// An event and how long after the one before it happens, in milliseconds.
public struct Timed: Sendable {
  public var wait: Int
  public var event: TurnEvent

  public init(wait: Int, event: TurnEvent) {
    self.wait = wait
    self.event = event
  }
}

/// A turn: what happens, and after an approval what happens on each answer.
public struct Script: Sendable {
  public var intent: Intent
  public var steps: [Timed]
  public var after: [Decision: [Timed]]?

  public init(intent: Intent, steps: [Timed], after: [Decision: [Timed]]? = nil) {
    self.intent = intent
    self.steps = steps
    self.after = after
  }
}

/// The message a turn's events change.
public struct Ref: Hashable, Sendable {
  public var conversationId: String
  public var messageId: String

  public init(conversationId: String, messageId: String) {
    self.conversationId = conversationId
    self.messageId = messageId
  }
}

public enum Events {
  private static func onConversation(
    _ workspace: Workspace, _ id: String, _ change: (Conversation) -> Conversation
  ) -> Workspace {
    var changed = false
    let next = workspace.conversations.map { held -> Conversation in
      guard held.id == id else { return held }
      let made = change(held)
      if made != held { changed = true }
      return made
    }
    guard changed else { return workspace }
    var out = workspace
    out.conversations = next
    return out
  }

  private static func onMessage(_ workspace: Workspace, _ ref: Ref, _ change: (Message) -> Message)
    -> Workspace
  {
    onConversation(workspace, ref.conversationId) { Tree.amend($0, ref.messageId, change) }
  }

  public static func messageOf(_ workspace: Workspace, _ ref: Ref) -> Message? {
    workspace.conversation(ref.conversationId)?.messages.first { $0.id == ref.messageId }
  }

  private static func onParts(_ message: Message, _ change: (Part) -> Part) -> Message {
    var next = message
    next.parts = message.parts.map(change)
    return next
  }

  /// The artifact part a reply wrote last, which is the one its artifact events write to.
  private static func openArtifact(_ message: Message) -> Part.ArtifactRef? {
    message.parts.last { $0.asArtifactRef != nil }?.asArtifactRef
  }

  private static func onVersion(
    _ workspace: Workspace, _ message: Message?, _ change: (Artifact, Int) -> Artifact?
  ) -> Workspace {
    guard let message, let part = openArtifact(message) else { return workspace }
    var out = workspace
    out.artifacts = workspace.artifacts.compactMap {
      $0.id != part.artifactId ? $0 : change($0, part.version)
    }
    return out
  }

  private static func withVersions(
    _ artifact: Artifact, _ change: (Version) -> Version, at number: Int
  ) -> Artifact {
    var next = artifact
    next.versions = artifact.versions.map { $0.number == number ? change($0) : $0 }
    return next
  }

  /// The artifact id a reply's new artifact takes. A reply writes at most one new artifact.
  public static func artifactIdFor(_ messageId: String) -> String { "art-\(messageId)" }

  /// The workspace after one event of a reply. An event for a message that is gone changes nothing.
  public static func apply(_ workspace: Workspace, _ ref: Ref, _ event: TurnEvent, at: Date)
    -> Workspace
  {
    guard let message = messageOf(workspace, ref) else { return workspace }
    switch event {
    case .reasoning(let text):
      return onMessage(workspace, ref) { held in
        var next = held
        if case .reasoning(var last) = held.parts.last, last.seconds == nil {
          last.text += text
          next.parts[next.parts.count - 1] = .reasoning(last)
        } else {
          next.parts.append(.reasoning(Part.Reasoning(text: text, seconds: nil)))
        }
        return next
      }
    case .reasoned(let seconds):
      return onMessage(workspace, ref) { held in
        onParts(held) { part in
          guard case .reasoning(var reasoning) = part, reasoning.seconds == nil else { return part }
          reasoning.seconds = seconds
          return .reasoning(reasoning)
        }
      }
    case .plan(let steps):
      return onMessage(workspace, ref) { held in
        var next = held
        next.parts.append(
          .plan(
            Part.Plan(steps: steps.map { PlanStep(id: $0.id, title: $0.title, status: .pending) })))
        return next
      }
    case .step(let id, let status, let description):
      return onMessage(workspace, ref) { held in
        onParts(held) { part in
          guard case .plan(var plan) = part else { return part }
          plan.steps = plan.steps.map { step in
            guard step.id == id else { return step }
            var next = step
            next.status = status
            next.description = description ?? step.description
            return next
          }
          return .plan(plan)
        }
      }
    case .tool(let id, let name, let summary, let icon, let input, let approval):
      return onMessage(workspace, ref) { held in
        var next = held
        next.parts.append(
          .tool(
            Part.Tool(
              id: id, name: name, summary: summary, icon: icon ?? "tool",
              status: approval ? .approval : .running,
              input: input)))
        return next
      }
    case .tooled(let id, let status, let output, let duration, let message):
      return onMessage(workspace, ref) { held in
        onParts(held) { part in
          guard case .tool(var tool) = part, tool.id == id else { return part }
          tool.status = status
          tool.output = output ?? tool.output
          tool.duration = duration ?? tool.duration
          tool.message = message ?? tool.message
          return .tool(tool)
        }
      }
    case .sources(let cites):
      return onMessage(workspace, ref) { held in
        var next = held
        next.cites = cites
        return next
      }
    case .text(let text):
      return onMessage(workspace, ref) { held in
        var next = held
        if case .text(var last) = held.parts.last {
          last.text += text
          next.parts[next.parts.count - 1] = .text(last)
        } else {
          next.parts.append(.text(Part.Text(text: text)))
        }
        return next
      }
    case .openArtifact(let artifactId, let title, let kind, let meta, let note):
      guard let conversation = workspace.conversation(ref.conversationId) else { return workspace }
      let existing = artifactId.flatMap { workspace.artifact($0) }
      let id = existing?.id ?? artifactIdFor(ref.messageId)
      let last = existing?.latest
      let number = (last?.number ?? 0) + 1
      let version = Version(
        number: number,
        at: at,
        by: "assistant",
        note: note,
        text: "",
        meta: (last?.meta ?? ArtifactMeta()).with(meta),
        streaming: true
      )
      var out = workspace
      if existing == nil {
        out.artifacts.append(
          Artifact(
            id: id, projectId: conversation.projectId, conversationId: conversation.id,
            title: title, kind: kind,
            versions: [version]))
      } else {
        out.artifacts = workspace.artifacts.map { artifact in
          guard artifact.id == id else { return artifact }
          var next = artifact
          next.versions.append(version)
          return next
        }
      }
      return onMessage(out, ref) { held in
        var next = held
        next.parts.append(.artifactRef(Part.ArtifactRef(artifactId: id, version: number)))
        return next
      }
    case .artifactText(let text):
      return onVersion(workspace, message) { artifact, number in
        withVersions(
          artifact,
          { version in
            var next = version
            next.text += text
            return next
          }, at: number)
      }
    case .artifactDone:
      return onVersion(workspace, message) { artifact, number in
        withVersions(
          artifact,
          { version in
            var next = version
            next.streaming = false
            return next
          }, at: number)
      }
    case .approval(
      let id, let title, let description, let detail, let tone, let approveLabel, let denyLabel):
      return onMessage(workspace, ref) { held in
        var next = held
        next.status = .waiting
        next.parts.append(
          .approval(
            Part.Approval(
              id: id, title: title, description: description, detail: detail, tone: tone,
              approveLabel: approveLabel,
              denyLabel: denyLabel)))
        return next
      }
    case .fail:
      return settle(workspace, ref, .error)
    case .done:
      return onMessage(workspace, ref) { held in
        var next = onParts(held) { part in
          guard case .reasoning(var reasoning) = part, reasoning.seconds == nil else { return part }
          reasoning.seconds = 1
          return .reasoning(reasoning)
        }
        next.status = .complete
        return next
      }
    }
  }

  /// The workspace after a reply ends before its script does: the person stopped it, or it
  /// failed. Nothing keeps a running mark. A tool that was running is stopped, a step that was
  /// running is stopped and the steps after it are skipped, and a version being written is kept
  /// as far as it got, or dropped when nothing of it had arrived.
  public static func settle(_ workspace: Workspace, _ ref: Ref, _ status: MessageStatus)
    -> Workspace
  {
    guard let message = messageOf(workspace, ref), message.status.running else { return workspace }
    var dropped: (id: String, version: Int)?
    let closed = onVersion(workspace, message) { artifact, number in
      guard let version = artifact.versions.first(where: { $0.number == number }), version.streaming
      else {
        return artifact
      }
      if version.text.isBlank {
        dropped = (artifact.id, number)
        var next = artifact
        next.versions = artifact.versions.filter { $0.number != number }
        return next.versions.isEmpty ? nil : next
      }
      return withVersions(
        artifact,
        { held in
          var next = held
          next.streaming = false
          next.partial = true
          return next
        }, at: number)
    }
    return onMessage(closed, ref) { held in
      var next = held
      next.status = status
      next.parts = held.parts
        .filter { part in
          guard let dropped, case .artifactRef(let written) = part else { return true }
          return !(written.artifactId == dropped.id && written.version == dropped.version)
        }
        .map { part in
          switch part {
          case .reasoning(var reasoning):
            if reasoning.seconds == nil { reasoning.seconds = 1 }
            return .reasoning(reasoning)
          case .tool(var tool):
            if tool.status == .running || tool.status == .approval { tool.status = .stopped }
            return .tool(tool)
          case .plan(var plan):
            plan.steps = plan.steps.map { step in
              var step = step
              switch step.status {
              case .running: step.status = status == .error ? .error : .stopped
              case .pending: step.status = .skipped
              default: break
              }
              return step
            }
            return .plan(plan)
          case .approval(var approval):
            if approval.decision == nil { approval.decision = .denied }
            return .approval(approval)
          default:
            return part
          }
        }
      return next
    }
  }

  /// The workspace after the person answers the approval a reply waits on. The reply goes on.
  public static func decide(_ workspace: Workspace, _ ref: Ref, _ decision: Decision) -> Workspace {
    onMessage(workspace, ref) { held in
      guard held.status == .waiting else { return held }
      var next = onParts(held) { part in
        guard case .approval(var approval) = part, approval.decision == nil else { return part }
        approval.decision = decision
        return .approval(approval)
      }
      next.status = .streaming
      return next
    }
  }

  /// The workspace after a whole script, with no waits.
  public static func play(
    _ workspace: Workspace, _ ref: Ref, _ script: Script, at: Date, decision: Decision = .approved
  ) -> Workspace {
    var next = workspace
    for timed in script.steps { next = apply(next, ref, timed.event, at: at) }
    if let after = script.after {
      next = decide(next, ref, decision)
      for timed in after[decision] ?? [] { next = apply(next, ref, timed.event, at: at) }
    }
    return next
  }
}
