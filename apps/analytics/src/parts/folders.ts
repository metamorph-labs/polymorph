import type { TreeItem } from '@polymorph/react-ui'

import type { Folder } from '../state/state'

/** The folders as the tree members take them, each level in name order. */
export function folderTree(folders: readonly Folder[], parentId: string | null = null): TreeItem[] {
  return folders
    .filter((folder) => folder.parentId === parentId)
    .sort((one, other) => one.name.localeCompare(other.name))
    .map((folder) => {
      const children = folderTree(folders, folder.id)
      return { id: folder.id, label: folder.name, ...(children.length > 0 ? { children } : {}) }
    })
}
