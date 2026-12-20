---
'@polymorph/project': patch
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

An agent that edits a design project's folder, the JSON files Studio keeps a project in, can check
its own work.

- `polymorph project check <folder>` and the MCP tool `check_project` read the folder as Studio
  reads it and print each fault as `<file> <JSON path>: <sentence>`, with the element's id where
  the file holds one. The command exits 1 on a fault, and `--json` prints the tool's answer. The
  answer also counts the parts that have no id, and `--previous <folder>` (`previous`), the folder
  of the version before, gives a screen or block whose ids were lost its ids back. A comment thread
  whose element is gone is a warning, and an older format, a screen in a file its name does not
  give and a screen `project.json` does not list are notes. Only the files the layout names are
  read.
- `polymorph project new <folder> [--system <name>] [--name <name>]` and the MCP tool `new_project`
  write an empty project: `project.json`, one system and its palette, the folder's own or a house
  pairing (default `plain`), and no screens. A file the folder holds is kept, a folder that holds a
  `project.json` is refused, and nothing is written that the check would refuse. It writes into a
  git repository as well as into a project the other write tools take.
- The `polymorph-screen` skill has a section on a design project's folder: its layout, editing it
  as code, keeping the ids it holds, and running `polymorph project check` after each edit. Run
  `polymorph agents` to update a project's copy.
- `@polymorph/project` exports the layout's file names (`MANIFEST_FILE`, `CANVAS_FILE`,
  `COMMENTS_FILE`, `ASSETS_FILE`, `ASSET_FOLDERS`), the folders a project's files are in
  (`PROJECT_FOLDERS`) and `isProjectPath`, which says whether a path is one of its files.
