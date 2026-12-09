package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable

@Composable fun AccountRoute(app: Fennel) {}
@Composable fun InvoiceRoute(app: Fennel, id: String) {}
@Composable fun EditorRoute(app: Fennel, dest: Destination.InvoiceEdit) {}
@Composable fun ClientRoute(app: Fennel, id: String?) {}
@Composable fun PlansRoute(app: Fennel) {}
@Composable fun PasswordRoute(app: Fennel) {}
