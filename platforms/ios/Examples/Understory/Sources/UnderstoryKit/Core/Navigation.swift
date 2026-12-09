// Where the app can be: one of the four tabs, and the screens opened over each
// (`apps/research/src/router.ts`).

import Foundation

public enum Tab: String, CaseIterable, Hashable, Sendable {
  case projects, artifacts, history, settings
}

/// The tabs a project's page shows.
public enum ProjectTab: String, CaseIterable, Hashable, Sendable {
  case conversations, sources, artifacts
}

public enum Destination: Hashable, Sendable {
  case projectView(projectId: String, tab: ProjectTab = .conversations)
  /// A conversation, or a new one when no conversation has the id yet: the first prompt creates it.
  case chat(conversationId: String, projectId: String)
  /// An artifact, at a version when `version` names one.
  case artifactView(artifactId: String, version: Int? = nil)
  /// A source, with a cited paragraph marked when `paragraph` names one (counted from 0).
  case sourceView(sourceId: String, paragraph: Int? = nil)
  /// The project form: a new project when `projectId` is nil.
  case projectForm(projectId: String? = nil)
  case addSources(projectId: String)
}
