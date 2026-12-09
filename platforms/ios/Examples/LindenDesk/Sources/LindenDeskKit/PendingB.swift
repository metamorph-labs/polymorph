// Screens not yet built. Each leaves this file when its own file is written.

import PolymorphUI
import SwiftUI

struct BookRoute: View { var body: some View { PMText("Book") } }
struct WaitlistRoute: View { var body: some View { PMText("Waiting list") } }
struct EntryScreen: View { let id: String; var body: some View { PMText(id) } }
struct AddWaitSheet: View { var body: some View { PMText("Add") } }
