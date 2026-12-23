import {
  kebab,
  readableSize,
  type Pairing,
  type Project,
  type ProjectRegistry,
} from '@polymorph/project'
import { pairingWords } from '../state/pairing-words'
import { Alert, Button, Dialog, List, Stack, Text } from '@polymorph/react-ui'
import { useMemo, useState } from 'react'

import { bytesOf, exportFiles, type ExportFile } from './files'
import { EXPORT_FOLDER, writeExport } from './folder'
import { zip } from './zip'

/**
 * Export: the files a developer or an agent builds with the project's design, listed with their
 * sizes. A person downloads them all as one archive or one at a time, or, when the project is kept
 * in a folder, writes them into its `export/` folder.
 */
export interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: Project
  /** The system and palette whose stylesheet and tokens are exported. */
  pairing: Pairing
  registry: ProjectRegistry
  /** Downloads a file under its name: the session's `downloadFile`. */
  download: (name: string, file: Blob) => void
  /** The folder the project is kept in, or `null`: the session's `folder()`. */
  folder: FileSystemDirectoryHandle | null
}

/** What a file's type is, for its download. */
const TYPES: Record<string, string> = {
  json: 'application/json',
  css: 'text/css',
  md: 'text/markdown',
  svg: 'image/svg+xml',
  zip: 'application/zip',
}

const typeOf = (path: string) =>
  TYPES[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream'

/** The name of a file's download: its path, with its folders joined to its name. */
const downloadName = (path: string) => path.replaceAll('/', '-')

/** What a file is, in words. */
function describe(file: ExportFile): string {
  const size = readableSize(bytesOf(file).length)
  if (file.path.startsWith('systems/')) return `Your system · ${size}`
  if (file.path.startsWith('palettes/')) return `Your palette · ${size}`
  if (file.path.endsWith('.css') && file.path !== 'fonts.css')
    return `Stylesheet for the web · ${size}`
  if (file.path === 'tokens.json') return `Design tokens for design tools · ${size}`
  if (file.path === 'icons.json') return `Your icons, declared · ${size}`
  if (file.path.startsWith('icons/')) return `Icon · ${size}`
  if (file.path.startsWith('fonts/')) return `Font file · ${size}`
  if (file.path === 'fonts.css') return `Loads your fonts · ${size}`
  return `What each file is · ${size}`
}

export function ExportDialog({
  open,
  onOpenChange,
  project,
  pairing,
  registry,
  download,
  folder,
}: ExportDialogProps) {
  const result = useMemo(
    () => (open ? exportFiles(project, pairing, registry) : null),
    [open, project, pairing, registry],
  )
  const [written, setWritten] = useState<string | null>(null)
  const [fault, setFault] = useState<string | null>(null)
  const archive = `${kebab(project.manifest.name) || 'project'}-design.zip`
  const unshared = Object.values(project.assets).some(
    (asset) => asset.kind === 'font' && asset.shareable !== true,
  )

  function downloadAll(files: ExportFile[]) {
    const bytes = zip(files.map((file) => ({ path: file.path, bytes: bytesOf(file) })))
    download(archive, new Blob([bytes], { type: TYPES.zip }))
  }

  function downloadOne(file: ExportFile) {
    download(
      downloadName(file.path),
      new Blob([new Uint8Array(bytesOf(file))], { type: typeOf(file.path) }),
    )
  }

  async function writeAll(files: ExportFile[]) {
    if (folder === null) return
    setFault(null)
    try {
      await writeExport(folder, files)
      setWritten(`Written to ${EXPORT_FOLDER}/ in ${folder.name}.`)
    } catch (error) {
      setFault(
        `Studio couldn’t write to your folder: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setWritten(null)
          setFault(null)
        }
        onOpenChange(next)
      }}
      size="lg"
      title="Export your design"
      description={`The files a developer or an agent needs to build with ${pairingWords(pairing, project)}.`}
      closeLabel="Close"
      footer={
        result?.ok === true ? (
          <>
            {folder === null ? null : (
              <Button
                variant="outline"
                tone="neutral"
                label={`Write into ${EXPORT_FOLDER}/`}
                onClick={() => void writeAll(result.files)}
              />
            )}
            <Button
              variant="solid"
              label="Download all"
              onClick={() => downloadAll(result.files)}
            />
          </>
        ) : undefined
      }
    >
      {result === null ? null : !result.ok ? (
        <Alert tone="warning" title="There is nothing to export yet">
          {result.reason}
        </Alert>
      ) : (
        <Stack gap={4}>
          {unshared ? (
            <Alert tone="warning" title="Some fonts may not be shareable">
              The export holds your font files. Share it only with people the fonts’ licences cover.
            </Alert>
          ) : null}
          {written === null ? null : (
            <Alert tone="success" title="Exported">
              {written}
            </Alert>
          )}
          {fault === null ? null : (
            <Alert tone="danger" title="Not written">
              {fault}
            </Alert>
          )}
          <Text size="sm" tone="secondary">
            {folder === null
              ? `Download them all as ${archive}, or one at a time.`
              : `Download them all as ${archive}, or write them into the ${EXPORT_FOLDER}/ folder beside your project, replacing files of the same name.`}
          </Text>
          <List label="Files">
            {result.files.map((file) => (
              <List.Item
                key={file.path}
                title={file.path}
                description={describe(file)}
                trailingActions={[
                  { id: 'download', label: 'Download', onSelect: () => downloadOne(file) },
                ]}
                actionsLabel={(title) => `Actions for ${title}`}
              />
            ))}
          </List>
        </Stack>
      )}
    </Dialog>
  )
}
