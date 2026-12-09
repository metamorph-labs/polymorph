// Placeholder until segments, annotations and settings are written.
import PolymorphUI
import SwiftUI

struct SegmentsRoute: View {
  var body: some View { PMText("Segments") }
}

struct SegmentFormRoute: View {
  let segmentId: String?
  var body: some View { PMText("Segment") }
}

struct AnnotationsRoute: View {
  var body: some View { PMText("Annotations") }
}

struct AnnotationSheet: View {
  let annotationId: String?
  let day: Int?
  var body: some View { PMText("Annotation") }
}

struct SettingsRoute: View {
  var body: some View { PMText("Settings") }
}
