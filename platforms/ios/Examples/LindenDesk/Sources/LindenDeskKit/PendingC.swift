// Screens not yet built. Each leaves this file when its own file is written.

import PolymorphUI
import SwiftUI

struct CalendarScreen: View { var body: some View { PMText("Calendar") } }
struct RotaScreen: View { var body: some View { PMText("Rota") } }
struct ShiftSheet: View {
  let shiftId: String?
  let day: String
  let staffId: String?
  var body: some View { PMText(day) }
}
struct ClinicsScreen: View { var body: some View { PMText("Clinics") } }
struct ServiceSheet: View { let serviceId: String?; var body: some View { PMText("Service") } }
struct InsightsRoute: View { var body: some View { PMText("Insights") } }
