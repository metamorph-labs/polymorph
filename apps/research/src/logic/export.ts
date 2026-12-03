import type { Artifact, Version } from '../data/types'

/**
 * An artifact as a file a person keeps. Every version is text already, so an export is that text
 * with the extension its kind reads as.
 */

const EXTENSIONS: Record<string, string> = {
  python: 'py',
  sql: 'sql',
  typescript: 'ts',
  javascript: 'js',
}

/** The file name an artifact's version is saved under. */
export function fileName(artifact: Artifact, version: Version): string {
  const base = artifact.title
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const extension =
    artifact.kind === 'document'
      ? 'md'
      : artifact.kind === 'code'
        ? (EXTENSIONS[version.meta.language ?? ''] ?? 'txt')
        : artifact.kind === 'screen'
          ? 'json'
          : 'csv'
  return `${base === '' ? 'artifact' : base}-v${version.number}.${extension}`
}

/** What a comparison reads: the version's text, with a chart's form said first. */
export function comparable(artifact: Artifact, version: Version): string {
  return artifact.kind === 'chart'
    ? `drawn as: ${version.meta.form ?? 'bar'}\n${version.text}`
    : version.text
}

/** Hands a text to the browser as a file to save. Nothing is sent anywhere. */
export function saveText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
