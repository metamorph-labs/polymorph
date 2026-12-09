import SwiftUI
struct RulesRoute: View { var body: some View { EmptyView() } }
struct RuleRoute: View { let id: String; var body: some View { EmptyView() } }
struct AccessRoute: View { var body: some View { EmptyView() } }
struct TokenRoute: View { let id: String; var body: some View { EmptyView() } }
struct AuditRoute: View { var body: some View { EmptyView() } }
struct EventRoute: View { let id: String; var body: some View { EmptyView() } }
struct SettingsRoute: View { var body: some View { EmptyView() } }
struct RuleFormRoute: View { let id: String?; var body: some View { EmptyView() } }
struct NewTokenRoute: View { var body: some View { EmptyView() } }
struct SecretRoute: View { let id: String; let reason: SecretReason; var body: some View { EmptyView() } }
