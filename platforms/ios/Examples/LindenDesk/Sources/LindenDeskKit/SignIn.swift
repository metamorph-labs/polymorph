// Sign in: the emitted page's model and actions (`Screens/sign-in.json`). One
// of three invented accounts, one for each role; nothing is sent anywhere.

import Observation
import PolymorphUI
import SwiftUI

/// The sign-in page's words.
struct SignInWords {
  var product = Words.product.name
  var title = Words.signIn.title
  var description = Words.signIn.description
  var demoTitle = Words.signIn.demoTitle
  var demo = Words.signIn.demo
  var accounts = Words.signIn.accounts
  var footer = Words.signIn.footer
  var pictureAlt = Words.signIn.pictureAlt
}

/// The stand-in accounts, in the order the page draws them: one for each role.
let accountIds = ["priya", "tomas", "helen"]

struct SignInRoute: View {
  @Environment(Desk.self) private var desk
  @State private var chosen = accountIds[0]

  var body: some View {
    let person = desk.person(chosen)
    SignInView(
      model: SignInModel(
        loadStatus: .ready, words: SignInWords(),
        accounts: accountIds.compactMap(desk.person).map { account in
          let role = account.role == .practitioner ? account.title : Words.role(account.role)
          let clinic =
            account.clinicIds.count > 1
            ? Words.common.allClinics : desk.clinic(account.clinicIds.first)?.name ?? Words.common.clinic
          return PMChoiceCardOption(
            value: account.id, label: account.name,
            description: Words.signIn.accountDetail(role, clinic))
        },
        chosen: chosen,
        submitLabel: person.map { Words.signIn.continueAs(Format.firstName($0.name)) }
          ?? Words.signIn.submit),
      actions: SignInActions(
        onChoose: { chosen = $0 },
        onSubmit: { desk.signIn(chosen) }))
  }
}
