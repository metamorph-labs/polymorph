// Screens not yet built. Each leaves this file when its own file is written.

import PolymorphUI
import SwiftUI

struct LockScreen: View { var body: some View { PMText("Locked") } }
struct MoreRoute: View { var body: some View { PMText("More") } }
struct SettingsRoute: View { var body: some View { PMText("Settings") } }
struct NotYoursScreen: View { let page: String; var body: some View { PMText(page) } }
struct PinSheet: View { var body: some View { PMText("PIN") } }
