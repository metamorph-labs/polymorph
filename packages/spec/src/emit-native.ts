import type ts from 'typescript'

import {
  isAsset,
  isBinding,
  isBlock,
  isEach,
  isElement,
  isObjectValue,
  isWhen,
  onlyWhen,
  whenAnswers,
  whenForm,
  type Binding,
  type ScreenInput,
  type ScreenSpec,
  type SpecEach,
  type SpecElement,
  type SpecValue,
  type SpecWhen,
  type WhenForm,
} from './schema'
import {
  EVENT_HANDLER_ALIAS,
  type NativePackage,
  type NativePlatform,
  type SpecJudges,
} from './validate'
import type { TypeScript } from './typescript-api'

/**
 * What the SwiftUI and Compose screen emitters share
 * (`design/native/screen-contract.md`): the member package each reads, the
 * contract's type table, the generated contract read as names and types, and
 * the walk that turns a spec's tree into calls. Each emitter supplies its
 * language's spelling (`emit-swift.ts`, `emit-kotlin.ts`); every rule the
 * contract states once for both platforms is decided here once.
 *
 * - **The member package** is the generated contract and the members the
 *   package draws (`readNativePackage`). A member it does not draw is a fault
 *   before anything is written, because the emitted call would not compile.
 * - **The type table** maps an input's TypeScript type to a type of the
 *   platform. It is parsed with the compiler's parser into a small tree
 *   (`NativeType`), which each language prints.
 * - **The contract** is read as the structs and enums it declares. A value
 *   the contract has no place for is a `NativeContractError`, never a guess:
 *   a prop the contract cannot express yet (`PMUnsupported…`), a binding whose
 *   input's type is not the prop's, a literal no case holds.
 */

/* -------------------------------------------------------------------------- */
/* The member package                                                         */
/* -------------------------------------------------------------------------- */

/** Where a checkout holds each native platform's generated contract and its list of drawn members. */
export const NATIVE_FILES: Readonly<
  Record<NativePlatform, { contract: string; drawn: string; unsupported: string }>
> = {
  ios: {
    contract: 'platforms/ios/Sources/PolymorphUI/Generated/Contracts.swift',
    drawn: 'platforms/ios/Sources/PolymorphUI/Generated/Fixtures.swift',
    unsupported: 'platforms/ios/Sources/PolymorphUI/Generated/Unsupported.swift',
  },
  android: {
    contract: 'platforms/android/ui/src/generated/kotlin/dev/polymorph/ui/Contracts.kt',
    drawn: 'platforms/android/ui/src/generated/kotlin/dev/polymorph/ui/Members.kt',
    unsupported: 'platforms/android/ui/src/generated/kotlin/dev/polymorph/ui/Unsupported.kt',
  },
}

/**
 * The members a generated file lists as drawn, by the name a screen calls.
 * On iOS, `Fixtures.swift` lists every member file's states fixture, and the
 * conformance law holds each member file to a view and a fixture both. On
 * Android, `Members.kt` declares the composable a screen calls for every
 * member with a rendering.
 */
export function drawnIn(platform: NativePlatform, source: string): string[] {
  return platform === 'ios'
    ? [...source.matchAll(/^\s+(\w+)States\(\),?$/gm)].map((match) => `PM${match[1] as string}`)
    : [...source.matchAll(/^fun (?:<[^>]*> )?(PM\w+)\(/gm)].map((match) => match[1] as string)
}

/**
 * A member package for a native platform from the text of its two generated files: the contract
 * and the file that lists the members it draws (`NATIVE_FILES`). A checkout reads them from disk
 * (`readNativePackage`), and a page imports them as data (`./native/`).
 */
export function nativePackageOf(
  platform: NativePlatform,
  files: { contract: string; drawn: string },
): NativePackage {
  return {
    platform,
    contract: files.contract,
    rendered: drawnIn(platform, files.drawn),
    ...(platform === 'android' ? { calls: files.drawn } : {}),
  }
}

/** Thrown when a native screen is emitted without its platform's member package. */
export class MissingContractError extends Error {
  constructor(platform: NativePlatform, given?: NativePlatform) {
    super(
      given === undefined
        ? `A screen for ${platform} is emitted against its member package, which declares every ` +
            'member’s props — pass `native` (`readNativePackage(root, ' +
            `'${platform}')\`, the text of \`${NATIVE_FILES[platform].contract}\` and the members ` +
            'it draws).'
        : `A screen for ${platform} is emitted against ${platform}’s member package, and the one ` +
            `passed as \`native\` is ${given}’s.`,
    )
    this.name = 'MissingContractError'
  }
}

/**
 * Thrown when the contract has no place for something the spec says: a member
 * with no props, or none the package draws, a prop the contract does not
 * declare or cannot express yet, a value of a kind its type cannot hold.
 */
export class NativeContractError extends Error {
  constructor(language: string, message: string) {
    super(`The ${language} contract cannot express this screen: ${message}`)
    this.name = 'NativeContractError'
  }
}

/* -------------------------------------------------------------------------- */
/* Names and text                                                             */
/* -------------------------------------------------------------------------- */

/** The width every emitted file is laid out at. */
export const WIDTH = 100

/** The vocabulary module whose types are `PM` + their name on a native platform. */
export const VOCABULARY = '@polymorph/react-ui'

export const capitalise = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** `aria-label` → `ariaLabel`, `in-progress` → `inProgress`, as the contract generators name. */
export function camel(text: string): string {
  const words = text.split(/[^A-Za-z0-9]+/).filter(Boolean)
  const joined = words.map((word, index) => (index === 0 ? word : capitalise(word))).join('')
  return `${joined.charAt(0).toLowerCase()}${joined.slice(1)}`
}

/** Prose wrapped to fit `width` columns, one entry per line, a blank line kept as `''`. */
export function wrapped(text: string, width: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split(/\r\n|\n|\r/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line !== '' && line.length + 1 + word.length > width) {
        lines.push(line)
        line = word
      } else {
        line = line === '' ? word : `${line} ${word}`
      }
    }
    lines.push(line)
  }
  return lines
}

/** Prose as line comments, `marker` before each line, wrapped to the width at `indent`. */
export function comment(text: string, indent: number, marker = '//'): string[] {
  const pad = ' '.repeat(indent)
  return wrapped(text, WIDTH - indent - marker.length - 1).map((line) =>
    line === '' ? `${pad}${marker}` : `${pad}${marker} ${line}`,
  )
}

/* -------------------------------------------------------------------------- */
/* The type table                                                             */
/* -------------------------------------------------------------------------- */

/** DOM event types. A parameter of one is left out, because a native member has no DOM event. */
const DOM_EVENTS = new Set([
  'Event',
  'MouseEvent',
  'KeyboardEvent',
  'ChangeEvent',
  'FormEvent',
  'FocusEvent',
  'PointerEvent',
])

/** A type the table does not map: why, as the end of a sentence. */
export class Unmapped extends Error {}

/** A type of the platform, by the contract's table, before a language spells it. */
export type NativeType =
  | { kind: 'string' }
  | { kind: 'number' }
  | { kind: 'boolean' }
  | { kind: 'void' }
  | { kind: 'named'; name: string; args: NativeType[]; nested?: boolean }
  | { kind: 'list'; element: NativeType }
  | { kind: 'set'; element: NativeType }
  /** `Record<string, V>`: a dictionary from text to `value`. */
  | { kind: 'map'; value: NativeType }
  | { kind: 'optional'; inner: NativeType }
  | { kind: 'function'; params: NativeParam[]; result: NativeType }

export interface NativeParam {
  /** The TypeScript signature's name for it, or `null` for a destructured one. */
  name: string | null
  type: NativeType
}

/** `T | null` once, however many times the source says it. */
export const optional = (type: NativeType): NativeType =>
  type.kind === 'optional' ? type : { kind: 'optional', inner: type }

/** An enum a union of string literals becomes, nested in the record that holds its input. */
export interface NativeEnum {
  name: string
  /** Each case's name in the language and the literal it stands for. */
  cases: { name: string; value: string }[]
}

/**
 * An input's place: one of the two records, or a view the app passes to the
 * view beside them, and its type.
 */
export interface MappedInput {
  role: 'action' | 'data' | 'view'
  type: NativeType
  enumeration: NativeEnum | null
}

/** The module and the names an input's type has when it is a view the app passes. */
const VIEW_MODULE = 'react'
const VIEW_TYPES = new Set(['ReactNode', 'ReactElement'])

/** The member packages' type for a view a member draws: `AnyView` in Swift, a composable lambda in Kotlin. */
export const CONTENT = 'PMContent'

/** What a language decides about the type table. */
export interface TypeRules {
  language: string
  /** Type names a nested enum cannot take, because the records use them. */
  reservedTypes: ReadonlySet<string>
  /** A literal's case name, `value` already camelCased; `input` names the enum's input. */
  caseName: (value: string, input: string) => string
  /** Whether an action's parameters need names, as a Kotlin function's do. */
  namedParams: boolean
}

/**
 * What the table reads beside the type: the module `types` names each
 * identifier under, and the contract, when it is at hand, which says which
 * `PM…` names exist and which enum holds a union of vocabulary types.
 */
export interface TypeContext {
  /** The compiler's parser, which reads the type's text. */
  ts: TypeScript
  modules: ReadonlyMap<string, string>
  contract: Contract | null
  rules: TypeRules
  /** Names a nested enum cannot take beyond the language's: the spec's `types` and declarations. */
  taken: ReadonlySet<string>
}

/** Type name → the module `types` names it under. */
export function modulesOf(spec: Pick<ScreenSpec, 'types'>): Map<string, string> {
  const modules = new Map<string, string>()
  for (const [module, names] of Object.entries(spec.types ?? {})) {
    for (const name of names) modules.set(name, module)
  }
  return modules
}

/** Types the member package's foundation declares beside the contract, by their web name. */
const FOUNDATION_TYPES: ReadonlyMap<string, readonly string[]> = new Map([
  ['PMControlSize', ['sm', 'md', 'lg']],
])

/** The questions the table asks of a parsed type, over the compiler's API. */
function typeReading(ts: TypeScript) {
  /** A scalar keyword's web name and the type each language's case carries it as. */
  const scalarOf = (kind: ts.SyntaxKind) => {
    switch (kind) {
      case ts.SyntaxKind.StringKeyword:
        return { web: 'string', swift: 'String', kotlin: 'String' }
      case ts.SyntaxKind.NumberKeyword:
        return { web: 'number', swift: 'Double', kotlin: 'Double' }
      case ts.SyntaxKind.BooleanKeyword:
        return { web: 'boolean', swift: 'Bool', kotlin: 'Boolean' }
      default:
        return undefined
    }
  }

  /** The text of a node, for a fault. */
  const textOf = (node: ts.Node, file: ts.SourceFile) => node.getText(file).replace(/\s+/g, ' ')

  const stripParens = (node: ts.TypeNode): ts.TypeNode => {
    let inner = node
    while (ts.isParenthesizedTypeNode(inner)) inner = inner.type
    return inner
  }

  const isNullish = (node: ts.TypeNode) => {
    const inner = stripParens(node)
    return (
      inner.kind === ts.SyntaxKind.UndefinedKeyword ||
      (ts.isLiteralTypeNode(inner) && inner.literal.kind === ts.SyntaxKind.NullKeyword)
    )
  }

  /** A reference's name, `React.` dropped: `MouseEvent`, `ReactEventHandler`. */
  const referenceName = (type: ts.TypeReferenceNode): string | null => {
    if (ts.isIdentifier(type.typeName)) return type.typeName.text
    return ts.isIdentifier(type.typeName.left) && type.typeName.left.text === 'React'
      ? type.typeName.right.text
      : null
  }

  /** A DOM event type, `React.` or not, alone or with `undefined`. */
  const isDomEvent = (node: ts.TypeNode): boolean => {
    const inner = stripParens(node)
    const solid = ts.isUnionTypeNode(inner)
      ? inner.types.filter((part) => !isNullish(part))
      : [inner]
    return (
      solid.length > 0 &&
      solid.every((part) => {
        const type = stripParens(part)
        return ts.isTypeReferenceNode(type) && DOM_EVENTS.has(referenceName(type) ?? '')
      })
    )
  }

  /** `void`, or a `Promise<void>` the member does not wait for: an action's result that is nothing. */
  const isNothing = (node: ts.TypeNode): boolean => {
    const type = stripParens(node)
    if (type.kind === ts.SyntaxKind.VoidKeyword) return true
    return (
      ts.isTypeReferenceNode(type) &&
      referenceName(type) === 'Promise' &&
      type.typeArguments?.length === 1 &&
      stripParens(type.typeArguments[0] as ts.TypeNode).kind === ts.SyntaxKind.VoidKeyword
    )
  }

  return { scalarOf, textOf, stripParens, isNullish, referenceName, isDomEvent, isNothing }
}

/** Whether the contract, or the foundation beside it, declares a type of this name. */
const declares = (contract: Contract, name: string) =>
  contract.structs.has(name) || contract.enums.has(name) || FOUNDATION_TYPES.has(name)

/**
 * One input's type, by the contract's table. Throws `Unmapped` for a type the
 * table does not map; `nativeInputFault` turns that into the validator's fault.
 */
export function mapInput(input: ScreenInput, context: TypeContext): MappedInput {
  const { ts, modules, contract, rules } = context
  const { scalarOf, textOf, stripParens, isNullish, referenceName, isDomEvent, isNothing } =
    typeReading(ts)
  const file = ts.createSourceFile(
    'input.ts',
    `type T = ${input.type}`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const [alias] = file.statements
  if (alias === undefined || !ts.isTypeAliasDeclaration(alias)) {
    throw new Unmapped('is not a type')
  }

  // A view the app passes, as a web screen takes a node: an input of its own, the view's
  // parameter beside the model and the actions, drawn where it is bound.
  const isView = (node: ts.TypeNode): boolean => {
    const type = stripParens(node)
    return (
      ts.isTypeReferenceNode(type) &&
      ts.isIdentifier(type.typeName) &&
      VIEW_TYPES.has(type.typeName.text) &&
      modules.get(type.typeName.text) === VIEW_MODULE &&
      type.typeArguments === undefined
    )
  }
  if (isView(alias.type)) {
    return { role: 'view', type: { kind: 'named', name: CONTENT, args: [] }, enumeration: null }
  }

  let enumeration: NativeEnum | null = null

  const literalUnion = (values: string[]): NativeType => {
    if (enumeration !== null) {
      throw new Unmapped(
        'holds two unions of string literals, and each would be an enum named after the input — ' +
          'name one in `types`',
      )
    }
    const name = capitalise(camel(input.name))
    if (rules.reservedTypes.has(name) || context.taken.has(name)) {
      throw new Unmapped(
        `is a union of string literals, which becomes an enum named \`${name}\` after the input, ` +
          `and the file already uses that name — name the union in \`types\``,
      )
    }
    const seen = new Set<string>()
    const cases = values.map((value) => {
      const caseName = rules.caseName(camel(value), input.name)
      if (seen.has(caseName)) {
        throw new Unmapped(
          `has two literals that are both the case \`${caseName}\` once ${
            rules.language === 'Swift' ? 'camelCased' : 'PascalCased'
          } — ${rules.language} needs one name per case`,
        )
      }
      seen.add(caseName)
      return { name: caseName, value }
    })
    enumeration = { name, cases }
    return { kind: 'named', name, args: [], nested: true }
  }

  const map = (node: ts.TypeNode, position: 'value' | 'result'): NativeType => {
    const type = stripParens(node)

    if (ts.isUnionTypeNode(type)) {
      const solid = type.types.filter((part) => !isNullish(part))
      const nullable = solid.length < type.types.length
      if (solid.length === 0) {
        throw new Unmapped(
          `is \`null\` or \`undefined\` alone, which has no ${rules.language} type`,
        )
      }
      // `void | Promise<void>`: the member calls the function and does not wait for it.
      if (position === 'result' && solid.every(isNothing)) {
        return nullable ? optional({ kind: 'void' }) : { kind: 'void' }
      }
      let mapped: NativeType
      const strings = solid.map(stripParens)
      const literals = strings.every((part) => ts.isLiteralTypeNode(part))
      const numbers = literals
        ? strings.map((part) => {
            const literal = (part as ts.LiteralTypeNode).literal
            return ts.isNumericLiteral(literal) ? Number(literal.text) : null
          })
        : []
      // A union of number literals is the member package's enum of those raw values, as
      // TimeInput's `hourCycle` (`12 | 24`) is `PMTimeInputHourCycle`.
      const numbered =
        literals && contract !== null && numbers.every((value) => value !== null)
          ? rawNamed(contract, numbers as number[])
          : null
      if (numbered !== null) {
        mapped = { kind: 'named', name: numbered, args: [] }
      } else if (
        literals &&
        !strings.every((part) => ts.isStringLiteral((part as ts.LiteralTypeNode).literal))
      ) {
        throw new Unmapped(
          `holds the literals \`${textOf(type, file)}\`; only a union of string literals, or of ` +
            'numbers the member package declares an enum of, maps',
        )
      } else if (literals) {
        mapped = literalUnion(
          strings.map((part) => ((part as ts.LiteralTypeNode).literal as ts.StringLiteral).text),
        )
      } else if (solid.length === 1) {
        mapped = map(solid[0] as ts.TypeNode, position)
      } else {
        // Each branch as the payload of a case: a vocabulary type is `PM` + its name, and text,
        // a number or a boolean the language's own, as a chart's `string | number` is.
        const payloads = strings.map((part) => {
          if (
            ts.isTypeReferenceNode(part) &&
            ts.isIdentifier(part.typeName) &&
            part.typeArguments === undefined &&
            modules.get(part.typeName.text) === VOCABULARY
          ) {
            return { name: part.typeName.text, payload: `PM${part.typeName.text}` }
          }
          const scalar = scalarOf(part.kind)
          return scalar === undefined
            ? null
            : { name: scalar.web, payload: scalar[rules.language === 'Swift' ? 'swift' : 'kotlin'] }
        })
        if (payloads.some((branch) => branch === null)) {
          throw new Unmapped(
            `is a union of unlike types (\`${textOf(type, file)}\`), which no one ${rules.language} ` +
              'type holds — name one type for it: a vocabulary type such as `CheckedState`, or one ' +
              'of the app’s, in `types`',
          )
        }
        const branches = payloads as { name: string; payload: string }[]
        const named =
          contract === null
            ? `PM${branches.map(({ name }) => capitalise(name)).join('Or')}`
            : unionNamed(
                contract,
                branches.map(({ payload }) => payload),
              )
        if (named === null) {
          throw new Unmapped(
            `is a union of ${branches.map(({ name }) => `\`${name}\``).join(', ')}, and the member ` +
              'package declares no enum of those branches — name a vocabulary type that holds ' +
              'them in `types`, or one of the app’s',
          )
        }
        mapped = { kind: 'named', name: named, args: [] }
      }
      return nullable ? optional(mapped) : mapped
    }

    if (isNullish(type)) {
      throw new Unmapped(`is \`null\` or \`undefined\` alone, which has no ${rules.language} type`)
    }
    if (ts.isLiteralTypeNode(type)) {
      if (ts.isStringLiteral(type.literal)) return literalUnion([type.literal.text])
      throw new Unmapped(
        `holds the literal \`${textOf(type, file)}\`; only a union of string literals maps, as an enum`,
      )
    }

    switch (type.kind) {
      case ts.SyntaxKind.StringKeyword:
        return { kind: 'string' }
      case ts.SyntaxKind.NumberKeyword:
        return { kind: 'number' }
      case ts.SyntaxKind.BooleanKeyword:
        return { kind: 'boolean' }
      // Any JSON value: the member packages' `PMJSONValue`, as their contracts
      // map a member's `unknown`.
      case ts.SyntaxKind.UnknownKeyword:
        return { kind: 'named', name: 'PMJSONValue', args: [] }
      case ts.SyntaxKind.VoidKeyword:
        if (position === 'result') return { kind: 'void' }
        break
      default:
        break
    }

    if (ts.isArrayTypeNode(type)) {
      return { kind: 'list', element: map(type.elementType, 'value') }
    }
    if (
      ts.isTypeOperatorNode(type) &&
      type.operator === ts.SyntaxKind.ReadonlyKeyword &&
      ts.isArrayTypeNode(stripParens(type.type))
    ) {
      return map(type.type, 'value')
    }

    if (isView(type)) {
      throw new Unmapped(
        `holds a view, and a view the app passes is an input by itself (\`"type": "${textOf(type, file)}"\`), ` +
          'not part of a list, a union or a function — declare one input for each view',
      )
    }

    if (ts.isTypeReferenceNode(type)) {
      const name = referenceName(type)
      // React's handler aliases are each a function of one DOM event, which a
      // native member has none of: an action that takes nothing.
      if (name !== null && EVENT_HANDLER_ALIAS.test(name)) {
        return { kind: 'function', params: [], result: { kind: 'void' } }
      }
      if (name !== null && ts.isIdentifier(type.typeName)) {
        if (position === 'result' && isNothing(type)) return { kind: 'void' }
        // `Readonly<T>` says the screen does not change the value, which a native value type
        // already holds: it is `T`.
        if (name === 'Readonly' && type.typeArguments?.length === 1 && !modules.has(name)) {
          return map(type.typeArguments[0] as ts.TypeNode, position)
        }
        // `Record<string, V>`: a dictionary from text, as a chart's row is.
        if (name === 'Record' && type.typeArguments?.length === 2 && !modules.has(name)) {
          const [key, value] = type.typeArguments as unknown as [ts.TypeNode, ts.TypeNode]
          if (stripParens(key).kind !== ts.SyntaxKind.StringKeyword) {
            throw new Unmapped(
              `is a \`Record\` keyed by \`${textOf(key, file)}\`; only a \`Record\` keyed by \`string\` maps, as a dictionary`,
            )
          }
          return { kind: 'map', value: map(value, 'value') }
        }
        const args = (type.typeArguments ?? []).map((arg) => map(arg, 'value'))
        if ((name === 'Array' || name === 'ReadonlyArray') && args.length === 1) {
          return { kind: 'list', element: args[0] as NativeType }
        }
        if ((name === 'Set' || name === 'ReadonlySet') && args.length === 1) {
          return { kind: 'set', element: args[0] as NativeType }
        }
        const module = modules.get(name)
        // The web's `File`, a file a person chose: the member packages' `PMFile`,
        // unless `types` names an app's own type of that name.
        if (module === undefined && name === 'File' && args.length === 0) {
          return { kind: 'named', name: 'PMFile', args: [] }
        }
        if (module === undefined) {
          throw new Unmapped(
            `names \`${name}\`, which \`types\` does not declare — a vocabulary type is named under ` +
              `\`${VOCABULARY}\`, and the app’s own under its module`,
          )
        }
        return { kind: 'named', name: namedType(name, module, contract), args }
      }
    }

    if (ts.isFunctionTypeNode(type)) {
      if (type.typeParameters !== undefined) {
        throw new Unmapped('is a generic function, which a closure cannot be')
      }
      const params = type.parameters
        .filter((param) => param.type === undefined || !isDomEvent(param.type))
        .map((param): NativeParam => {
          if (param.dotDotDotToken !== undefined) {
            throw new Unmapped('takes a rest parameter, which a closure cannot')
          }
          if (param.type === undefined) {
            throw new Unmapped(`has a parameter with no type, \`${textOf(param, file)}\``)
          }
          const name = ts.isIdentifier(param.name) ? param.name.text : null
          if (name === null && rules.namedParams) {
            throw new Unmapped(
              `has a destructured parameter, \`${textOf(param, file)}\`, and ${rules.language} ` +
                'declares each of an action’s parameters by name — name it',
            )
          }
          const mapped = map(param.type, 'value')
          return { name, type: param.questionToken === undefined ? mapped : optional(mapped) }
        })
      return { kind: 'function', params, result: map(type.type, 'result') }
    }

    if (ts.isTypeLiteralNode(type)) {
      throw new Unmapped(
        `is an object type literal — ${rules.language} types by name, so name the structure: a ` +
          'vocabulary type such as `FilterResultCount`, or one of the app’s, in `types`',
      )
    }

    throw new Unmapped(
      `holds \`${textOf(type, file)}\`, which the contract’s type table does not map`,
    )
  }

  /**
   * A name `types` declares, in the platform's terms: a vocabulary type is
   * `PM` + its name, which the member package must declare when it is at
   * hand; a type from a package the member package also declares (`CalendarDate`
   * from `@internationalized/date`) is the package's; any other is the app's.
   */
  function namedType(name: string, module: string, known: Contract | null): string {
    const vocabulary = `PM${name}`
    if (module === VOCABULARY) {
      if (known !== null && !declares(known, vocabulary)) {
        throw new Unmapped(
          `names \`${name}\`, and the member package declares no \`${vocabulary}\` — use a ` +
            'vocabulary type the package declares, or one of the app’s',
        )
      }
      return vocabulary
    }
    return !module.startsWith('.') && known !== null && declares(known, vocabulary)
      ? vocabulary
      : name
  }

  // An action is a function alone or with `null` or `undefined`: the mapping
  // keeps its signature exactly then, and makes it a value of the record
  // inside an array or a type argument.
  const mapped = map(alias.type, 'value')
  const solid = mapped.kind === 'optional' ? mapped.inner : mapped
  return { role: solid.kind === 'function' ? 'action' : 'data', type: mapped, enumeration }
}

/**
 * Why an input's type has no type by the contract's table, as the end of a
 * sentence, or `null` when it maps. The validator's judge for a native
 * screen (`SpecJudges.nativeType`), with the contract when it is at hand.
 */
export function nativeInputFault(
  input: ScreenInput,
  spec: ScreenSpec,
  rules: TypeRules,
  contract: Contract | null,
  declared: readonly string[],
  ts: TypeScript,
): string | null {
  try {
    mapInput(input, {
      ts,
      modules: modulesOf(spec),
      contract,
      rules,
      taken: new Set([...Object.values(spec.types ?? {}).flat(), ...declared]),
    })
    return null
  } catch (error) {
    if (error instanceof Unmapped) return error.message
    throw error
  }
}

/**
 * The union enum of `payloads`, by the type each case carries: `SelectOption |
 * SelectOptionGroup` is the enum whose cases hold `PMSelectOption` and
 * `PMSelectOptionGroup`, and a chart's `string | number` the one whose cases
 * hold `String` and `Double`.
 */
/** The enum whose cases have exactly these raw numbers, when the package declares one. */
function rawNamed(contract: Contract, values: number[]): string | null {
  const wanted = new Set(values)
  for (const [name, union] of contract.enums) {
    const raws = union.cases.map((entry) => entry.raw)
    if (
      raws.length === wanted.size &&
      raws.every((raw) => typeof raw === 'number' && wanted.has(raw))
    ) {
      return name
    }
  }
  return null
}

function unionNamed(contract: Contract, payloads: string[]): string | null {
  const wanted = new Set(payloads)
  for (const [name, union] of contract.enums) {
    const payloads = union.cases.map((entry) => entry.payload)
    if (
      payloads.length === wanted.size &&
      payloads.every((payload) => payload !== null && wanted.has(payload))
    ) {
      return name
    }
  }
  return null
}

/* -------------------------------------------------------------------------- */
/* The contract, read                                                         */
/* -------------------------------------------------------------------------- */

export interface ContractParam {
  label: string
  type: string
  /** It has a default, so a call may leave it out. */
  defaulted: boolean
}

export interface ContractStruct {
  /** The parameters of its first initialiser or constructor, or of its one. */
  params: ContractParam[]
  /** Its type parameters: `Row` for `PMDataTableProps<Row>`. */
  generics: string[]
  /**
   * The ways a call writes it, where there are several: a held value's two,
   * with `value` and without, and a moded value's two per case (Slider's
   * `range`). Absent for a struct with one.
   */
  shapes?: ContractShape[]
  /** Each field's stored type, by its label, where the shapes take other types. */
  fields?: Map<string, string>
}

/** One way a call writes a struct: its parameters, and the props it sets itself. */
export interface ContractShape {
  params: ContractParam[]
  /**
   * The props the shape sets to a literal and takes no parameter for, each as
   * the language writes the literal: a moded value's mode, `range = true`.
   */
  fixed: Map<string, string>
}

export interface ContractCase {
  name: string
  raw: string | number | null
  payload: string | null
}

export interface ContractEnum {
  cases: ContractCase[]
  /** For a union of payload-free cases: each case's web branch (`true`, `'indeterminate'`), in order. */
  branches: string[] | null
}

/** The structs and enums a generated contract declares, by name. */
export interface Contract {
  structs: Map<string, ContractStruct>
  enums: Map<string, ContractEnum>
}

/**
 * A union enum's branches, from the doc comment the generators write above it:
 * "The web's `CheckedState`: `false`, `true`, `'indeterminate'`, one case
 * each". `null` for any other enum, or when the count does not match.
 */
export function branchesOf(doc: string[], count: number): string[] | null {
  const text = doc.join(' ')
  const end = text.indexOf(', one case each')
  if (end === -1) return null
  const head = text.slice(0, end)
  const list = head.includes('`: ') ? head.slice(head.indexOf('`: ') + 3) : head
  const branches = [...list.matchAll(/`([^`]+)`/g)].map((match) => match[1] as string)
  return branches.length === count ? branches : null
}

/** `PMDataTableColumn<Row>` → `PMDataTableColumn`. */
export const withoutGenerics = (type: string) => type.replace(/<.*>$/, '')

/** `Row, Column` → `['Row', 'Column']`. */
export const genericsOf = (text: string | undefined) =>
  text === undefined ? [] : text.split(',').map((name) => name.trim())

/* -------------------------------------------------------------------------- */
/* Code, and how it is laid out                                               */
/* -------------------------------------------------------------------------- */

export type Code =
  | { kind: 'atom'; text: string }
  | { kind: 'call'; callee: string; args: Arg[]; trailing: Code | null; comment: string | null }
  /** `{ … }`, `opener` before it (`Group `), and `params` after it (`message in`). */
  | { kind: 'block'; opener: string; items: Code[]; params?: string }
  | { kind: 'array'; items: Code[] }
  /**
   * A statement a view builder or a composable body reads, never a value: an
   * `if`, a `switch` or a `when`, line by line, each line at its depth below
   * the statement's own.
   */
  | { kind: 'flow'; lines: FlowLine[] }

/**
 * One line of a statement or an expression laid out on many lines: text, or code laid out at
 * `depth` levels below it, after `lead` (`? `).
 */
export type FlowLine =
  { text: string; depth: number } | { code: Code; depth: number; lead?: string }

export interface Arg {
  label: string | null
  value: Code
}

export const atom = (text: string): Code => ({ kind: 'atom', text })
export const call = (
  callee: string,
  args: Arg[],
  note: string | null = null,
  trailing: Code | null = null,
): Code => ({ kind: 'call', callee, args, trailing, comment: note })
export const block = (opener: string, items: Code[], params?: string): Code => ({
  kind: 'block',
  opener,
  items,
  ...(params === undefined ? {} : { params }),
})
export const flow = (lines: FlowLine[]): Code => ({ kind: 'flow', lines })

/** Whether code is a statement that only a view builder or a composable body holds. */
export const isFlow = (code: Code): boolean => code.kind === 'flow'

/** How a language writes the parts of a call. */
export interface Style {
  /** Spaces per level. */
  indent: number
  /** What precedes a labelled argument's value: `label: ` or `label = `. */
  label: (label: string) => string
  /** Whether the last argument of a call laid out on many lines takes a comma too. */
  trailingComma: boolean
  /** Whether a block of one item may sit on one line: `{ PMButton(…) }`. */
  flatBlocks: boolean
}

/** The code on one line, or `null` when it holds a comment or a block, which take lines of their own. */
function flat(code: Code, style: Style): string | null {
  switch (code.kind) {
    case 'atom':
      return code.text
    case 'flow':
      return null
    case 'block': {
      if (code.params !== undefined) return null
      if (!style.flatBlocks || code.opener !== '') return null
      if (code.items.length === 0) return '{}'
      if (code.items.length > 1) return null
      const only = flat(code.items[0] as Code, style)
      return only === null ? null : `{ ${only} }`
    }
    case 'array': {
      const items = code.items.map((item) => flat(item, style))
      return items.includes(null) ? null : `[${items.join(', ')}]`
    }
    case 'call': {
      if (code.comment !== null) return null
      const args = flatArgs(code.args, style)
      if (args === null) return null
      if (code.trailing === null) return `${code.callee}(${args})`
      const trailing = flat(code.trailing, style)
      if (trailing === null) return null
      return code.args.length === 0
        ? `${code.callee} ${trailing}`
        : `${code.callee}(${args}) ${trailing}`
    }
  }
}

function flatArgs(args: Arg[], style: Style): string | null {
  const written = args.map((arg) => {
    const value = flat(arg.value, style)
    return value === null ? null : `${arg.label === null ? '' : style.label(arg.label)}${value}`
  })
  return written.includes(null) ? null : written.join(', ')
}

/**
 * The code's lines at `indent`, with `lead` (an argument's label) before it and
 * `tail` (a comma) after. A call that fits stays on one line; one that does
 * not puts each argument on its own line. A comment goes on the lines above.
 */
export function layout(code: Code, indent: number, style: Style, lead = '', tail = ''): string[] {
  const pad = ' '.repeat(indent)
  const inner = indent + style.indent
  const above = code.kind === 'call' && code.comment !== null ? comment(code.comment, indent) : []
  const oneLine = flat(code, style)
  if (oneLine !== null && pad.length + lead.length + oneLine.length + tail.length <= WIDTH) {
    return [...above, `${pad}${lead}${oneLine}${tail}`]
  }
  const items = (list: Code[]) => list.flatMap((item) => layout(item, inner, style))
  const opens = (params: string | undefined) => (params === undefined ? '{' : `{ ${params}`)
  switch (code.kind) {
    case 'atom':
      return [`${pad}${lead}${code.text}${tail}`]
    case 'flow':
      // The first line takes the lead and the last the tail, so a flow can be an argument.
      return code.lines.flatMap((line, index) => {
        const at = indent + line.depth * style.indent
        const end = index === code.lines.length - 1 ? tail : ''
        if ('text' in line) {
          return [`${' '.repeat(at)}${index === 0 ? lead : ''}${line.text}${end}`]
        }
        return layout(line.code, at, style, line.lead ?? '', end)
      })
    case 'block':
      return [
        `${pad}${lead}${code.opener}${opens(code.params)}`,
        ...items(code.items),
        `${pad}}${tail}`,
      ]
    case 'array':
      return [
        `${pad}${lead}[`,
        ...code.items.flatMap((item) => layout(item, inner, style, '', ',')),
        `${pad}]${tail}`,
      ]
    case 'call': {
      const args = code.args.flatMap((arg, index) =>
        layout(
          arg.value,
          inner,
          style,
          arg.label === null ? '' : style.label(arg.label),
          style.trailingComma || index < code.args.length - 1 ? ',' : '',
        ),
      )
      if (code.trailing === null) {
        return [...above, `${pad}${lead}${code.callee}(`, ...args, `${pad})${tail}`]
      }
      const body = code.trailing.kind === 'block' ? items(code.trailing.items) : []
      const brace = opens(code.trailing.kind === 'block' ? code.trailing.params : undefined)
      const together = flatArgs(code.args, style)
      const head =
        code.args.length === 0
          ? [`${pad}${lead}${code.callee} ${brace}`]
          : together !== null &&
              pad.length + lead.length + code.callee.length + together.length + brace.length + 3 <=
                WIDTH
            ? [`${pad}${lead}${code.callee}(${together}) ${brace}`]
            : [`${pad}${lead}${code.callee}(`, ...args, `${pad}) ${brace}`]
      return [...above, ...head, ...body, `${pad}}${tail}`]
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Types the contract writes                                                  */
/* -------------------------------------------------------------------------- */

/** A contract type's shape: its base type, how many optional levels wrap it, and what it is. */
export interface Shape {
  base: string
  optional: number
  closure: boolean
  /** It draws: `PMContent`. */
  content: boolean
}

/** The index of the bracket that closes the one at 0, or -1. */
export function closes(text: string): number {
  let depth = 0
  for (let at = 0; at < text.length; at += 1) {
    if ('(<['.includes(text[at] as string)) depth += 1
    else if (')>]'.includes(text[at] as string) && !(text[at] === '>' && text[at - 1] === '-')) {
      depth -= 1
      if (depth === 0) return at
    }
  }
  return -1
}

/**
 * Whether a type is a function at its top level: an arrow outside every
 * bracket. `(Row) -> String?` is a function whose result is optional, and
 * `((Row) -> String)?` an optional function.
 */
export function topLevelArrow(text: string): boolean {
  let depth = 0
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at] as string
    if (char === '-' && text[at + 1] === '>') {
      if (depth === 0) return true
      at += 1
    } else if ('(<['.includes(char)) depth += 1
    else if (')>]'.includes(char)) depth -= 1
  }
  return false
}

/** The text without the parentheses around all of it. */
export function unparenthesised(text: string): string {
  let inner = text.trim()
  while (inner.startsWith('(') && closes(inner) === inner.length - 1) inner = inner.slice(1, -1)
  return inner
}

/**
 * Whether a contract type, as a language prints it, fits an input's printed
 * type: the same type once whitespace is ignored, with the member's type
 * parameters standing for any type and the prop's optional levels taken off
 * one by one, because a value fits where an optional one is wanted.
 */
export function fits(
  given: string,
  wanted: string,
  generics: readonly string[],
  unwrap: (type: string) => string | null,
): boolean {
  const normal = (text: string) => text.replace(/\s+/g, ' ').trim()
  const target = normal(given)
  for (let type: string | null = normal(wanted); type !== null; type = unwrap(type)) {
    if (matches(target, type, generics)) return true
  }
  return false
}

function matches(given: string, wanted: string, generics: readonly string[]): boolean {
  if (generics.length === 0) return given === wanted
  const seen = new Set<string>()
  const escaped = wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = escaped.replace(new RegExp(`\\b(${generics.join('|')})\\b`, 'g'), (name) => {
    if (seen.has(name)) return `\\k<${name}>`
    seen.add(name)
    return `(?<${name}>[^()]+?)`
  })
  return new RegExp(`^${pattern}$`).test(given)
}

/* -------------------------------------------------------------------------- */
/* The tree                                                                   */
/* -------------------------------------------------------------------------- */

/** How a language spells what the walk produces. */
export interface Dialect {
  language: string
  platform: NativePlatform
  style: Style
  scalars: { string: string; number: string; boolean: string }
  /** The name a member or a compound part is drawn by, as `NativePackage.rendered` lists it. */
  drawnBy: (component: string) => string
  /** A member's call: its arguments in the contract's order, and a slot that trails, if any. */
  member: (
    component: string,
    struct: ContractStruct,
  ) => { params: ContractParam[]; trailing: ContractParam | null }
  /** The call of a member, from its arguments and the slot that trails. */
  call: (component: string, args: Arg[], trailing: Code | null, note: string | null) => Code
  shape: (type: string) => Shape
  /** One optional level off a contract type, or `null` when it has none. */
  unwrap: (type: string) => string | null
  /** The element type of a list or a set the contract writes, or `null`. */
  sequence: (base: string) => { element: string; set: boolean } | null
  string: (text: string) => string
  number: (value: number) => string
  /** `PMGridColumns`'s case `columns4`: `.columns4` or `PMGridColumns.Columns4`. */
  enumCase: (enumName: string, caseName: string) => string
  /** A foundation enum's case for a literal, which is the case's name. */
  foundationCase: (enumName: string, raw: string) => string
  /** `null` where the type is optional at `level`. */
  none: (shape: Shape) => Code | null
  /** A value placed in a type: a model value, a literal or an action. */
  given: (code: Code, shape: Shape, source: 'model' | 'literal' | 'action') => Code
  list: (items: Code[], set: boolean) => Code
  struct: (name: string, args: Arg[]) => Code
  unionCase: (enumName: string, caseName: string, payload: Code) => Code
  /** Text drawn where a view goes, as the web draws a text node. */
  text: (value: Code) => Code
  /** What a content slot draws, or `null` when it draws nothing and may be left out. */
  content: (drawn: Code[], optional: boolean) => Code | null
  /**
   * An optional content slot that holds the views of the first branch whose test holds, and
   * nothing while none does: `test ? AnyView(…) : nil` in Swift, `if (test) { { … } } else null`
   * in Kotlin.
   */
  choice: (branches: { test: string; drawn: Code[] }[]) => Code
  /** The test that an enum input is one case: `model.step == .code`. */
  isCase: (subject: string, owner: string, enumName: string, caseName: string) => string
  /** The code a binding to an input reads; an item of an enclosing `$each` is read by its name. */
  binding: (path: string, role: InputRole) => string
  /** One view for each item of a list, told apart by `key` into the item, or by the item. */
  each: (list: string, item: string, key: string | null, body: Code) => Code
  /** `then` while a condition holds, and `otherwise`, if any, while it does not. */
  ifElse: (condition: string, then: Code[], otherwise: Code[] | null) => Code
  /**
   * What each case of an input's enum draws, and nothing for the others when
   * `rest` says some are left: the enum is the one the model declares for the
   * input, named `owner.enumName`.
   */
  switchOn: (
    subject: string,
    owner: string,
    enumName: string,
    cases: { name: string; body: Code[] }[],
    rest: boolean,
  ) => Code
  /** A closure that takes `params` (`_` for one it does not read) and runs `body`. */
  closure: (params: string[], body: string) => Code
  /** An action called with `args`: `actions.onOpen(ticket)`, an optional one only when it is set. */
  invoke: (path: string, role: InputRole, args: string[]) => string
  /** What a slot that draws nothing holds, where the language needs a view. */
  nothing: Code
  /** A view the app passes, drawn where it is bound: `composer` in Swift, `composer()` in Kotlin. */
  slot: (name: string) => Code
}

/**
 * A binding's input: model data, an action, an action the app may leave
 * unset, the item of an enclosing `$each`, or a view the app passes.
 */
export type InputRole = 'data' | 'action' | 'optionalAction' | 'item' | 'view'

/** An input as the walk reads it. */
export interface WalkInput {
  role: InputRole
  /** Its type as the language prints it, so a binding is checked. */
  printed: string
  /** An action's parameter names, in order: what a closure that passes an item names the rest. */
  params?: (string | null)[]
  /** A union of string literals: the enum the record declares for it. */
  enumeration?: NativeEnum | null
  /** A list's or a set's item type, as the language prints it. */
  element?: string
}

/** What the walk reads beside the tree. */
export interface Walk {
  dialect: Dialect
  contract: Contract
  rendered: ReadonlySet<string>
  /** Each input by name: its role, its printed type and what a list or a choice reads of it. */
  inputs: ReadonlyMap<string, WalkInput>
  /** The model's name, which a nested enum of one of its inputs is named under. */
  model: string
  /** The items of the `$each`es around what is being written, innermost last. */
  items: { name: string; printed: string | undefined }[]
}

/** `a`, `a and b`, `a, b and c`. */
const listed = (items: readonly string[]): string =>
  items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] as string}`

/**
 * What to write where a value or an input is not of the type a contract's
 * prop declares: the input typed as the prop is on the web, with each
 * vocabulary type it names, which `types` imports from the vocabulary.
 */
function typedAs(type: string): string {
  const vocabulary = [
    ...new Set(
      [...type.matchAll(/\bPM([A-Z]\w*)/g)]
        .map((match) => match[1] as string)
        .filter((name) => !NATIVE_ONLY.has(name)),
    ),
  ]
  return vocabulary.length === 0
    ? 'give it a value of that type, or bind an input of that type'
    : `bind an input of that type, which names ${listed(vocabulary.map((name) => `\`${name}\``))}: declare ${vocabulary.length === 1 ? 'it' : 'them'} in \`types\` under \`${VOCABULARY}\`, and write ${vocabulary.length === 1 ? 'it' : 'each'} in the input's type by ${vocabulary.length === 1 ? 'its' : 'their'} web name`
}

/** The member packages' types with no web name, which a spec cannot import. */
const NATIVE_ONLY = new Set(['Content', 'LoadStatus', 'Some'])

/** A value the contract has no place for. */
const fault = (walk: Walk, message: string): never => {
  throw new NativeContractError(walk.dialect.language, message)
}

/**
 * `onSave` → its role and printed type; a dotted path into model data has
 * neither. An item of an enclosing `$each` is an item, whose type is its
 * list's item type when the list is an input.
 */
function inputOf(path: string, walk: Walk): { role: InputRole; printed: string | undefined } {
  const [head = path, ...rest] = path.split('.')
  const item = [...walk.items].reverse().find((entry) => entry.name === head)
  if (item !== undefined) {
    return { role: 'item', printed: rest.length === 0 ? item.printed : undefined }
  }
  const input = walk.inputs.get(head)
  return { role: input?.role ?? 'data', printed: rest.length === 0 ? input?.printed : undefined }
}

/**
 * An input as the walk reads it, from its mapped type: its role, its printed
 * type, an action's parameter names, a literal union's enum and a list's item
 * type. `print` is the language's spelling of a mapped type.
 */
export function walkInput(mapped: MappedInput, print: (type: NativeType) => string): WalkInput {
  const solid = mapped.type.kind === 'optional' ? mapped.type.inner : mapped.type
  const role: InputRole =
    mapped.role === 'view'
      ? 'view'
      : mapped.role === 'data'
        ? 'data'
        : mapped.type.kind === 'optional'
          ? 'optionalAction'
          : 'action'
  return {
    role,
    printed: print(mapped.type),
    ...(solid.kind === 'function' ? { params: solid.params.map((param) => param.name) } : {}),
    enumeration: mapped.enumeration,
    ...(mapped.type.kind === 'list' || mapped.type.kind === 'set'
      ? { element: print(mapped.type.element) }
      : {}),
  }
}

/** The number of parameters a closure type the contract prints takes: `@MainActor (Bool) -> Void` is 1. */
export function closureArity(type: string): number {
  const text = unparenthesised(type.trim()).replace(/^@MainActor\s+/, '')
  if (!text.startsWith('(')) return 0
  const inside = text.slice(1, closes(text)).trim()
  if (inside === '') return 0
  let depth = 0
  let count = 1
  for (let at = 0; at < inside.length; at += 1) {
    const char = inside[at] as string
    if ('(<['.includes(char)) depth += 1
    else if (')>]'.includes(char) && !(char === '>' && inside[at - 1] === '-')) depth -= 1
    else if (char === ',' && depth === 0) count += 1
  }
  return count
}

/** A binding, checked against the type the contract wants where it lands. */
function bound(
  path: string,
  type: string,
  generics: readonly string[],
  where: string,
  walk: Walk,
): { code: string; role: InputRole } {
  const { role, printed } = inputOf(path, walk)
  if (printed !== undefined && !fits(printed, type, generics, walk.dialect.unwrap)) {
    fault(walk, `${where} is \`${type}\`, and \`${path}\` is \`${printed}\` — ${typedAs(type)}`)
  }
  return { code: walk.dialect.binding(path, role), role }
}

/** One member, as the call its member package declares. */
export function element(node: SpecElement, walk: Walk): Code {
  const { dialect } = walk
  const [owner = node.component, part] = node.component.split('.')
  const propsName = `PM${owner}${part ?? ''}Props`
  const struct = walk.contract.structs.get(propsName)
  if (struct === undefined) {
    return fault(
      walk,
      `the contract declares no \`${propsName}\` for \`${node.component}\` — compose the screen ` +
        'from members and parts the system card lists for the platform, or regenerate the ' +
        'contracts (`pnpm native:contracts`)',
    )
  }
  if (!walk.rendered.has(dialect.drawnBy(node.component))) {
    fault(
      walk,
      `\`${node.component}\` has no ${dialect.platform === 'ios' ? 'SwiftUI' : 'Compose'} ` +
        'rendering yet, so a call to it would not compile — leave it out until it is drawn, or ' +
        'compose the screen from members that are',
    )
  }

  const given = new Map<string, { name: string; value: SpecValue }>()
  const halves: { variant?: SpecValue; tone?: SpecValue } = {}
  const paired = struct.params.some((param) => param.label === 'appearance')
  for (const [name, value] of Object.entries(node.props ?? {})) {
    if (paired && (name === 'variant' || name === 'tone')) halves[name] = value
    else given.set(camel(name), { name, value })
  }
  if ((node.children ?? []).length > 0) {
    given.set('children', { name: 'children', value: node.children as SpecValue[] })
  }

  const shaped = shapeOf(node, struct, given, paired, walk)
  const { params, trailing } = dialect.member(node.component, { ...struct, params: shaped })
  const valueFor = (param: ContractParam): Code | null => {
    const where = `\`${node.component}\`’s \`${param.label}\``
    let value: Code | null = null
    if (param.label === 'loadStatus') {
      value = atom('model.loadStatus')
    } else if (param.label === 'appearance' && paired) {
      value = appearance(owner, halves, param.type, walk)
    } else {
      const prop = given.get(param.label)
      given.delete(param.label)
      if (prop !== undefined) value = valueOf(prop.value, param.type, struct.generics, where, walk)
      // A page or a group with no children still takes its content: nothing. A member whose
      // children are optional takes none: a dot Badge has no words.
      else if (param.label === 'children' && !param.defaulted) {
        value = valueOf([], param.type, struct.generics, where, walk)
      }
    }
    if (value === null && !param.defaulted) {
      fault(
        walk,
        `${where} is required, and the spec gives it nothing to hold — write it in \`props\`, or ` +
          'bind it to an input',
      )
    }
    return value
  }

  const args: Arg[] = []
  for (const param of params) {
    const value = valueFor(param)
    if (value !== null) args.push({ label: param.label, value })
  }
  let trailed = trailing === null ? null : valueFor(trailing)
  // A trailing lambda is a block. Children that are a choice between views and none
  // (`choiceOf`) are an expression, passed by their label, last.
  if (trailing !== null && trailed !== null && trailed.kind !== 'block') {
    args.push({ label: trailing.label, value: trailed })
    trailed = null
  }
  for (const [label, prop] of given) {
    fault(
      walk,
      `\`${propsName}\` declares no \`${label}\` for the prop \`${prop.name}\` — the member takes ` +
        `${listed(struct.params.map((param) => `\`${param.label}\``))} on this platform; leave the ` +
        'prop out of a screen for it',
    )
  }

  const reason =
    node.exception === undefined
      ? null
      : `Rung ${node.exception.rung}, declared: ${node.exception.because}`
  return dialect.call(node.component, args, trailed, reason)
}

/**
 * The parameters of the shape a node's props call: where a struct has several
 * (`ContractStruct.shapes`), the one whose mode the spec's literal names, or
 * the first case's when the spec names none, and which takes `value` when the
 * spec gives it. The mode prop is the shape's to set, so it leaves `given`.
 */
function shapeOf(
  node: SpecElement,
  struct: ContractStruct,
  given: Map<string, { name: string; value: SpecValue }>,
  paired: boolean,
  walk: Walk,
): ContractParam[] {
  const shapes = struct.shapes
  if (shapes === undefined || shapes.length < 2) return struct.params
  const where = `\`${node.component}\``
  const taken = new Set(shapes.flatMap((shape) => shape.params.map((param) => param.label)))
  const modes = [...new Set(shapes.flatMap((shape) => [...shape.fixed.keys()]))].filter(
    (label) => !taken.has(label),
  )
  let candidates = shapes
  for (const mode of modes) {
    const prop = given.get(mode)
    given.delete(mode)
    if (prop === undefined) {
      const first = (shapes[0] as ContractShape).fixed.get(mode)
      candidates = candidates.filter((shape) => shape.fixed.get(mode) === first)
      continue
    }
    if (isBinding(prop.value)) {
      fault(
        walk,
        `${where}’s \`${prop.name}\` decides the type of its value, so a screen for this ` +
          'platform writes it as a literal',
      )
    }
    const code = valueOf(
      prop.value,
      struct.fields?.get(mode) ?? walk.dialect.scalars.boolean,
      struct.generics,
      `${where}’s \`${prop.name}\``,
      walk,
    )
    const written = code?.kind === 'atom' ? code.text : null
    // A literal no shape sets is the one the prop is without: `range: false`.
    const sets = candidates.some((shape) => shape.fixed.get(mode) === written)
    const first = (shapes[0] as ContractShape).fixed.get(mode)
    candidates = candidates.filter((shape) => shape.fixed.get(mode) === (sets ? written : first))
  }
  const satisfied = (param: ContractParam) =>
    param.defaulted ||
    given.has(param.label) ||
    param.label === 'loadStatus' ||
    param.label === 'children' ||
    (paired && param.label === 'appearance')
  const chosen = candidates.find(
    (shape) =>
      [...given.keys()].every((label) => shape.params.some((param) => param.label === label)) &&
      shape.params.every(satisfied),
  )
  if (chosen !== undefined) return chosen.params
  const needed = candidates.flatMap((shape) =>
    shape.params.filter((param) => !satisfied(param)).map((param) => `\`${param.label}\``),
  )
  return fault(
    walk,
    `${where} takes no such set of props on this platform` +
      (needed.length === 0
        ? ''
        : ` — give it ${[...new Set(needed)].join(' or ')}, whose type its mode decides`),
  )
}

/** A grid member's `variant` and `tone`, as the one lawful cell of its `Appearance` enum. */
function appearance(
  owner: string,
  halves: { variant?: SpecValue; tone?: SpecValue },
  type: string,
  walk: Walk,
): Code | null {
  if (halves.variant === undefined && halves.tone === undefined) return null
  const name = walk.dialect.shape(type).base
  const cells = walk.contract.enums.get(name)?.cases ?? []
  const variant = halves.variant
  const tone = halves.tone
  if (
    (variant !== undefined && typeof variant !== 'string') ||
    (tone !== undefined && typeof tone !== 'string')
  ) {
    fault(
      walk,
      `\`${owner}\`’s variant and tone are one lawful cell, \`${name}\`, written as literals`,
    )
  }
  const matches = cells.filter((cell) => {
    const [cellVariant, cellTone] = String(cell.raw).split('/')
    return (
      (variant === undefined || cellVariant === variant) &&
      (tone === undefined || cellTone === tone)
    )
  })
  if (matches.length !== 1) {
    fault(
      walk,
      `\`${owner}\` has ${matches.length === 0 ? 'no' : 'more than one'} lawful cell for ` +
        `${[variant, tone].filter((half) => half !== undefined).join(' and ')} in \`${name}\` — ` +
        `name one: ${listed(cells.map((cell) => `\`${String(cell.raw)}\``))}`,
    )
  }
  return atom(walk.dialect.enumCase(name, (matches[0] as ContractCase).name))
}

/**
 * A spec value where the contract declares `type`, or `null` when the value
 * draws nothing in an optional place and the argument is left out.
 */
function valueOf(
  raw: SpecValue,
  type: string,
  generics: readonly string[],
  where: string,
  walk: Walk,
): Code | null {
  const { dialect } = walk
  const shape = dialect.shape(type)
  const { base } = shape
  const refuse = (what: string): never =>
    fault(walk, `${where} is \`${type}\`, and the spec gives it ${what} — ${typedAs(type)}`)

  if (base.startsWith('PMUnsupported')) {
    fault(
      walk,
      `${where} is \`${type}\`, a prop the ${dialect.language} contract cannot express yet ` +
        `(\`${NATIVE_FILES[dialect.platform].unsupported}\`) — leave it out`,
    )
  }
  if (shape.content) {
    return content(Array.isArray(raw) ? raw : [raw], shape.optional > 0, where, walk)
  }
  if (isEach(raw) || isWhen(raw)) {
    return refuse(`\`${isEach(raw) ? '$each' : '$when'}\`, which draws views`)
  }
  // `emitWith` lowers a screen first, so neither reaches an emitter.
  if (isBlock(raw) || isAsset(raw))
    return refuse(`\`${isBlock(raw) ? '$block' : '$asset'}\` unlowered`)

  if (isBinding(raw) && raw.with !== undefined) {
    return dialect.given(passing(raw, shape.base, where, walk), shape, 'action')
  }
  if (isBinding(raw)) {
    const { code, role } = bound(raw.$, type, generics, where, walk)
    return dialect.given(atom(code), shape, role === 'data' || role === 'item' ? 'model' : 'action')
  }
  if (raw === null) return dialect.none(shape) ?? refuse('`null`')

  const literal = (): Code | null => {
    if (Array.isArray(raw)) {
      if (base === dialect.scalars.string) return textOnly(raw, where, walk)
      const sequence = dialect.sequence(base)
      if (sequence === null)
        return payloadCase(base, raw, generics, where, walk) ?? refuse('a list')
      return dialect.list(
        raw.map(
          (item) =>
            valueOf(item, sequence.element, generics, where, walk) ?? refuse('an empty item'),
        ),
        sequence.set,
      )
    }
    if (isElement(raw)) return refuse(`the element \`${raw.component}\``)
    if (isObjectValue(raw)) return structured(raw.$object, base, where, walk) ?? refuse('an object')

    if (typeof raw === 'boolean') {
      if (base === dialect.scalars.boolean) return atom(String(raw))
      return branch(base, String(raw), where, walk) ?? refuse(`\`${String(raw)}\``)
    }
    if (typeof raw === 'number') {
      if (base === dialect.scalars.number) return atom(dialect.number(raw))
      if (base === dialect.scalars.string) return atom(dialect.string(String(raw)))
      return (
        enumCase(base, raw, where, walk) ??
        payloadCase(base, raw, generics, where, walk) ??
        refuse(`the number ${String(raw)}`)
      )
    }
    if (base === dialect.scalars.string) return atom(dialect.string(raw))
    return (
      enumCase(base, raw, where, walk) ??
      payloadCase(base, raw, generics, where, walk) ??
      branch(base, `'${raw}'`, where, walk) ??
      refuse(`the text ${JSON.stringify(raw)}`)
    )
  }
  const code = literal()
  return code === null ? null : dialect.given(code, shape, 'literal')
}

/** A literal as the case of an enum whose raw value it is. */
function enumCase(base: string, raw: string | number, where: string, walk: Walk): Code | null {
  const declaredEnum = walk.contract.enums.get(base)
  if (declaredEnum === undefined) {
    // The foundation declares `PMControlSize` beside the contract, a case per
    // size named as the size is. Nothing else is assumed to be an enum.
    const foundation = FOUNDATION_TYPES.get(base)
    if (foundation === undefined) return null
    if (typeof raw !== 'string' || !foundation.includes(raw)) {
      return fault(
        walk,
        `${where} has no case for ${JSON.stringify(raw)} in \`${base}\` — its cases are ${listed(foundation.map((value) => `"${value}"`))}`,
      )
    }
    return atom(walk.dialect.foundationCase(base, raw))
  }
  const found = declaredEnum.cases.find(
    (entry) => entry.raw === raw || (typeof raw === 'number' && entry.raw === String(raw)),
  )
  if (found === undefined) {
    if (declaredEnum.cases.some((entry) => entry.raw !== null)) {
      fault(
        walk,
        `${where} has no case for ${JSON.stringify(raw)} in \`${base}\` — its cases are ${listed(declaredEnum.cases.map((entry) => JSON.stringify(entry.raw)))}`,
      )
    }
    return null
  }
  return atom(walk.dialect.enumCase(base, found.name))
}

/** A literal as the case of a union enum whose web branch it is: `true` → `.checked`. */
function branch(base: string, written: string, where: string, walk: Walk): Code | null {
  const union = walk.contract.enums.get(base)
  if (union?.branches == null) return null
  const alternatives = new Set([written, written.replace(/^'(.*)'$/, '"$1"')])
  const index = union.branches.findIndex((entry) => alternatives.has(entry))
  if (index === -1) {
    fault(
      walk,
      `${where} has no case for ${written} in \`${base}\` — its cases are ${listed(union.branches)}`,
    )
  }
  return atom(walk.dialect.enumCase(base, (union.cases[index] as ContractCase).name))
}

/**
 * A number, a text or a list as the one case of a union enum whose payload
 * takes it, as the web's union takes the value itself: `40` as
 * `PMSliderValue.Single(40.0)`, `"billing"` as `PMChoiceValue.Single`, a list
 * as `PMChoiceValue.Multiple`. Null when no case takes it, or more than one.
 */
function payloadCase(
  base: string,
  raw: string | number | SpecValue[],
  generics: readonly string[],
  where: string,
  walk: Walk,
): Code | null {
  const { dialect } = walk
  const union = walk.contract.enums.get(withoutGenerics(base))
  if (union === undefined) return null
  const takes = (payload: string): boolean =>
    Array.isArray(raw)
      ? dialect.sequence(payload) !== null
      : payload === (typeof raw === 'number' ? dialect.scalars.number : dialect.scalars.string)
  const [chosen, ...others] = union.cases.filter(
    (entry) => entry.payload !== null && takes(entry.payload),
  )
  if (chosen === undefined || others.length > 0) return null
  const payload = valueOf(raw, chosen.payload as string, generics, where, walk)
  return payload === null ? null : dialect.unionCase(withoutGenerics(base), chosen.name, payload)
}

/**
 * A structured object as the struct its type names, or as the one case of a
 * union enum whose payload takes it: `PMEmptyStateProps(…)`,
 * `.option(PMSelectOption(…))`.
 */
function structured(
  object: Record<string, SpecValue>,
  base: string,
  where: string,
  walk: Walk,
): Code | null {
  const name = withoutGenerics(base)
  const struct = walk.contract.structs.get(name)
  if (struct !== undefined) {
    const given = new Map(Object.entries(object).map(([key, value]) => [camel(key), value]))
    const args: Arg[] = []
    for (const param of struct.params) {
      const value = given.get(param.label)
      given.delete(param.label)
      const code =
        value === undefined
          ? null
          : valueOf(value, param.type, struct.generics, `${where}’s \`${param.label}\``, walk)
      if (code !== null) args.push({ label: param.label, value: code })
      else if (!param.defaulted) {
        fault(
          walk,
          `${where}’s \`${param.label}\` is required in \`${name}\` — write it in the \`$object\``,
        )
      }
    }
    const [stray] = given.keys()
    if (stray !== undefined) {
      fault(
        walk,
        `${where} is \`${name}\`, which declares no \`${stray}\` — its fields are ${listed(struct.params.map((param) => `\`${param.label}\``))}`,
      )
    }
    return walk.dialect.struct(name, args)
  }

  const union = walk.contract.enums.get(name)
  if (union === undefined) return null
  const keys = Object.keys(object).map(camel)
  const candidates = union.cases.filter((entry) => {
    const payload = entry.payload === null ? undefined : walk.contract.structs.get(entry.payload)
    return (
      payload !== undefined &&
      keys.every((key) => payload.params.some((param) => param.label === key)) &&
      payload.params.every((param) => param.defaulted || keys.includes(param.label))
    )
  })
  if (candidates.length !== 1) {
    fault(
      walk,
      `${where} is \`${name}\`, and ${candidates.length === 0 ? 'no' : 'more than one'} case ` +
        `takes an object with ${keys.map((key) => `\`${key}\``).join(', ')}`,
    )
  }
  const chosen = candidates[0] as ContractCase
  const payload = structured(object, chosen.payload as string, where, walk) as Code
  return walk.dialect.unionCase(name, chosen.name, payload)
}

/**
 * An action bound to an event with `with`: a closure that calls it with the
 * items first, then with as many of the event's own arguments as the action
 * takes after them. An event argument the action does not take is `_`.
 */
function passing(binding: Binding, eventType: string, where: string, walk: Walk): Code {
  const { dialect } = walk
  const [head = binding.$] = binding.$.split('.')
  const input = walk.inputs.get(head)
  if (input === undefined || (input.role !== 'action' && input.role !== 'optionalAction')) {
    return fault(walk, `${where} is an event, and \`${binding.$}\` is no action to call`)
  }
  const passed = (binding.with ?? []).map((path) => dialect.binding(path, 'item'))
  const taken = new Set([...walk.items.map(({ name }) => name), 'model', 'actions'])
  const rest = (input.params ?? []).slice(passed.length).map((name, index) => {
    let written = name ?? `argument${index + 1}`
    for (let count = 2; taken.has(written); count += 1) written = `${name ?? 'argument'}${count}`
    taken.add(written)
    return written
  })
  const given = closureArity(eventType)
  if (rest.length > given) {
    return fault(
      walk,
      `${where} gives its action ${given} argument${given === 1 ? '' : 's'}, and ` +
        `\`${binding.$}\` takes ${rest.length} after the item${passed.length === 1 ? '' : 's'} ` +
        'it is called with — declare the action with no more parameters than that',
    )
  }
  const params = [...rest, ...Array.from({ length: given - rest.length }, () => '_')]
  return dialect.closure(params, dialect.invoke(binding.$, input.role, [...passed, ...rest]))
}

/** What one content slot draws: each element's call, each text as text, each list and choice. */
function content(items: SpecValue[], optional: boolean, where: string, walk: Walk): Code | null {
  const only = optional ? onlyWhen(items) : null
  if (only !== null) return choiceOf(only, where, walk)
  return walk.dialect.content(drawnCodes(items, where, walk), optional)
}

/**
 * An optional slot whose one value is a `$when`: the view of the answer that holds, and none
 * while no answer draws, so the member reads the slot as not given, as it reads one the spec
 * leaves out. A view that is always given and draws nothing would run the member's "slot given"
 * branch: a gap, a row or a frame around nothing.
 */
function choiceOf(when: SpecWhen, where: string, walk: Walk): Code {
  const { dialect } = walk
  const decision = decided(when, where, walk)
  const { subject } = decision
  const branches = whenAnswers(when).flatMap(({ test, value }) => {
    const drawn = drawnCodes([value], where, walk)
    if (drawn.length === 0) return []
    if (decision.kind === 'boolean')
      return [{ test: test === true ? subject : `!${subject}`, drawn }]
    const { name } = caseOf(decision.enumeration, String(test), where, when, walk)
    return [{ test: dialect.isCase(subject, walk.model, decision.enumeration.name, name), drawn }]
  })
  return dialect.choice(branches)
}

/** What a `$when` decides by: a boolean, or a union whose enum the model declares. */
type Decision =
  | { kind: 'boolean'; subject: string; form: Extract<WhenForm, { kind: 'boolean' }> }
  | {
      kind: 'cases'
      subject: string
      form: Extract<WhenForm, { kind: 'cases' }>
      enumeration: NativeEnum
    }

/**
 * What a `$when` decides by: the input as the language reads it, its form, and the enum a union
 * is one of. A fault when the input is an action, or not of a type it can decide by.
 */
function decided(when: SpecWhen, where: string, walk: Walk): Decision {
  const { dialect } = walk
  const [head = when.$when] = when.$when.split('.')
  const { role, printed } = inputOf(when.$when, walk)
  if (role === 'action' || role === 'optionalAction') {
    return fault(walk, `${where} decides by \`${when.$when}\`, and \`${head}\` is an action`)
  }
  const subject = dialect.binding(when.$when, role)
  const form = whenForm(when)
  if (form.kind === 'boolean') {
    if (printed !== undefined && printed !== dialect.scalars.boolean) {
      return fault(
        walk,
        `${where} decides by \`${when.$when}\`, which is \`${printed}\`, not a boolean`,
      )
    }
    return { kind: 'boolean', subject, form }
  }
  const enumeration = role === 'data' ? walk.inputs.get(head)?.enumeration : null
  if (enumeration === null || enumeration === undefined || when.$when !== head) {
    return fault(
      walk,
      `${where} chooses by the cases of \`${when.$when}\`, which the model does not declare as an enum`,
    )
  }
  return { kind: 'cases', subject, form, enumeration }
}

/** The enum's case a literal names, or a fault naming the literal the input never is. */
function caseOf(
  enumeration: NativeEnum,
  literal: string,
  where: string,
  when: SpecWhen,
  walk: Walk,
): NativeEnum['cases'][number] {
  const found = enumeration.cases.find((entry) => entry.value === literal)
  if (found === undefined) {
    return fault(walk, `${where} has a case \`${literal}\`, which \`${when.$when}\` never is`)
  }
  return found
}

/** The views a list of values draws, in order. */
function drawnCodes(items: SpecValue[], where: string, walk: Walk): Code[] {
  const { dialect } = walk
  return (items.flat(Infinity as 1) as SpecValue[])
    .filter((item) => item !== null && typeof item !== 'boolean')
    .map((item): Code => {
      if (isElement(item)) return element(item, walk)
      if (isEach(item)) return eachCode(item, where, walk)
      if (isWhen(item)) return whenCode(item, where, walk)
      if (typeof item === 'string') return dialect.text(atom(dialect.string(item)))
      if (typeof item === 'number') return dialect.text(atom(dialect.string(String(item))))
      if (isBinding(item) && inputOf(item.$, walk).role === 'view') {
        if (item.$.includes('.')) {
          return fault(
            walk,
            `${where} draws \`${item.$}\`, and a view the app passes has no fields`,
          )
        }
        return dialect.slot(item.$)
      }
      if (isBinding(item)) {
        return dialect.text(atom(bound(item.$, dialect.scalars.string, [], where, walk).code))
      }
      return fault(
        walk,
        `${where} draws views, and the spec gives it a structured object — pass the object to ` +
          'the prop that takes it',
      )
    })
}

/** `$each`: the list read from the model or an item, and the element drawn for each item. */
function eachCode(each: SpecEach, where: string, walk: Walk): Code {
  const { dialect } = walk
  const [head = each.$each] = each.$each.split('.')
  const { role } = inputOf(each.$each, walk)
  if (role === 'action' || role === 'optionalAction') {
    return fault(walk, `${where} draws the list \`${each.$each}\`, and \`${head}\` is an action`)
  }
  const input = role === 'data' && each.$each === head ? walk.inputs.get(head) : undefined
  if (input !== undefined && input.element === undefined) {
    return fault(
      walk,
      `${where} draws the list \`${each.$each}\`, and the model holds it as \`${input.printed}\``,
    )
  }
  const list = dialect.binding(each.$each, role)
  walk.items.push({ name: each.as, printed: input?.element })
  try {
    return dialect.each(list, each.as, each.key ?? null, element(each.element, walk))
  } finally {
    walk.items.pop()
  }
}

/** `$when`: a condition read from the model or an item, and what each answer draws. */
function whenCode(when: SpecWhen, where: string, walk: Walk): Code {
  const { dialect } = walk
  const decision = decided(when, where, walk)
  const { subject } = decision
  const drawnOf = (value: SpecValue) => drawnCodes([value], where, walk)
  if (decision.kind === 'boolean') {
    const { form } = decision
    return dialect.ifElse(
      form.negated ? `!${subject}` : subject,
      drawnOf(form.then),
      form.otherwise === undefined ? null : drawnOf(form.otherwise),
    )
  }
  const { form, enumeration } = decision
  const cases = form.cases.map(([literal, value]) => ({
    name: caseOf(enumeration, literal, where, when, walk).name,
    body: drawnOf(value),
  }))
  // A literal no case names draws nothing. When every literal has a case, there is no other
  // branch, which both languages would report as unreachable.
  const exhaustive = enumeration.cases.every((entry) => entry.value in when.cases)
  return dialect.switchOn(subject, walk.model, enumeration.name, cases, !exhaustive)
}

/** Children a member takes as one string: one text, one number, or one binding. */
function textOnly(items: SpecValue[], where: string, walk: Walk): Code {
  const { dialect } = walk
  const kind = dialect.scalars.string
  const texts = (items.flat(Infinity as 1) as SpecValue[]).filter((item) => item !== null)
  const [only] = texts
  if (texts.length !== 1 || only === undefined) {
    return fault(
      walk,
      `${where} is one \`${kind}\`, and the spec gives it ${texts.length} children`,
    )
  }
  if (typeof only === 'string') return atom(dialect.string(only))
  if (typeof only === 'number') return atom(dialect.string(String(only)))
  if (isBinding(only)) return atom(bound(only.$, kind, [], where, walk).code)
  return fault(
    walk,
    `${where} is one \`${kind}\`, and the spec gives it a view — bind one text, or draw the view ` +
      'beside the member',
  )
}

/* -------------------------------------------------------------------------- */
/* The judges                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * The validator's judges for a native screen: its inputs' types by the
 * contract's table, and, with the member package, the names the package
 * declares and the members it draws.
 */
export function nativeJudges(
  dialect: Pick<Dialect, 'drawnBy'>,
  rules: TypeRules,
  read: ((source: string) => Contract) | null,
  native: NativePackage | undefined,
  declarations: (name: string) => string[],
  ts: TypeScript,
): Pick<SpecJudges, 'nativeType' | 'renders'> {
  const contract = native === undefined || read === null ? null : read(native.contract)
  const drawn = native === undefined ? null : new Set(native.rendered)
  return {
    nativeType: (input, spec) =>
      nativeInputFault(input, spec, rules, contract, declarations(spec.name), ts),
    ...(drawn === null
      ? {}
      : { renders: (component: string) => drawn.has(dialect.drawnBy(component)) }),
  }
}

/* -------------------------------------------------------------------------- */
/* The emitter's law                                                          */
/* -------------------------------------------------------------------------- */

/** A construct an emitted view may not hold, and why. */
export interface Forbidden {
  pattern: RegExp
  what: string
}

/**
 * The source with every comment and string literal emptied, so only code is
 * read. Block comments nest, as Kotlin's do; the emitters write no raw or
 * multi-line string.
 */
export function codeOnly(source: string): string {
  let code = ''
  for (let at = 0; at < source.length; at += 1) {
    const char = source[at] as string
    if (char === '/' && source[at + 1] === '/') {
      while (at < source.length && source[at] !== '\n') at += 1
      code += '\n'
    } else if (char === '/' && source[at + 1] === '*') {
      let depth = 0
      for (; at < source.length; at += 1) {
        if (source[at] === '/' && source[at + 1] === '*') {
          depth += 1
          at += 1
        } else if (source[at] === '*' && source[at + 1] === '/') {
          depth -= 1
          at += 1
          if (depth === 0) break
        } else if (source[at] === '\n') code += '\n'
      }
    } else if (char === '"') {
      for (at += 1; at < source.length && source[at] !== '"'; at += 1) {
        if (source[at] === '\\') at += 1
      }
      code += '""'
    } else {
      code += char
    }
  }
  return code
}

/** Every forbidden construct found in a source's code: `'<construct>' (<what>)`. */
export function violationsIn(source: string, forbidden: readonly Forbidden[]): string[] {
  const code = codeOnly(source)
  return forbidden.flatMap(({ pattern, what }) => {
    const found = new RegExp(pattern.source, 'g')
    return [...code.matchAll(found)].map((match) => `\`${match[0]}\` (${what})`)
  })
}
