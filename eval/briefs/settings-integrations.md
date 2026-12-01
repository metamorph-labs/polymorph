# Screen brief — Connected services

**Audience.** The admin of a team workspace, connecting it to the other services the team works
in.

**What it has to do.**

- Show every service the workspace can connect to, one entry each. The container supplies them,
  and there may be any number. Each entry names its service and says in one line what connecting
  it does.
- Each entry says whether its service is connected. A connected service says when it last
  synced and offers to disconnect it; a service that is not connected offers to connect it
  instead, and nothing else.
- Disconnecting stops the sync, so it has to ask first, and the question names the service.
- Until the workspace has connected its first service, say above the entries why connecting one
  helps. Once one is connected, that message is gone.

**What it must not do.**

- Invent a component. If the vocabulary cannot express something, that is a finding to report,
  not a `<div>` to write.
- Express any style. No colours, no spacing values, no class names.

**Notes.** The services, which of them are connected, and every handler are supplied by the
container; the screen is composition only.
