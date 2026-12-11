/**
 * A recipe's compiled stylesheet holds its own rules, and each recipe it
 * composes from is a stylesheet of its own that the recipe's module imports
 * first.
 *
 * A CSS Module that composes from another file (`composes: focusRing from
 * '../conventions/focus.module.css'`) is compiled with that file's rules
 * written in front of its own. A build that extracts one stylesheet per recipe
 * therefore writes the focus convention into every recipe that composes from
 * it, and an application carries one copy per member it imports. This plugin
 * takes those rules back out of each dependent, builds each composed recipe as
 * a module with a stylesheet of its own, and lists that stylesheet before the
 * dependent's among the stylesheets the dependent's module imports. A bundler
 * loads a module once, so an application carries each recipe's rules once.
 *
 * The order of the cascade holds: a module imports the stylesheet of every
 * recipe it composes from, directly or through another, before its own, so a
 * recipe's rules always follow the rules they build on.
 *
 * The build fails when a composed recipe's rules are not found whole in a
 * dependent, because the dependent would otherwise ship without them.
 *
 * A vocabulary's build config adds the plugin before the plugin that writes a
 * module's stylesheet imports, which reads `viteMetadata.importedCss`.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const MODULE = /\.module\.css$/
const COMPOSES = /composes:[^;{}]*?\bfrom\s+(['"])([^'"]+)\1/g

/** The files a CSS Module's source composes from, in the order it names them. */
function composedFrom(file) {
  const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const found = []
  for (const match of source.matchAll(COMPOSES)) {
    // `from global` names no file.
    if (!match[2].startsWith('.')) continue
    const path = resolve(dirname(file), match[2])
    if (!found.includes(path)) found.push(path)
  }
  return found
}

/**
 * A stylesheet's top-level statements, each without comments and with every
 * run of white space outside a string as one space. Two compilations of the
 * same rules differ in their comments and blank lines, and in nothing else.
 */
export function statements(css) {
  const out = []
  let current = ''
  let depth = 0
  const push = () => {
    const text = current.trim()
    if (text !== '') out.push(text)
    current = ''
  }
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index]
    if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2)
      index = end === -1 ? css.length : end + 1
      continue
    }
    if (char === '"' || char === "'") {
      let end = index + 1
      while (end < css.length && css[end] !== char) end += css[end] === '\\' ? 2 : 1
      current += css.slice(index, end + 1)
      index = end
      continue
    }
    if (/\s/.test(char)) {
      if (!current.endsWith(' ')) current += ' '
      continue
    }
    current += char
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) push()
    } else if (char === ';' && depth === 0) push()
  }
  push()
  return out
}

/**
 * `whole` without the run of statements equal to `part`, or `null` when `part`
 * is not in it whole. An empty `part` leaves `whole` as it is.
 */
export function withoutRun(whole, part) {
  if (part.length === 0) return whole
  const at = runAt(whole, part)
  return at === -1 ? null : [...whole.slice(0, at), ...whole.slice(at + part.length)]
}

/** Where `part` starts in `whole` as a run of equal statements, or -1. */
function runAt(whole, part) {
  for (let start = 0; start + part.length <= whole.length; start += 1) {
    let same = true
    for (let offset = 0; offset < part.length && same; offset += 1) {
      same = whole[start + offset] === part[offset]
    }
    if (same) return start
  }
  return -1
}

/** @returns {import('vite').Plugin} */
export function composedOnce() {
  /** Each compiled CSS Module's own statements, by its file. */
  const own = new Map()
  /** Each CSS Module's composed files, every one it reaches, the ones it builds on first. */
  const reached = new Map()

  const reach = (file) => {
    const known = reached.get(file)
    if (known !== undefined) return known
    const order = []
    for (const direct of composedFrom(file)) {
      for (const deeper of [...reach(direct), direct]) {
        if (!order.includes(deeper)) order.push(deeper)
      }
    }
    reached.set(file, order)
    return order
  }

  return {
    name: 'polymorph:composed-once',
    apply: 'build',

    async transform(code, id) {
      const file = id.split('?')[0]
      if (!MODULE.test(file) || id.includes('?')) return null
      const composed = reach(file)
      let rest = statements(code)
      for (const dependency of composed) {
        if (!own.has(dependency)) {
          // Compiling the composed recipe runs this hook for it, which records its own rules.
          await this.load({ id: dependency })
          // A module of its own in the build, so its stylesheet is written as a file.
          this.emitFile({ type: 'chunk', id: dependency })
        }
        const rules = own.get(dependency)
        if (rules === undefined) {
          this.error(`${file} composes from ${dependency}, which the build did not compile`)
        }
        const without = withoutRun(rest, rules)
        if (without === null) {
          this.error(`${file} composes from ${dependency}, whose rules are not in its stylesheet`)
        }
        rest = without
      }
      own.set(file, rest)
      if (composed.length === 0) return null
      return { code: rest.join('\n'), map: null }
    },

    generateBundle(_, bundle) {
      /** The stylesheet the build wrote for each CSS Module, by the module's file. */
      const sheets = new Map()
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || chunk.facadeModuleId === null) continue
        const file = chunk.facadeModuleId.split('?')[0]
        if (!MODULE.test(file)) continue
        const css = [...(chunk.viteMetadata?.importedCss ?? [])]
        if (css.length === 1) sheets.set(file, css[0])
      }
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || chunk.facadeModuleId === null) continue
        const composed = reached.get(chunk.facadeModuleId.split('?')[0])
        if (composed === undefined || composed.length === 0 || !chunk.viteMetadata) continue
        const first = composed
          .map((file) => sheets.get(file))
          .filter((sheet) => sheet !== undefined)
        const all = new Set([...first, ...chunk.viteMetadata.importedCss])
        chunk.viteMetadata.importedCss.clear()
        for (const sheet of all) chunk.viteMetadata.importedCss.add(sheet)
      }
    },
  }
}
