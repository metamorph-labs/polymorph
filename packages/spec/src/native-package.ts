import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { NATIVE_FILES, nativePackageOf } from './emit-native'
import type { NativePackage, NativePlatform } from './validate'

/**
 * A checkout's member package for a native platform: its contract and the members it draws, read
 * from the generated files `NATIVE_FILES` names. A page has no checkout, and imports the same
 * package as data (`./native/`, `emit-browser.ts`).
 */
export function readNativePackage(root: string, platform: NativePlatform): NativePackage {
  const files = NATIVE_FILES[platform]
  const read = (path: string) => readFileSync(resolve(root, path), 'utf8')
  return nativePackageOf(platform, { contract: read(files.contract), drawn: read(files.drawn) })
}
