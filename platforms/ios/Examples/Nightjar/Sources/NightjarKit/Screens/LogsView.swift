// Emitted from a screen spec (`polymorph-screen/1`): `LogsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `LogsView` shows. `loadStatus` says which of the four load states it is in.
struct LogsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: LogsWords
  var description: String
  var query: String
  var level: String
  var levels: [PMSegmentedControlOption]
  var wrap: Bool
  /// Every service and all of them together, with the lines each holds.
  var streams: [StreamRow]
  /// Whether a stream is picked, so the detail shows.
  var hasStream: Bool
  /// Whether the filter leaves the picked stream no lines.
  var noneMatch: Bool
  var noneBody: String
  var logLabel: String
  var lines: [PMLogLine]
  var streaming: Bool
  var logMessages: PMLogViewMessages
  /// Whether the tail is paused.
  var paused: Bool
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `LogsView`, one closure per action.
struct LogsActions {
  let onQueryChange: @MainActor (String) -> Void
  let onLevelChange: @MainActor (String) -> Void
  let onWrapChange: @MainActor (Bool) -> Void
  let onOpenStream: @MainActor (String) -> Void
  let onClearFilter: @MainActor () -> Void
  let onToggleTail: @MainActor () -> Void
  let onBack: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The live tail: the streams, each service or all of them, beside the lines of the one picked,
/// filtered by text and level.
@MainActor
struct LogsView: View {
  let model: LogsModel
  let actions: LogsActions

  var body: some View {
    PMMasterDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        list: AnyView(
          PMStack(
            props: .init(
              gap: .s4,
              p: .s4,
              children: AnyView(
                Group {
                  PMSearchInput(
                    props: .init(
                      value: model.query,
                      onChange: actions.onQueryChange,
                      placeholder: model.words.searchPlaceholder,
                      size: .sm,
                      ariaLabel: model.words.search
                    )
                  )
                  PMSegmentedControl(
                    props: .init(
                      options: model.levels,
                      label: model.words.level,
                      value: model.level,
                      onChange: actions.onLevelChange,
                      size: .sm
                    )
                  )
                  PMSwitch(
                    props: .init(
                      label: model.words.wrap,
                      checked: model.wrap,
                      onCheckedChange: actions.onWrapChange
                    )
                  )
                  PMList(
                    props: .init(
                      label: model.words.streams,
                      children: AnyView(
                        ForEach(model.streams, id: \.id) { stream in
                          PMList.Item(
                            props: .init(
                              title: stream.title,
                              description: stream.line,
                              onSelect: { actions.onOpenStream(stream.id) },
                              current: stream.current,
                              trailing: stream.hasErrors
                                ? AnyView(
                                  PMBadge(props: .init(tone: .danger, children: stream.errors))
                                )
                                : nil
                            )
                          )
                        }
                      )
                    )
                  )
                }
              )
            )
          )
        ),
        listLabel: model.words.streams,
        emptyState: model.emptyState,
        backLabel: model.words.back,
        onBack: actions.onBack,
        description: model.description,
        actions: model.paused
          ? AnyView(
            PMButton(
              props: .init(
                label: model.words.resume,
                appearance: .outlineNeutral,
                icon: .run,
                onClick: actions.onToggleTail
              )
            )
          )
          : !model.paused
          ? AnyView(
            PMButton(
              props: .init(
                label: model.words.pause,
                appearance: .outlineNeutral,
                icon: .pause,
                onClick: actions.onToggleTail
              )
            )
          )
          : nil,
        detail: model.hasStream
          ? AnyView(
            Group {
              if model.noneMatch {
                PMEmptyState(
                  props: .init(
                    title: model.words.noneTitle,
                    icon: .filter,
                    description: model.noneBody,
                    action: AnyView(
                      PMButton(
                        props: .init(
                          label: model.words.clear,
                          appearance: .softAccent,
                          onClick: actions.onClearFilter
                        )
                      )
                    )
                  )
                )
              } else {
                PMLogView(
                  props: .init(
                    label: model.logLabel,
                    lines: model.lines,
                    streaming: model.streaming,
                    wrap: model.wrap,
                    messages: model.logMessages
                  )
                )
              }
            }
          )
          : nil
      )
    )
  }
}

extension LogsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onLevelChange: { _ in },
    onWrapChange: { _ in },
    onOpenStream: { _ in },
    onClearFilter: {},
    onToggleTail: {},
    onBack: {},
    onRetry: {}
  )
}
