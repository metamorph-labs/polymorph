// The red rules for SwiftUI application code. Each one is a decision the web's
// red rules make (`docs/rules.md`), read in Swift: a colour, a font or a
// length written in application code, a style put on a member, a platform
// control or a gesture where a member exists, a glyph, an animation or a chart
// from outside the system, two openers on one page, a trailing icon that does
// not point onward, and a comment that tries to turn a rule off. A rule keeps
// its web twin's name.
//
// Every rule reads what the code writes out. A value read from the theme
// (`theme.colors.accentBg.color`, `theme.defaultDensity.space.s4`) or from a
// variable is not checked, because a native app may draw with the tokens
// directly (`docs/native.md`). A literal is checked, and so is a value the
// platform names (`.red`, `.title`, SwiftUI's own inset).
//
// A `PMBespoke` zone lifts every rule but `one-opener` and
// `no-undeclared-exceptions` for what is written inside its call, and a file
// that declares one may import a motion, chart or icon library. In SwiftUI a
// modifier on a member and a container around it are the same view, so a
// zone lifts the styles on the members it composes too.

import Foundation

public enum Severity: String, Sendable {
  case error
  case warning
}

public struct Rule: Sendable {
  public let name: String
  public let severity: Severity
  public let summary: String
}

/// Every rule, by its name. A name is its web twin's (`docs/rules.md`) where one exists.
public let rules: [Rule] = [
  Rule(
    name: "no-raw-styles", severity: .error,
    summary:
      "a colour, a font or a length written in application code, and a style put on a member"),
  Rule(
    name: "no-raw-interactive", severity: .error,
    summary: "a platform control, overlay or gesture where a member exists"),
  Rule(name: "no-external-icons", severity: .error, summary: "a glyph or an icon set outside the icon gateway"),
  Rule(name: "no-external-motion", severity: .error, summary: "an animation or a motion library"),
  Rule(name: "no-external-dataviz", severity: .error, summary: "a chart framework"),
  Rule(name: "one-opener", severity: .error, summary: "one file that draws both PMPageHeader and PMHero"),
  Rule(name: "trailing-icon", severity: .warning, summary: "a trailing icon that is not a direction or a disclosure"),
  Rule(
    name: "no-undeclared-exceptions", severity: .error,
    summary: "a comment that tries to turn a rule off, which no rule honours"),
]

public struct Finding: Equatable, Sendable {
  public let rule: String
  public let severity: Severity
  public let line: Int
  public let column: Int
  public let message: String
}

/// A declared exception, as the inventory lists it.
public struct Declared: Equatable, Sendable {
  public let rung: Int
  public let what: String
  public let line: Int
  public let column: Int
  public let why: String
}

public struct FileReport: Sendable {
  public let findings: [Finding]
  public let declared: [Declared]
}

// MARK: - What the rules know

/// SwiftUI's named colours, which are the platform's and not the pairing's.
let namedColours: Set<String> = [
  "black", "blue", "brown", "cyan", "gray", "green", "indigo", "mint", "orange", "pink", "purple",
  "red", "teal", "white", "yellow", "accentColor", "primary", "secondary",
]

/// SwiftUI's hierarchical styles: the platform's label colours.
let hierarchicalStyles: Set<String> = ["primary", "secondary", "tertiary", "quaternary", "quinary"]

/// The modifiers whose arguments are a colour or a shape style.
let colourModifiers: Set<String> = [
  "foregroundColor", "foregroundStyle", "background", "backgroundStyle", "tint", "accentColor",
  "fill", "stroke", "strokeBorder", "border", "listRowBackground", "listRowSeparatorTint",
  "listSectionSeparatorTint", "toolbarBackground", "containerBackground", "presentationBackground",
  "overlay", "shadow", "colorMultiply",
]

/// Modifiers that are a type decision whatever they are given.
let fontFlags: Set<String> = [
  "bold", "italic", "monospaced", "monospacedDigit", "underline", "strikethrough",
]

/// Modifiers that are a type decision when they are given a value the platform names.
let fontValues: Set<String> = [
  "fontWeight", "fontDesign", "fontWidth", "textCase", "kerning", "tracking", "baselineOffset",
  "lineSpacing", "dynamicTypeSize", "textScale",
]

/// The modifiers that style the view they are put on: on a member, each one restyles it.
let stylingModifiers: Set<String> = [
  "padding", "frame", "fixedSize", "offset", "position", "background", "backgroundStyle",
  "foregroundColor", "foregroundStyle", "tint", "accentColor", "font", "fontWeight", "fontDesign",
  "fontWidth", "bold", "italic", "monospaced", "monospacedDigit", "underline", "strikethrough",
  "kerning", "tracking", "baselineOffset", "lineSpacing", "lineLimit", "multilineTextAlignment",
  "textCase", "minimumScaleFactor", "truncationMode", "cornerRadius", "clipShape", "clipped",
  "mask", "border", "shadow", "opacity", "blur", "brightness", "contrast", "saturation",
  "grayscale", "colorMultiply", "colorInvert", "hueRotation", "scaleEffect", "rotationEffect",
  "rotation3DEffect", "controlSize", "buttonStyle", "buttonBorderShape", "toggleStyle",
  "pickerStyle", "textFieldStyle", "labelStyle", "datePickerStyle", "menuStyle",
  "progressViewStyle", "gaugeStyle", "listStyle", "imageScale", "symbolRenderingMode",
  "symbolVariant", "dynamicTypeSize", "containerRelativeFrame", "safeAreaPadding",
  "contentMargins", "textScale",
]

/// Where a modifier's length is, and what kind of length it is.
enum LengthFamily {
  case space
  case size
  case radius
  case stroke
  case shadow
}

/// The labels of each length-taking modifier whose value is a length, and its family.
let lengthModifiers: [String: (labels: Set<String>?, family: LengthFamily)] = [
  "frame": (
    ["width", "height", "minWidth", "idealWidth", "maxWidth", "minHeight", "idealHeight", "maxHeight"],
    .size
  ),
  "offset": (["x", "y"], .space),
  "position": (["x", "y"], .space),
  "cornerRadius": (nil, .radius),
  "shadow": (["radius", "x", "y"], .shadow),
  "blur": (["radius"], .shadow),
  "border": (["width"], .stroke),
  "stroke": (["lineWidth"], .stroke),
  "strokeBorder": (["lineWidth"], .stroke),
  "contentMargins": (nil, .space),
  "listRowSpacing": (nil, .space),
  "listSectionSpacing": (nil, .space),
  "containerRelativeFrame": (["spacing"], .space),
]

/// The labels of each length-taking initialiser whose value is a length, and its family.
let lengthInitialisers: [String: (labels: Set<String>?, family: LengthFamily)] = [
  "VStack": (["spacing"], .space),
  "HStack": (["spacing"], .space),
  "LazyVStack": (["spacing"], .space),
  "LazyHStack": (["spacing"], .space),
  "LazyVGrid": (["spacing"], .space),
  "LazyHGrid": (["spacing"], .space),
  "Grid": (["horizontalSpacing", "verticalSpacing"], .space),
  "GridItem": (nil, .space),
  "Spacer": (["minLength"], .space),
  "EdgeInsets": (["top", "leading", "bottom", "trailing"], .space),
  "RoundedRectangle": (["cornerRadius"], .radius),
  "UnevenRoundedRectangle": (
    ["topLeadingRadius", "bottomLeadingRadius", "bottomTrailingRadius", "topTrailingRadius"], .radius
  ),
  "StrokeStyle": (["lineWidth"], .stroke),
]

/// The modifiers that inset a view by SwiftUI's own length when they are given none.
let paddingModifiers: Set<String> = ["padding", "safeAreaPadding"]

/// The edge sets a `.padding` may be given without a length.
let edgeNames: Set<String> = ["top", "bottom", "leading", "trailing", "horizontal", "vertical", "all"]

/// SwiftUI's and UIKit's controls that a member draws, with the members that draw them.
let controls: [String: String] = [
  "Button": "`PMButton`",
  "Toggle": "`PMSwitch` or `PMCheckbox`",
  "TextField": "`PMInput`, `PMSearchInput` or `PMTextarea`",
  "SecureField": "`PMPasswordInput`",
  "TextEditor": "`PMTextarea`",
  "Picker": "`PMSelect`, `PMSegmentedControl` or `PMRadioGroup`",
  "Slider": "`PMSlider`",
  "Stepper": "`PMNumberInput`",
  "DatePicker": "`PMDatePicker` or `PMTimeInput`",
  "MultiDatePicker": "`PMCalendar`",
  "ColorPicker": "`PMColorInput`",
  "Menu": "`PMMenu`",
  "Link": "`PMLink`",
  "NavigationLink": "`PMLink`, `PMButton` or a `PMCard` with `href`, whose action pushes onto the stack's path",
  "DisclosureGroup": "`PMCollapsible` or `PMAccordion`",
  "UIButton": "`PMButton`",
  "UITextField": "`PMInput`",
  "UITextView": "`PMTextarea`",
  "UISwitch": "`PMSwitch`",
  "UISlider": "`PMSlider`",
  "UIStepper": "`PMNumberInput`",
  "UIDatePicker": "`PMDatePicker`",
  "UISegmentedControl": "`PMSegmentedControl`",
  "UIPickerView": "`PMSelect`",
  "UIColorWell": "`PMColorInput`",
  "UIAlertController": "`PMConfirmDialog` or `PMDialog`",
]

/// The overlay modifiers a member draws, with the members.
let overlays: [String: String] = [
  "alert": "`PMConfirmDialog` or `PMDialog`",
  "confirmationDialog": "`PMConfirmDialog` or `PMMenu`",
  "popover": "`PMPopover`",
  "contextMenu": "`PMContextMenu`",
]

/// The gesture modifiers, with what answers each.
let gestures: [String: String] = [
  "onTapGesture":
    "a tapped view has no control's states or VoiceOver action. Use `PMButton`, or a `PMCard` with `href` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
  "onLongPressGesture": "use `PMContextMenu` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
  "gesture": "a gesture no member makes. Keep a one-off in `PMBespoke` (rung 4).",
  "simultaneousGesture": "a gesture no member makes. Keep a one-off in `PMBespoke` (rung 4).",
  "highPriorityGesture": "a gesture no member makes. Keep a one-off in `PMBespoke` (rung 4).",
  "onHover": "a pointer handler on a view. Use `PMButton` or `PMLink` (rung 1), or `PMBespoke` (rung 4).",
  "onContinuousHover": "a pointer handler on a view. Keep a one-off in `PMBespoke` (rung 4).",
  "onKeyPress": "a key handler on a view. Members take their own keys (rung 1), or `PMBespoke` (rung 4).",
  "draggable": "a drag no member makes. Keep a one-off in `PMBespoke` (rung 4).",
  "dropDestination": "a drop no member takes. Keep a one-off in `PMBespoke` (rung 4).",
  "onDrag": "a drag no member makes. Keep a one-off in `PMBespoke` (rung 4).",
  "onDrop": "a drop no member takes. Keep a one-off in `PMBespoke` (rung 4).",
]

/// The animation modifiers, with what each animation is.
let motionModifiers: [String: String] = [
  "animation": "an animation written at a call site",
  "transition": "an entrance and exit",
  "matchedGeometryEffect": "a move between two places",
  "contentTransition": "a change of content",
  "phaseAnimator": "an animation written at a call site",
  "keyframeAnimator": "an animation written at a call site",
  "symbolEffect": "an animation written at a call site",
  "scrollTransition": "an animation written at a call site",
  "transaction": "an animation written at a call site",
]

/// The page archetypes, each of which draws its PageHeader from its `title`.
let archetypes: Set<String> = [
  "PMListPage", "PMDetailPage", "PMFormPage", "PMSettingsPage", "PMDashboard",
  "PMConversationPage", "PMMasterDetailPage", "PMSearchPage",
]

/// Motion modules an app might import, by name.
let motionModules: Set<String> = ["Lottie", "Pow", "RiveRuntime", "Symbols"]
/// Chart modules an app might import, by name.
let chartModules: Set<String> = ["Charts", "DGCharts", "SwiftUICharts", "AAInfographics"]
/// Icon modules an app might import, by name.
let iconModules: Set<String> = [
  "SFSafeSymbols", "FontAwesome", "FontAwesomeSwiftUI", "Lucide", "Ionicons", "Octicons",
]

/// A module the rule bans, and which rule bans it.
/// A name is read whole or by a word no Apple framework uses: `CoreMotion` reads the device's
/// sensors and is no motion library.
func bannedModule(_ name: String) -> String? {
  let lower = name.lowercased()
  if motionModules.contains(name) || lower.contains("lottie") { return "no-external-motion" }
  if chartModules.contains(name) || lower.contains("chart") { return "no-external-dataviz" }
  if iconModules.contains(name) || lower.contains("icon") { return "no-external-icons" }
  return nil
}

// MARK: - The check

/// The names a module declares: a type or a function of its own named like a SwiftUI control
/// is the app's, not SwiftUI's.
public func declaredNames(in files: [SourceFile]) -> Set<String> {
  var names: Set<String> = []
  for file in files {
    for (index, token) in file.tokens.enumerated() where token.kind == .identifier {
      guard ["struct", "class", "enum", "protocol", "typealias", "actor", "func"].contains(token.text)
      else { continue }
      if file.isIdentifier(index + 1) { names.insert(file.tokens[index + 1].text) }
    }
  }
  return names
}

public func check(_ file: SourceFile, declared module: Set<String> = []) -> FileReport {
  let checker = Checker(file: file, module: module.union(declaredNames(in: [file])))
  checker.run()
  return FileReport(findings: checker.findings, declared: checker.declared)
}

final class Checker {
  let file: SourceFile
  let module: Set<String>
  var findings: [Finding] = []
  var declared: [Declared] = []
  /// The token ranges inside each `PMBespoke` call.
  var zones: [ClosedRange<Int>] = []
  /// The token ranges of previews, which Xcode draws and the app never shows.
  var previews: [ClosedRange<Int>] = []
  /// The token ranges whose controls the system draws: a toolbar's items, a swipe's actions, the
  /// actions of an alert, a confirmation dialog, a context menu or a menu.
  var drawnBySystem: [ClosedRange<Int>] = []
  /// Token ranges a `no-raw-styles` report already covers.
  var covered: [ClosedRange<Int>] = []
  var reported: Set<String> = []

  init(file: SourceFile, module: Set<String>) {
    self.file = file
    self.module = module
  }

  var tokens: [Token] { file.tokens }

  func inZone(_ index: Int) -> Bool {
    zones.contains { $0.contains(index) } || previews.contains { $0.contains(index) }
  }

  func inPreview(_ index: Int) -> Bool { previews.contains { $0.contains(index) } }

  func report(_ rule: String, at index: Int, _ message: String) {
    guard index >= 0 && index < tokens.count else { return }
    let key = "\(rule):\(index)"
    guard !reported.contains(key) else { return }
    reported.insert(key)
    let severity = rules.first { $0.name == rule }?.severity ?? .error
    findings.append(
      Finding(
        rule: rule, severity: severity, line: tokens[index].line, column: tokens[index].column,
        message: message))
  }

  /// A `no-raw-styles` report, unless a report on the code around it already covers it.
  func style(at index: Int, _ message: String, covering range: ClosedRange<Int>? = nil) {
    guard !inZone(index) else { return }
    guard !covered.contains(where: { $0.contains(index) }) else { return }
    report("no-raw-styles", at: index, message)
    if let range { covered.append(range) }
  }

  func run() {
    findPreviews()
    findDrawnBySystem()
    findZones()
    for index in tokens.indices {
      readImport(at: index)
      readIdentifier(at: index)
      readModifier(at: index)
      readLabel(at: index)
    }
    readOpeners()
    readComments()
    findings.sort { ($0.line, $0.column) < ($1.line, $1.column) }
    declared.sort { ($0.line, $0.column) < ($1.line, $1.column) }
  }

  // MARK: Zones, scopes and patches

  /// Whether the name at `index` is called directly, not as a member of another value.
  func isDirectCall(_ index: Int) -> Call? {
    guard file.isIdentifier(index) else { return nil }
    let before = file.previous(index)
    if file.isMemberAccess(before) {
      // `SwiftUI.Button(…)` and `PolymorphUI.PMBespoke(…)` name a module.
      let owner = file.previous(before)
      guard ["SwiftUI", "PolymorphUI", "UIKit"].contains(file.text(owner)) else { return nil }
    }
    if file.isImplicitMember(before) { return nil }
    if before >= 0, tokens[before].kind == .identifier, declarationKeywords.contains(tokens[before].text) {
      return nil
    }
    guard let call = file.call(at: index) else { return nil }
    // A type, not a call: `-> Toggle {` and `var control: Toggle {` declare what a body returns.
    if file.text(before) == "->" { return nil }
    if file.isPunctuation(before, ":"), call.open == nil { return nil }
    return call
  }

  /// `#Preview { … }` and the body of a `PreviewProvider`.
  func findPreviews() {
    for index in tokens.indices where tokens[index].kind == .identifier {
      if tokens[index].text == "#Preview", let call = file.call(at: index) {
        previews.append((call.open ?? call.closures.first?.open ?? index)...call.end)
      }
      if tokens[index].text == "PreviewProvider" {
        var at = index + 1
        while at < tokens.count && !file.isPunctuation(at, "{") { at += 1 }
        if let close = file.match(at) { previews.append(at...close) }
      }
    }
  }

  func findDrawnBySystem() {
    let modifiers: Set<String> = ["toolbar", "swipeActions", "contextMenu", "confirmationDialog", "alert"]
    let containers: Set<String> = ["ToolbarItem", "ToolbarItemGroup", "Menu"]
    for index in tokens.indices where tokens[index].kind == .identifier {
      let name = tokens[index].text
      let modifier = modifiers.contains(name) && file.isMemberAccess(file.previous(index))
      guard modifier || containers.contains(name), let call = file.call(at: index) else { continue }
      drawnBySystem.append((call.open ?? call.closures.first?.open ?? index)...call.end)
    }
  }

  func findZones() {
    for index in tokens.indices where tokens[index].kind == .identifier {
      let name = tokens[index].text
      guard ["PMBespoke", "PMDensityScope", "PMToneScope"].contains(name),
        let call = isDirectCall(index)
      else { continue }
      let start = call.open ?? call.closures.first?.open ?? index
      if name == "PMBespoke" {
        zones.append(start...call.end)
        declared.append(
          Declared(
            rung: 4, what: "Bespoke", line: tokens[index].line, column: tokens[index].column,
            why: labelled("reason", in: start...call.end) ?? "(no reason written out)"))
      } else {
        declared.append(
          Declared(
            rung: 2, what: String(name.dropFirst(2)), line: tokens[index].line,
            column: tokens[index].column,
            why: labelled("value", in: start...call.end) ?? "(no value written out)"))
      }
    }
  }

  /// The value of the first argument labelled `label` in `range` that is not inside another
  /// member's call, as written: a string's text, or the code.
  func labelled(_ label: String, in range: ClosedRange<Int>) -> String? {
    var at = range.lowerBound + 1
    while at < range.upperBound {
      if tokens[at].kind == .identifier, isMemberName(tokens[at].text),
        !tokens[at].text.hasSuffix("Props"), let call = file.call(at: at)
      {
        at = call.end + 1
        continue
      }
      if tokens[at].kind == .identifier, tokens[at].text == label, file.isPunctuation(at + 1, ":"),
        file.isPunctuation(file.previous(at), "(") || file.isPunctuation(file.previous(at), ",")
      {
        var end = at + 2
        while end < range.upperBound {
          if let closing = file.match(end), closing > end {
            end = closing + 1
            continue
          }
          if file.isPunctuation(end, ",") || file.isPunctuation(end, ")") { break }
          end += 1
        }
        return written(at + 2, end)
      }
      at += 1
    }
    return nil
  }

  /// What the tokens `start..<end` write out: the text of string literals joined, or the code.
  func written(_ start: Int, _ end: Int) -> String {
    let values = (start..<end).filter { tokens[$0].kind != .operator || tokens[$0].text != "+" }
    if !values.isEmpty, values.allSatisfy({ tokens[$0].kind == .string }) {
      return values.map { stringText(tokens[$0].text) }.joined()
    }
    if end - start == 2, file.isPunctuation(start, ".") { return tokens[start + 1].text }
    return file.code(start, end)
  }

  func stringText(_ literal: String) -> String {
    var text = Substring(literal)
    while text.hasPrefix("#") { text = text.dropFirst() }
    while text.hasSuffix("#") { text = text.dropLast() }
    if text.hasPrefix("\"\"\"") && text.hasSuffix("\"\"\"") && text.count >= 6 {
      // A multi-line literal's lines, without the indentation the source gives them.
      return text.dropFirst(3).dropLast(3).split(whereSeparator: \.isNewline)
        .map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
        .joined(separator: " ")
    }
    if text.hasPrefix("\"") && text.hasSuffix("\"") && text.count >= 2 {
      text = text.dropFirst().dropLast()
    }
    return String(text)
  }

  // MARK: Imports

  func readImport(at index: Int) {
    guard tokens[index].kind == .identifier, tokens[index].text == "import" else { return }
    var at = index + 1
    if file.isIdentifier(at),
      ["struct", "class", "enum", "protocol", "typealias", "func", "var", "let"].contains(tokens[at].text)
    {
      at += 1
    }
    guard file.isIdentifier(at) else { return }
    let module = tokens[at].text
    guard let rule = bannedModule(module), zones.isEmpty else { return }
    switch rule {
    case "no-external-motion":
      report(
        rule, at: at,
        "Unexpected motion library `\(module)`. Members animate with the pairing's motion (rung 1); a one-off goes in `PMBespoke`, in a file that declares it (rung 4)."
      )
    case "no-external-dataviz":
      report(
        rule, at: at,
        "Unexpected chart framework `\(module)`. A chart is a chart member, such as `PMBarChart` or `PMLineChart`, drawn in the pairing (rung 1), or a one-off in `PMBespoke` (rung 4)."
      )
    default:
      report(
        rule, at: at,
        "Unexpected icon set `\(module)`. A glyph is `PMIcon` with a role (rung 1); a meaning no role has becomes a new role in polymorph's icon set (rung 5)."
      )
    }
  }

  // MARK: Names: colours, fonts, controls, initialisers

  func readIdentifier(at index: Int) {
    let token = tokens[index]
    guard token.kind == .identifier, !inZone(index) else { return }
    let name = token.text
    let before = file.previous(index)
    let qualified = file.isMemberAccess(before)
    let owner = qualified ? file.text(file.previous(before)) : ""
    // A name that is a member of a value of the app's (`theme.Color`) is the app's.
    if qualified && !["SwiftUI", "UIKit", "AppKit"].contains(owner) { return }

    switch name {
    case "Color", "UIColor", "NSColor":
      if file.isMemberAccess(index + 1), file.isIdentifier(index + 2) {
        let member = tokens[index + 2].text
        let platform = name != "Color"
        if member == "clear" || (!platform && !namedColours.contains(member)) { return }
        if platform && member.first?.isUppercase == true { return }
        style(
          at: index,
          "Unexpected colour `\(name).\(member)`: \(platform ? "the platform's" : "SwiftUI's"), not the pairing's. Use a member's `tone` (rung 1), or a role the theme holds, `theme.colors.<role>.color`."
        )
      } else if file.isPunctuation(index + 1, "("), !tokens[index + 1].afterNewline,
        !declarationKeywords.contains(file.text(before))
      {
        style(
          at: index,
          "Unexpected colour `\(name)(…)`: a colour made in application code. Use a member's `tone` (rung 1), or a role the theme holds, `theme.colors.<role>.color`."
        )
      }
    case "CGColor", "#colorLiteral":
      if file.isPunctuation(index + 1, "(") {
        style(
          at: index,
          "Unexpected colour `\(name)(…)`: a colour made in application code. Use a member's `tone` (rung 1), or a role the theme holds, `theme.colors.<role>.color`."
        )
      }
    case "Font", "UIFont", "NSFont":
      let member = file.isMemberAccess(index + 1) && file.isIdentifier(index + 2) ? tokens[index + 2].text : nil
      if let member, member.first?.isLowercase == true, !isFontFromTheme(index + 2) {
        style(at: index, fontMessage("\(name).\(member)"))
      } else if member == nil, file.isPunctuation(index + 1, "("), !tokens[index + 1].afterNewline,
        !declarationKeywords.contains(file.text(before))
      {
        style(at: index, fontMessage("\(name)(…)"))
      }
    case "withAnimation":
      if isDirectCall(index) != nil {
        report(
          "no-external-motion", at: index,
          "Unexpected `withAnimation`: an animation written at a call site. Members animate their own state with the pairing's motion: drop it (rung 1), or keep a one-off in `PMBespoke` (rung 4)."
        )
      }
    default:
      break
    }

    if let members = controls[name], !module.contains(name), isDirectCall(index) != nil,
      !drawnBySystem.contains(where: { $0.contains(index) })
    {
      report(
        "no-raw-interactive", at: index,
        "Unexpected `\(name)`. Use \(members) (rung 1): it carries the control's states, its hit target and its VoiceOver name."
      )
    }

    if let lengths = lengthInitialisers[name], !module.contains(name), let call = isDirectCall(index) {
      checkLengths(of: call, labels: lengths.labels, family: lengths.family, named: name)
    }
    // `.rect(cornerRadius: 12)`: the shape SwiftUI names by an implicit member.
    if name == "rect", file.isImplicitMember(before), let call = file.call(at: index) {
      checkLengths(
        of: call, labels: lengthInitialisers["UnevenRoundedRectangle"]?.labels.map { $0.union(["cornerRadius"]) },
        family: .radius, named: ".rect")
    }
  }

  /// Whether the font named at `index` is `.custom(…)` or `.system(…)` given only values read
  /// from the theme, such as `.custom(theme.fonts.body.family, size: style.size)`.
  func isFontFromTheme(_ index: Int) -> Bool {
    guard ["custom", "system"].contains(file.text(index)), let call = file.call(at: index) else {
      return false
    }
    let arguments = file.arguments(of: call)
    return !arguments.isEmpty
      && arguments.allSatisfy { argument in
        let first = tokens[argument.valueStart]
        return first.kind == .identifier && first.text.first?.isLowercase == true
          && !(argument.valueStart..<argument.valueEnd).contains { at in
            tokens[at].kind == .number || tokens[at].kind == .string || file.isImplicitMember(at)
          }
      }
  }

  func fontMessage(_ found: String) -> String {
    "Unexpected font `\(found)`: type is the system's. Use `PMHeading` with `level` or `PMText` with `size` (rung 1), or a step the theme holds, `theme.text.<step>`."
  }

  // MARK: Modifiers

  func readModifier(at dot: Int) {
    guard file.isMemberAccess(dot), file.isIdentifier(dot + 1), !inZone(dot) else { return }
    let nameIndex = dot + 1
    let name = tokens[nameIndex].text
    guard let call = file.call(at: nameIndex) else {
      // `.bold` without a call is a value, not a modifier.
      return
    }
    let arguments = file.arguments(of: call)

    // A style on a member: whatever it is given, the member already draws itself.
    if stylingModifiers.contains(name), let root = file.chainRoot(beforeDot: dot),
      isMemberName(tokens[root].text), file.call(at: root) != nil
    {
      style(
        at: nameIndex,
        "Unexpected `.\(name)` on `\(tokens[root].text)`: a member draws itself from the theme. Use its props (rung 1), place it with `PMStack` or `PMInline` (rung 1), or `PMBespoke` (rung 4).",
        covering: dot...call.end)
      return
    }

    if colourModifiers.contains(name) {
      let positional = arguments.filter { $0.label == nil || $0.label == "color" }
      for argument in positional { checkColours(argument.valueStart, argument.valueEnd) }
    }

    if name == "font", let value = arguments.first, file.isImplicitMember(value.valueStart),
      !isFontFromTheme(value.valueStart + 1)
    {
      style(
        at: nameIndex, fontMessage(".font(\(file.code(value.valueStart, value.valueEnd)))"),
        covering: dot...call.end)
    }
    if fontFlags.contains(name) {
      style(at: nameIndex, fontMessage(".\(name)()"), covering: dot...call.end)
    }
    if fontValues.contains(name), let value = arguments.first,
      isWrittenOut(value.valueStart, value.valueEnd)
    {
      style(
        at: nameIndex, fontMessage(".\(name)(\(file.code(value.valueStart, value.valueEnd)))"),
        covering: dot...call.end)
    }

    if paddingModifiers.contains(name) {
      checkPadding(call: call, arguments: arguments, nameIndex: nameIndex)
    }
    if let lengths = lengthModifiers[name] {
      checkLengths(of: call, labels: lengths.labels, family: lengths.family, named: ".\(name)")
    }

    if let members = overlays[name] {
      report(
        "no-raw-interactive", at: nameIndex,
        "Unexpected `.\(name)`. Use \(members) (rung 1): it carries the pairing's surface, its focus and its dismissal."
      )
    }
    if let answer = gestures[name] {
      report("no-raw-interactive", at: nameIndex, "Unexpected `.\(name)`: \(answer)")
    }
    if let doing = motionModifiers[name] {
      let answer =
        name == "transition"
        ? "`PMDialog`, `PMDrawer`, `PMPopover` and `PMToast` animate their own (rung 1), or keep a one-off in `PMBespoke` (rung 4)."
        : "Members animate their own state with the pairing's motion: drop it (rung 1), or keep a one-off in `PMBespoke` (rung 4)."
      report("no-external-motion", at: nameIndex, "Unexpected `.\(name)`: \(doing). \(answer)")
    }
  }

  /// Whether a modifier's value is one the code writes out: a literal, or a value the platform
  /// names, rather than a value read from the theme or a variable.
  func isWrittenOut(_ start: Int, _ end: Int) -> Bool {
    guard start < end else { return false }
    if file.isImplicitMember(start) { return true }
    if isLengthLiteral(start, end) { return true }
    if tokens[start].kind == .operator { return isWrittenOut(start + 1, end) }
    if tokens[start].kind == .identifier,
      ["Font", "DynamicTypeSize", "Text", "UIFont", "NSFont"].contains(tokens[start].text)
    {
      return true
    }
    return false
  }

  /// Whether the tokens `start..<end` are a number written out: literals, arithmetic on them,
  /// and a conversion such as `CGFloat(12)`, with at least one that is not zero.
  func isLengthLiteral(_ start: Int, _ end: Int) -> Bool {
    guard start < end else { return false }
    var sawNonZero = false
    var at = start
    while at < end {
      let token = tokens[at]
      switch token.kind {
      case .number:
        let digits = token.text.replacingOccurrences(of: "_", with: "")
        if (Double(digits) ?? 1) != 0 { sawNonZero = true }
      case .operator:
        guard ["-", "+", "*", "/"].contains(token.text) else { return false }
      case .punctuation:
        guard ["(", ")"].contains(token.text) else { return false }
      case .identifier:
        guard ["CGFloat", "Double", "Float", "Int"].contains(token.text), file.isPunctuation(at + 1, "(")
        else { return false }
      default:
        return false
      }
      at += 1
    }
    return sawNonZero
  }

  func lengthMessage(_ found: String, _ family: LengthFamily) -> String {
    switch family {
    case .space:
      return
        "Unexpected length `\(found)`: spacing is the theme's. Use `PMStack` or `PMInline` with `gap` and `p` (rung 1), or a step the theme holds, `theme.defaultDensity.space.<step>`."
    case .size:
      return
        "Unexpected size `\(found)`: members size themselves and the archetypes set the measure. Compose `PMStack`, `PMGrid` or a page archetype (rung 1), or `PMBespoke` (rung 4)."
    case .radius:
      return
        "Unexpected radius `\(found)`: a radius is the system's. `PMCard` and `PMImage` round themselves (rung 1), or use a radius the theme holds, `theme.radius.<step>`."
    case .stroke:
      return
        "Unexpected width `\(found)`: a border is the system's. `PMCard` and `PMSeparator` draw their own (rung 1), or keep a one-off in `PMBespoke` (rung 4)."
    case .shadow:
      return
        "Unexpected length `\(found)`: a shadow is the system's. `PMCard` takes the pairing's elevation (rung 1), or use one the theme holds, `theme.shadows`."
    }
  }

  func checkLengths(
    of call: Call, labels: Set<String>?, family: LengthFamily, named name: String
  ) {
    for argument in file.arguments(of: call) {
      if let labels {
        guard let label = argument.label, labels.contains(label) else { continue }
      }
      if isLengthLiteral(argument.valueStart, argument.valueEnd) {
        let found =
          argument.label.map { "\($0): \(file.code(argument.valueStart, argument.valueEnd))" }
          ?? "\(name)(\(file.code(argument.valueStart, argument.valueEnd)))"
        style(at: argument.start, lengthMessage(found, family))
      } else if labels == nil {
        // `GridItem(.fixed(80))`, `.rect(cornerRadius: 8)`: a literal inside a value the platform names.
        checkNestedLengths(argument.valueStart, argument.valueEnd, family: family)
      }
    }
  }

  /// A literal length inside an implicit member's call, such as `.fixed(80)`.
  func checkNestedLengths(_ start: Int, _ end: Int, family: LengthFamily) {
    guard file.isImplicitMember(start), let call = file.call(at: start + 1) else { return }
    checkLengths(of: call, labels: nil, family: family, named: ".\(tokens[start + 1].text)")
  }

  func checkPadding(call: Call, arguments: [Argument], nameIndex: Int) {
    let edgesOnly = arguments.allSatisfy { argument in
      isEdgeSet(argument.valueStart, argument.valueEnd) && argument.label == nil
    }
    if arguments.isEmpty || edgesOnly {
      style(
        at: nameIndex,
        "Unexpected `.\(file.code(nameIndex, call.end + 1))`: SwiftUI's own inset, not the theme's. Use `PMStack` or `PMInline` with `p` (rung 1), or a step the theme holds, `theme.defaultDensity.space.<step>`."
      )
      return
    }
    for argument in arguments where isLengthLiteral(argument.valueStart, argument.valueEnd) {
      style(
        at: argument.start,
        lengthMessage(".padding(\(file.code(argument.valueStart, argument.valueEnd)))", .space))
    }
  }

  /// Whether the tokens are an edge set: `.horizontal`, `[.top, .bottom]`.
  func isEdgeSet(_ start: Int, _ end: Int) -> Bool {
    var at = start
    var sawEdge = false
    while at < end {
      if file.isPunctuation(at, "["), file.match(at) == end - 1 {
        at += 1
        continue
      }
      if file.isPunctuation(at, "]") || file.isPunctuation(at, ",") {
        at += 1
        continue
      }
      if file.isPunctuation(at, "."), file.isIdentifier(at + 1), edgeNames.contains(tokens[at + 1].text) {
        sawEdge = true
        at += 2
        continue
      }
      return false
    }
    return sawEdge
  }

  /// Reports each implicit colour in the tokens `start..<end`: `.red`, `.secondary`.
  func checkColours(_ start: Int, _ end: Int) {
    for at in start..<end where file.isImplicitMember(at) {
      let member = tokens[at + 1].text
      if hierarchicalStyles.contains(member) {
        style(
          at: at,
          "Unexpected `.\(member)`: SwiftUI's label colour, not the pairing's. Use `PMText` with `tone` (rung 1), or a role the theme holds, `theme.colors.<role>.color`."
        )
      } else if namedColours.contains(member) {
        style(
          at: at,
          "Unexpected colour `.\(member)`: SwiftUI's, not the pairing's. Use a member's `tone` (rung 1), or a role the theme holds, `theme.colors.<role>.color`."
        )
      }
    }
  }

  // MARK: Labels: colours, glyphs, trailing icons, patches

  func readLabel(at index: Int) {
    guard tokens[index].kind == .identifier, file.isPunctuation(index + 1, ":") else { return }
    let before = file.previous(index)
    guard file.isPunctuation(before, "(") || file.isPunctuation(before, ",") else { return }
    // The value runs to the next comma or the closing parenthesis.
    var end = index + 2
    while end < tokens.count {
      if let closing = file.match(end), closing > end {
        end = closing + 1
        continue
      }
      if file.isPunctuation(end, ",") || file.isPunctuation(end, ")") { break }
      end += 1
    }
    let label = tokens[index].text
    let start = index + 2

    if label == "patch", isInsideMember(index) {
      declared.append(
        Declared(
          rung: 3, what: "patch", line: tokens[index].line, column: tokens[index].column,
          why: file.code(start, end)))
    }
    guard !inZone(index) else { return }

    switch label {
    case "color", "colors":
      checkColours(start, end)
    case "systemName", "systemImage":
      guard end == start + 1, tokens[start].kind == .string else { return }
      let symbol = stringText(tokens[start].text)
      let roles = rolesBySymbol[symbol] ?? []
      let cases = roles.compactMap { role in rolesByCase.first { $0.value == role }?.key }
      let named =
        cases.isEmpty
        ? "A glyph is `PMIcon` with a role (rung 1); a meaning no role has becomes a new role (rung 5)."
        : label == "systemImage"
          ? "Name it by its role, \(cases.map { "`PMIconRole.\($0).systemName`" }.joined(separator: " or ")), or draw `PMIcon` (rung 1)."
          : "A glyph is `PMIcon` with a role: \"\(symbol)\" is \(cases.map { "`.\($0)`" }.joined(separator: " or ")) (rung 1)."
      report("no-external-icons", at: start, "Unexpected glyph \"\(symbol)\". \(named)")
    case "trailingIcon":
      var roleCase: String?
      if file.isImplicitMember(start), end == start + 2 {
        roleCase = tokens[start + 1].text
      } else if end == start + 3, tokens[start].text == "PMIconRole", file.isMemberAccess(start + 1) {
        roleCase = tokens[start + 2].text
      }
      guard let roleCase, let role = rolesByCase[roleCase], !trailingRoles.contains(role) else { return }
      let allowed = trailingRoles.sorted()
      report(
        "trailing-icon", at: start,
        "Unexpected trailing icon \"\(role)\" on `PMButton`: an icon leads its label. Use `icon` (rung 1). Only \(allowed.dropLast().joined(separator: ", ")) and \(allowed.last ?? "") follow it."
      )
    default:
      break
    }
  }

  /// Whether the argument label at `index` is inside a member's call or its props.
  func isInsideMember(_ index: Int) -> Bool {
    var at = index
    while at >= 0 {
      if file.isPunctuation(at, ")") || file.isPunctuation(at, "]") || file.isPunctuation(at, "}"),
        let open = file.match(at)
      {
        at = open - 1
        continue
      }
      if file.isPunctuation(at, "("), at > 0 {
        let callee = tokens[at - 1].text
        return isMemberName(callee) || callee == "init"
      }
      at -= 1
    }
    return false
  }

  // MARK: One opener

  func readOpeners() {
    var first: (name: String, index: Int)?
    var second: (name: String, index: Int)?
    var archetype: String?
    for index in tokens.indices where tokens[index].kind == .identifier {
      let name = tokens[index].text
      guard ["PMPageHeader", "PMHero"].contains(name) || archetypes.contains(name),
        isDirectCall(index) != nil, !inPreview(index)
      else { continue }
      if archetypes.contains(name) {
        archetype = archetype ?? name
        continue
      }
      if first == nil {
        first = (name, index)
      } else if second == nil, name != first?.name {
        second = (name, index)
      }
    }
    guard let first, let second else { return }
    let advice =
      archetype.map { "`\($0)` draws its PageHeader from its `title`: keep that and drop both here (rung 1)." }
      ?? "Keep `PMPageHeader` on a working screen or `PMHero` on an opening page (rung 1)."
    report(
      "one-opener", at: second.index,
      "Unexpected `\(second.name)` beside `\(first.name)`: each draws the page's title heading. \(advice)"
    )
  }

  // MARK: Comments that try to turn a rule off

  func readComments() {
    for comment in file.comments {
      // `polymorph-lint:disable`, `polymorph: ignore`, `swiftlint:disable polymorph`, and the
      // web's `eslint-disable polymorph/…` written out of habit.
      let text = comment.text.lowercased()
      let tries =
        text.range(of: #"polymorph[\w/-]*\s*:?\s*(disable|ignore)"#, options: .regularExpression)
        ?? text.range(of: #"(disable|ignore)[\w-]*\s*:?\s*polymorph"#, options: .regularExpression)
      guard tries != nil else { continue }
      findings.append(
        Finding(
          rule: "no-undeclared-exceptions", severity: .error, line: comment.line,
          column: comment.column,
          message:
            "Unexpected disable comment: no comment turns a rule off. Declare the exception: `PMBespoke` with its `reason` (rung 4), which the inventory lists."
        ))
    }
  }
}
