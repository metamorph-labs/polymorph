// Screens not yet built. Each leaves this file when its own file is written.

import PolymorphUI
import SwiftUI

struct PatientsRoute: View { var body: some View { PMText("Patients") } }
struct PatientScreen: View { let id: String; var body: some View { PMText(id) } }
struct IntakeRoute: View { let patientId: String?; var body: some View { PMText("Intake") } }
