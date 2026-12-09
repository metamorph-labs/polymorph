// Screens not yet built. Each leaves this file when its own file is written.

import PolymorphUI
import SwiftUI

struct TodayRoute: View { var body: some View { PMText("Today") } }
struct VisitScreen: View { let id: String; var body: some View { PMText(id) } }
struct CancelSheet: View { let visitId: String; var body: some View { PMText(visitId) } }
struct MoveSheet: View { let visitId: String; var body: some View { PMText(visitId) } }
