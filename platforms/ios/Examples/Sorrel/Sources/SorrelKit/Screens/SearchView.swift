// Emitted from a screen spec (`polymorph-screen/1`): `SearchView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SearchView` shows. `loadStatus` says which of the four load states it is in.
struct SearchModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: SearchWords
  var query: String
  /// The address the mail is from.
  var from: String?
  var people: [PMComboboxOption]
  var labelId: String?
  var labels: [PMSelectOptionEntry]
  var dates: PMDateRange?
  var attachment: PMCheckedState
  var filtered: Bool
  /// Whether there are words or a filter to search by.
  var asked: Bool
  var hasRecent: Bool
  var recents: [RecentRow]
  var found: String
  /// The words searched for, each marked where it is found.
  var terms: PMChoiceValue
  var hits: [SearchRow]
  var hasMore: Bool
  var position: String
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `SearchView`, one closure per action.
struct SearchActions {
  let onQueryChange: @MainActor (String) -> Void
  /// Keeps the words among the recent searches.
  let onSubmit: @MainActor () -> Void
  let onFromChange: @MainActor (String?) -> Void
  let onLabelChange: @MainActor (String?) -> Void
  let onDatesChange: @MainActor (PMDateRange?) -> Void
  let onAttachmentChange: @MainActor (PMCheckedState) -> Void
  let onReset: @MainActor () -> Void
  let onRecent: @MainActor (String) -> Void
  let onClearRecent: @MainActor () -> Void
  let onOpen: @MainActor (String) -> Void
  let onMore: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Search over every conversation but the trash: the words, then who it is from, its label, its
/// dates and whether it has a file; the conversations found, newest first.
@MainActor
struct SearchView: View {
  let model: SearchModel
  let actions: SearchActions

  var body: some View {
    PMSearchPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        search: AnyView(
          PMSearchInput(
            props: .init(
              value: model.query,
              onChange: actions.onQueryChange,
              placeholder: model.words.placeholder,
              clearLabel: model.words.clear,
              ariaLabel: model.words.label
            )
          )
        ),
        searchLabel: model.words.label,
        emptyState: model.emptyState,
        description: model.words.description,
        onSubmit: actions.onSubmit,
        filters: AnyView(
          PMStack(
            props: .init(
              gap: .s3,
              children: AnyView(
                Group {
                  PMCombobox(
                    props: .init(
                      options: model.people,
                      value: model.from,
                      onChange: actions.onFromChange,
                      emptyMessage: model.words.fromEmpty,
                      clearable: true,
                      placeholder: model.words.fromPlaceholder,
                      ariaLabel: model.words.from
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.labels,
                      placeholder: model.words.anyLabel,
                      emptyOption: model.words.anyLabel,
                      value: model.labelId,
                      onChange: actions.onLabelChange,
                      ariaLabel: model.words.label_
                    )
                  )
                  PMDateRangePicker(
                    props: .init(
                      value: model.dates,
                      onChange: actions.onDatesChange,
                      locale: "en-GB",
                      clearable: true,
                      ariaLabel: model.words.dates
                    )
                  )
                  PMInline(
                    props: .init(
                      gap: .s3,
                      align: .center,
                      justify: .between,
                      wrap: true,
                      children: AnyView(
                        Group {
                          PMCheckbox(
                            props: .init(
                              label: model.words.attachment,
                              checked: model.attachment,
                              onCheckedChange: actions.onAttachmentChange
                            )
                          )
                          if model.filtered {
                            PMButton(
                              props: .init(
                                label: model.words.reset,
                                appearance: .ghostNeutral,
                                size: .sm,
                                onClick: actions.onReset
                              )
                            )
                          }
                        }
                      )
                    )
                  )
                }
              )
            )
          )
        ),
        stickySearch: true,
        children: !model.asked
          ? AnyView(
            PMStack(
              props: .init(
                gap: .s4,
                children: AnyView(
                  Group {
                    PMStack(
                      props: .init(
                        gap: .s1,
                        children: AnyView(
                          Group {
                            PMText(
                              props: .init(
                                children: AnyView(Text(verbatim: model.words.startTitle))
                              )
                            )
                            PMText(
                              props: .init(
                                size: .sm,
                                tone: .secondary,
                                children: AnyView(Text(verbatim: model.words.startDescription))
                              )
                            )
                          }
                        )
                      )
                    )
                    if model.hasRecent {
                      PMCard(
                        props: .init(
                          title: model.words.recent,
                          headingLevel: .headingLevel2,
                          as: .section,
                          children: AnyView(
                            PMStack(
                              props: .init(
                                gap: .s3,
                                children: AnyView(
                                  Group {
                                    PMList(
                                      props: .init(
                                        label: model.words.recent,
                                        children: AnyView(
                                          ForEach(model.recents, id: \.query) { recent in
                                            PMList.Item(
                                              props: .init(
                                                title: recent.query,
                                                onSelect: { actions.onRecent(recent.query) },
                                                leading: AnyView(
                                                  PMIcon(props: .init(name: .time, size: .sm))
                                                )
                                              )
                                            )
                                          }
                                        )
                                      )
                                    )
                                    PMInline(
                                      props: .init(
                                        children: AnyView(
                                          PMButton(
                                            props: .init(
                                              label: model.words.clearRecent,
                                              appearance: .ghostNeutral,
                                              size: .sm,
                                              onClick: actions.onClearRecent
                                            )
                                          )
                                        )
                                      )
                                    )
                                  }
                                )
                              )
                            )
                          )
                        )
                      )
                    }
                  }
                )
              )
            )
          )
          : model.asked
          ? AnyView(
            PMStack(
              props: .init(
                gap: .s4,
                children: AnyView(
                  Group {
                    PMText(
                      props: .init(
                        size: .sm,
                        tone: .secondary,
                        children: AnyView(Text(verbatim: model.found))
                      )
                    )
                    ForEach(model.hits, id: \.id) { hit in
                      PMCard(
                        props: .init(
                          as: .article,
                          href: hit.href,
                          label: hit.label,
                          onNavigate: actions.onOpen,
                          children: AnyView(
                            PMStack(
                              props: .init(
                                gap: .s1,
                                children: AnyView(
                                  Group {
                                    PMInline(
                                      props: .init(
                                        gap: .s2,
                                        align: .center,
                                        justify: .between,
                                        children: AnyView(
                                          Group {
                                            PMText(
                                              props: .init(
                                                children: AnyView(
                                                  PMHighlight(
                                                    props: .init(
                                                      text: hit.subject,
                                                      query: model.terms,
                                                      locale: "en-GB"
                                                    )
                                                  )
                                                )
                                              )
                                            )
                                            if hit.attachment {
                                              PMIcon(
                                                props: .init(
                                                  name: .attach,
                                                  size: .sm,
                                                  label: model.words.hasAttachment
                                                )
                                              )
                                            }
                                          }
                                        )
                                      )
                                    )
                                    PMText(
                                      props: .init(
                                        size: .sm,
                                        tone: .secondary,
                                        children: AnyView(Text(verbatim: hit.line))
                                      )
                                    )
                                    PMText(
                                      props: .init(
                                        size: .sm,
                                        lines: 2,
                                        children: AnyView(
                                          PMHighlight(
                                            props: .init(
                                              text: hit.excerpt,
                                              query: model.terms,
                                              locale: "en-GB"
                                            )
                                          )
                                        )
                                      )
                                    )
                                  }
                                )
                              )
                            )
                          )
                        )
                      )
                    }
                    PMCursorPagination(
                      props: .init(
                        hasPrevious: false,
                        hasNext: model.hasMore,
                        onNext: actions.onMore,
                        position: model.position,
                        label: model.words.more,
                        mode: .append
                      )
                    )
                  }
                )
              )
            )
          )
          : nil
      )
    )
  }
}

extension SearchActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onSubmit: {},
    onFromChange: { _ in },
    onLabelChange: { _ in },
    onDatesChange: { _ in },
    onAttachmentChange: { _ in },
    onReset: {},
    onRecent: { _ in },
    onClearRecent: {},
    onOpen: { _ in },
    onMore: {},
    onRetry: {}
  )
}
