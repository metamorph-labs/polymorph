// PhoneInput (`design/components/phone-input.md`): a telephone number as one
// E.164 string, entered as a country and a national number. It is a row of
// two members, `space.2` apart, as on the web: Combobox for the country, the
// sheet or popover of the regions whose search field filters them by name or
// by calling code, and Input for the number, a text field with the phone
// keyboard and the telephone number content type, so the system offers the
// person's number. The country takes the row's room first, up to the
// recipe's width (`PMRecipe.phoneCountryWidth` × `space.10`), and the number
// the rest. Each part has a floor: the country's holds a calling code of four
// characters with its plus sign (`PMRecipe.phoneCodeEms` of the type size,
// beside the frame's padding, its gap and the chevron), the number's fourteen
// digits (`PMRecipe.phoneNumberEms`). Both grow with Dynamic Type. A row that
// cannot hold both floors wraps: the number goes under the country, `space.2`
// below it, and each takes the row's width, so neither the code nor the
// number is cut. Each option is the calling code,
// a left-to-right isolate, then the region's name in `locale` from
// Foundation (`+44 United Kingdom`); without `countries` every region is
// offered, sorted by name in the locale, and a value whose country the list
// lacks puts that country first.
//
// The model is the engine's, in `PolymorphUI+Phones.swift`, with the calling
// codes generated from the engine's table (`Generated/Phones.swift`). Typing
// keeps digits only, or a `+` and digits for a number written with its calling
// code, up to the E.164 limit. The number is committed when the field loses
// focus, when a Button or ProviderButton is pressed (before the press's own
// action, because a tap moves no focus and the phone pad has no Return key:
// `PMEditing`), when a country is chosen, and at once when a number written
// with a calling code the table holds arrives whole, pasted or filled by the
// system: a trunk zero is dropped where the country dials one, and a shared
// calling code keeps the country the field shows when it dials it. `onChange`
// reports only a value that differs from the one the field holds, and the empty
// string while the national number has no digits. `defaultCountry`, else the
// first of `countries`, else the United States, is the country before the value
// names one. `readOnly` shows the country as a read-only Input, Combobox having
// no read-only state, and the number as selectable text. `value` with
// `onChange` is the controlled pair.
//
// The country is named by `messages.country` and then the field's name ("Country
// calling code, Phone"), so two phone fields name their country controls apart;
// the number is named by `ariaLabel` or its FormField's label. A FormField's
// description, error and `invalid` reach both controls through the field
// context. `name`, `id`, `ariaRequired` and the `aria-*by` ids have no SwiftUI
// counterpart.

import PolymorphTokens
import SwiftUI

public struct PMPhoneInput: PMPhoneInputRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmField) private var field
  @Environment(\.locale) private var environmentLocale
  /// How much Dynamic Type grows body text, which the floors' text grows with: 1 at the default size.
  @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 1
  /// The committed value while the app does not hold it.
  @State private var kept: String
  /// The country the reader last chose: the empty value's country, and the
  /// one a shared calling code keeps.
  @State private var chosen: String
  /// The national text being edited, until it commits.
  @State private var draft: String?
  private let props: PMPhoneInputProps

  public init(props: PMPhoneInputProps) {
    self.props = props
    let kept = props.defaultValue ?? ""
    _kept = State(initialValue: kept)
    _chosen = State(
      initialValue: PMPhones.read(
        props.value ?? kept,
        country: PMPhones.defaultCountry(props.defaultCountry, props.countries),
        countries: props.countries
      ).country)
  }

  public var body: some View {
    let size = props.size ?? .md
    let disabled = props.disabled ?? false
    let readOnly = props.readOnly ?? false
    let invalid = (props.invalid ?? false) || (field?.invalid ?? false)
    let drawn = PMPhones.read(current, country: chosen, countries: props.countries)
    let country = drawn.country
    let national = draft ?? drawn.national
    let options = PMPhones.options(locale: locale, countries: props.countries, include: country)
    let space = theme.defaultDensity.space
    let metrics = PMControlMetrics(size, theme)

    let typeSize = metrics.text.size * textScale
    PMPhoneRow(
      gap: space.s2, country: space.s10 * PMRecipe.phoneCountryWidth,
      code: typeSize * PMRecipe.phoneCodeEms + metrics.padding * 2 + metrics.gap
        + theme.icon.size[size],
      number: typeSize * PMRecipe.phoneNumberEms + metrics.padding * 2
    ) {
      countryControl(
        country: country, national: national, options: options, size: size, disabled: disabled,
        readOnly: readOnly, invalid: invalid
      )
      PMInput(
        props: PMInputProps(
          size: size, invalid: invalid, disabled: disabled, readOnly: readOnly, value: national,
          onChange: { type($0, country: country, national: national) }, type: .tel,
          autoComplete: "tel-national", onBlur: { commitDraft(country: country) },
          ariaLabel: props.ariaLabel))
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    // A press of a Button commits the number being typed before its action.
    .pmHoldsCommit(draft != nil) { commitDraft(country: country) }
    .accessibilityElement(children: .contain)
    .pmMember(
      "PhoneInput",
      attributes(
        size, country: country, invalid: invalid, disabled: disabled, readOnly: readOnly,
        options: options))
    .preference(key: PMFieldControlKey.self, value: PMFieldControl(disabled: disabled))
  }

  /// The country: Combobox, or while read-only a read-only Input showing it.
  @ViewBuilder
  private func countryControl(
    country: String, national: String, options: [PMPhoneOption], size: PMControlSize,
    disabled: Bool, readOnly: Bool, invalid: Bool
  ) -> some View {
    let label = options.first { $0.region == country }?.label ?? ""
    if readOnly {
      PMInput(
        props: PMInputProps(
          size: size, invalid: invalid, disabled: disabled, readOnly: true, value: label,
          ariaLabel: countryName))
    } else {
      PMCombobox(
        props: PMComboboxProps(
          options: options.map { PMComboboxOption(value: $0.region, label: $0.label) },
          value: country,
          onChange: { next in
            if let next { commit(next, national) }
          },
          messages: PMComboboxMessages(
            showOptions: props.messages?.showCountries ?? PMStrings.phoneInputShowCountries,
            options: props.messages?.countriesShown
              ?? { PMStrings.phoneInputCountriesShown(count: $0) }),
          emptyMessage: props.messages?.noCountry ?? PMStrings.phoneInputNoCountry,
          size: size,
          disabled: disabled,
          invalid: invalid,
          ariaLabel: countryName))
    }
  }

  /// The value the field holds: the controlled `value` when given, otherwise
  /// its own.
  private var current: String {
    props.value ?? kept
  }

  private var locale: Locale {
    props.locale.map(Locale.init(identifier:)) ?? environmentLocale
  }

  /// The country control's name: its own word, then the field's.
  private var countryName: String {
    let own = props.messages?.country ?? PMStrings.phoneInputCountry
    guard let name = props.ariaLabel ?? field?.label, !name.isEmpty else { return own }
    return "\(own), \(name)"
  }

  /// Text typed, pasted or filled into the number. A number written with a
  /// calling code the table holds that arrives whole commits at once, as a
  /// paste does on the web; anything else is kept as `PMPhones.draft` keeps it.
  private func type(_ text: String, country: String, national: String) {
    // A number written with its calling code replaces the digits the field
    // held, as a paste does on the web, wherever in them it arrives.
    let whole = text.count - national.count > 1
    if whole, let plus = text.firstIndex(of: "+") {
      let written = String(text[plus...])
      if !PMPhones.commit(country, written, countries: props.countries).value.isEmpty {
        commit(country, written)
        return
      }
    }
    draft = PMPhones.draft(text, country)
  }

  private func commitDraft(country: String) {
    if let draft { commit(country, draft) }
  }

  /// The reader's commit: the country and the national text become the value.
  private func commit(_ country: String, _ text: String) {
    let result = PMPhones.commit(country, text, countries: props.countries)
    chosen = result.country
    // A number whose calling code the table lacks reports nothing and stays as typed.
    draft = result.value.isEmpty && !result.national.isEmpty ? result.national : nil
    guard result.value != current else { return }
    kept = result.value
    props.onChange?(result.value)
  }

  private func attributes(
    _ size: PMControlSize, country: String, invalid: Bool, disabled: Bool, readOnly: Bool,
    options: [PMPhoneOption]
  ) -> [String: String] {
    var attributes = ["size": size.rawValue, "country": country]
    if !current.isEmpty { attributes["number"] = current }
    if props.countries != nil {
      attributes["options"] = options.map(\.region).joined(separator: ",")
    }
    if invalid { attributes["invalid"] = "true" }
    if disabled { attributes["disabled"] = "true" }
    if readOnly { attributes["readonly"] = "true" }
    return attributes
  }
}

/// The row of the country and the number (`phone-input.module.css`): on one
/// line while it holds both floors, the country taking the room first up to
/// its width and the number the rest, both as tall as the taller; on two lines
/// otherwise, the number `gap` under the country, each as wide as the row.
struct PMPhoneRow: Layout {
  let gap: CGFloat
  /// The widest the country is.
  let country: CGFloat
  /// The narrowest the country is: room for a calling code of four characters.
  let code: CGFloat
  /// The narrowest the number is.
  let number: CGFloat

  /// Each part's width, and whether the number is on a line of its own.
  func split(_ width: CGFloat) -> (country: CGFloat, number: CGFloat, wraps: Bool) {
    if width < code + gap + number { return (min(country, width), width, true) }
    let shown = min(country, width - gap - number)
    return (shown, width - gap - shown, false)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width ?? (country + gap + number)
    let parts = split(width)
    let heights = zip(subviews, [parts.country, parts.number]).map {
      $0.sizeThatFits(ProposedViewSize(width: $1, height: nil)).height
    }
    let height =
      parts.wraps
      ? heights.reduce(0, +) + gap * CGFloat(max(0, heights.count - 1)) : heights.max() ?? 0
    return CGSize(width: width, height: height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let parts = split(bounds.width)
    var x = bounds.minX
    var y = bounds.minY
    for (subview, width) in zip(subviews, [parts.country, parts.number]) {
      let height =
        parts.wraps
        ? subview.sizeThatFits(ProposedViewSize(width: width, height: nil)).height : bounds.height
      subview.place(
        at: CGPoint(x: x, y: y), anchor: .topLeading,
        proposal: ProposedViewSize(width: width, height: height))
      if parts.wraps { y += height + gap } else { x += width + gap }
    }
  }
}

/// PhoneInput's states, from the spec's States table. The numbers are in the
/// ranges their regulators keep for fiction: Ofcom's 020 7946 0xxx in London,
/// and 555-01xx across the North American plan. The locale is pinned, so the
/// country names do not follow the machine drawing them.
public struct PhoneInputStates: PMStates {
  public let member = "PhoneInput"

  public init() {}

  private static let london = "+442079460958"
  private static let sanFrancisco = "+14155550132"
  private static let toronto = "+14165550132"

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "empty — the country before the reader chooses one",
        expect: ["size": "md", "country": "GB", "number": ""]
      ) {
        PMPhoneInput(props: PMPhoneInputProps(defaultCountry: "GB", locale: "en-GB", ariaLabel: "Phone"))
      },
      PMStateEntry("with value", expect: ["country": "GB", "number": Self.london]) {
        PMPhoneInput(props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", ariaLabel: "Phone"))
      },
      PMStateEntry("shared code — Canada keeps +1", expect: ["country": "CA", "number": Self.toronto]) {
        PMPhoneInput(
          props: PMPhoneInputProps(
            defaultValue: Self.toronto, defaultCountry: "CA", locale: "en-CA",
            ariaLabel: "Phone"))
      },
      PMStateEntry(
        "countries — three regions, in the order given", expect: ["country": "IE", "options": "GB,IE,FR"]
      ) {
        PMPhoneInput(
          props: PMPhoneInputProps(
            defaultCountry: "IE", countries: ["GB", "IE", "FR"], locale: "en-GB",
            ariaLabel: "Phone"))
      },
      PMStateEntry(
        "value outside the list — its country is listed first",
        expect: ["country": "US", "options": "US,GB,IE"]
      ) {
        PMPhoneInput(
          props: PMPhoneInputProps(
            defaultValue: Self.sanFrancisco, countries: ["GB", "IE"], locale: "en-GB",
            ariaLabel: "Phone"))
      },
      PMStateEntry("locale — the names in German", expect: ["country": "GB"]) {
        PMPhoneInput(props: PMPhoneInputProps(defaultValue: Self.london, locale: "de-DE", ariaLabel: "Telefon"))
      },
      PMStateEntry("sizes side by side", expect: ["size": "sm"]) {
        PhoneInputSizes(value: Self.london)
      },
      PMStateEntry("size sm", expect: ["size": "sm"]) {
        PMPhoneInput(
          props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", size: .sm, ariaLabel: "Phone"))
      },
      PMStateEntry("size lg", expect: ["size": "lg"]) {
        PMPhoneInput(
          props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", size: .lg, ariaLabel: "Phone"))
      },
      PMStateEntry("invalid", expect: ["invalid": "true"]) {
        PMPhoneInput(
          props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", invalid: true, ariaLabel: "Phone"))
      },
      PMStateEntry("disabled", expect: ["disabled": "true"]) {
        PMPhoneInput(
          props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", disabled: true, ariaLabel: "Phone"))
      },
      PMStateEntry("readOnly — the country as read-only text", expect: ["readonly": "true"]) {
        PMPhoneInput(
          props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", readOnly: true, ariaLabel: "Phone"))
      },
      PMStateEntry("in a form — the hidden input carries the value", expect: ["number": Self.london]) {
        PMPhoneInput(
          props: PMPhoneInputProps(defaultValue: Self.london, locale: "en-GB", name: "phone", ariaLabel: "Phone"))
      },
    ]
  }
}

/// The three sizes, stacked a field's gap apart: two controls side by side
/// leave no room for a second field beside them on a phone.
private struct PhoneInputSizes: View {
  @Environment(\.pmTheme) private var theme
  let value: String

  var body: some View {
    VStack(alignment: .leading, spacing: theme.defaultDensity.space.s3) {
      ForEach(PMControlSize.allCases, id: \.self) { size in
        PMPhoneInput(
          props: PMPhoneInputProps(
            defaultValue: value, locale: "en-GB", size: size,
            ariaLabel: "Phone (\(size.rawValue))"))
      }
    }
  }
}
