// Ending editing before a form is submitted. PhoneInput and NumberInput report
// a typed value when their field loses focus, and a press of a Button moves no
// focus on iOS, where the phone pad and the number pad have no Return key. So
// a submit ends editing first, as an iOS form does with `endEditing`, and
// reads the fields on the next turn of the main queue, after they reported.

#if os(iOS)
  import UIKit
#endif

@MainActor
enum Editing {
  /// Ends editing in the field that has focus, then runs `action`. Off iOS no
  /// field holds a draft a press leaves behind, so the action runs at once.
  static func end(then action: @escaping @MainActor () -> Void) {
    #if os(iOS)
      UIApplication.shared.sendAction(
        #selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
      DispatchQueue.main.async { action() }
    #else
      action()
    #endif
  }
}
