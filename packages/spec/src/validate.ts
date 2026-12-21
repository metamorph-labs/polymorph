// The value imports use the pure subpaths, because the browser validates
// documents too. The types come from the root and are erased at compile time.
import {
  DEFAULT_FRAMEWORK,
  shippedParts,
  unionParts,
  type Framework,
  type FrameworkStatus,
} from '@polymorph/registry/frameworks'
import {
  DEFAULT_PLATFORM,
  NO_SUBSTITUTE,
  type Platform,
  type PlatformStatus,
} from '@polymorph/registry/platforms'
import { ADDRESS_KEYS, ADDRESS_SCHEMES } from '@polymorph/registry/runtime-members'
import { validate as validateShape } from '@polymorph/registry/shape'
import {
  actionScope,
  areAlternatives,
  BUTTON,
  dangerBeforeOthers,
  GROUP_DIVIDER,
  groupsOf,
  isMainButton,
  isTrailingRole,
  type ActionScope,
  type Branches,
  type Written,
} from '@polymorph/rules/usage'

import { isActionType } from './action-type'
import {
  admitsNull,
  dataMisfit,
  readDataType,
  type DataMisfit,
  type SpecDataType,
} from './data-type'
import { nearest as nearestNames } from './near'
import {
  BINDING_PATH,
  BOOLEAN_CASES,
  branchesOf,
  decidesByBoolean,
  isAsset,
  isBinding,
  isBlock,
  isEach,
  isElement,
  isObjectValue,
  isWhen,
  SCREEN_SHAPE,
  SCREEN_STATE_INPUT,
  stateLiteral,
  type Binding,
  type ScreenInput,
  type ScreenSpec,
  type SpecEach,
  type SpecElement,
  type SpecValue,
  type SpecWhen,
} from './schema'

// Whether a printed type is a callback is read by the emitters and the run-time walk too, from a
// module that holds nothing else.
export { EVENT_HANDLER_ALIAS, isActionType } from './action-type'
// A printed type read as the JSON values it takes, which a page reads to check, sample and edit a
// state's data.
export {
  absentNulls,
  admitsNull,
  dataMisfit,
  describeShape,
  MAX_TYPE_DEPTH,
  readDataType,
  typeAdmitsNull,
  type DataField,
  type DataMisfit,
  type DataShape,
  type SpecDataType,
} from './data-type'

/**
 * Checks whether a spec is lawful.
 *
 * There are two passes, and the second matters more.
 *
 * **Shape** checks whether this is a screen spec at all. `SCREEN_SHAPE` decides,
 * and it is the same object published as JSON Schema, so an agent's own
 * validator and this one reach the same result.
 *
 * **Meaning** checks whether this is a screen in *this* system. Does the
 * component exist, and does it render on the screen's platform and in the
 * framework it is emitted for (an option, `SpecOptions`); does every prop
 * exist on it, does the grid have the variant × tone cell, is a declared
 * exception at the right rung with a reason. The usage rules the red rules
 * hold code to are held here too (`checkUsage`).
 * All of it is read from the registry, and none from a list here. A validator
 * with its own copy of Button's props would be the second source of truth the
 * registry exists to prevent, and it would go stale the first time a prop was
 * renamed.
 *
 * The second pass is why a spec format is useful. A schema alone accepts
 * `{"component": "Buton", "props": {"clasName": "big"}}`, which is well-formed
 * but meaningless. Checked against the registry, both mistakes are faults with
 * a path, before any TSX is written.
 */

export interface SpecFault {
  path: string
  message: string
}

/* -------------------------------------------------------------------------- */
/* What the validator reads of the registry                                   */
/* -------------------------------------------------------------------------- */

/** A prop as the validator reads it: its name, its printed type, and whether it may be left out. */
export interface SpecProp {
  readonly name: string
  readonly type: string
  readonly optional: boolean
}

/**
 * A member's entry on one platform: its status, and for an absent one, why and what instead; the
 * values the platform adds to a prop's closed set, and the values another platform adds that this
 * one lacks, each with why and what to use instead.
 */
export interface SpecPlatformEntry {
  readonly status: PlatformStatus
  readonly reason?: string
  readonly substitute?: string
  readonly adds?: Readonly<Record<string, Readonly<Record<string, string>>>>
  readonly lacks?: Readonly<Record<string, Readonly<Record<string, string>>>>
}

/**
 * A member's entry in one web framework: its status, why it is absent, and
 * the files its shell declares there, of which `shippedParts` reads the names.
 */
export interface SpecFrameworkEntry {
  readonly status: FrameworkStatus
  readonly reason?: string
  readonly shell?: { readonly sources: readonly string[] }
}

/** A member as the validator reads it. */
export interface SpecMember {
  readonly name: string
  readonly tier: string
  /** Searched for a correction when a name is unknown (`Modal` finds Dialog's purpose). */
  readonly purpose: string
  /** Its own props, and the props of the parts a native contract carries, named `Part.prop`. */
  readonly props: readonly SpecProp[]
  readonly parts: readonly { readonly name: string; readonly props: readonly SpecProp[] }[]
  readonly grid: Readonly<Record<string, readonly string[]>> | null
  readonly platforms: Readonly<Record<Platform, SpecPlatformEntry>>
  readonly frameworks: Readonly<Record<Framework, SpecFrameworkEntry>>
}

/** An exception primitive as the validator reads it: a member that is a rung of the ladder. */
export interface SpecPrimitive {
  readonly name: string
  readonly rung: number
  readonly props: readonly SpecProp[]
  readonly platforms: Readonly<Record<Platform, SpecPlatformEntry>>
  readonly frameworks: Readonly<Record<Framework, SpecFrameworkEntry>>
}

/**
 * Exactly what `validateSpec` reads of the vocabulary: the members, the
 * exception primitives and the icon roles. The registry is one
 * (`@polymorph/registry`'s `Registry`). The run-time vocabulary table
 * (`@polymorph/screen`), which holds only these fields, is another, so a page
 * checks a document with no registry in it and gets the same faults.
 */
export interface SpecVocabulary {
  readonly components: readonly SpecMember[]
  readonly exceptions: { readonly primitives: readonly SpecPrimitive[] }
  readonly icons: {
    readonly roles: readonly { readonly name: string }[]
    /**
     * The roles a Button's trailing icon may take (marked `trailing` in
     * `design/icons.json`). A vocabulary without the list leaves
     * `trailingIcon` unchecked.
     */
    readonly trailing?: readonly string[]
  }
  /**
   * The named data types the members' props take (`SelectOption`, `StatTrend`), which a state's
   * data is checked against. A vocabulary without them checks a state's data only where its type
   * is written out.
   */
  readonly dataTypes?: readonly SpecDataType[]
}

export interface SpecValidation {
  ok: boolean
  faults: SpecFault[]
}

/** Rungs a *screen* can take. 1 is not an exception, and 5 is a promotion, not a node. */
const SPEC_RUNGS = [2, 3, 4]

/**
 * The words a parameter cannot be named.
 *
 * `emit.ts` writes every input name into a binding pattern
 * (`function View({ draft, onSave }: ViewProps)`). So an input named `class`
 * causes a Prettier parse error inside the emitter, and nothing in that error
 * points back at `$.inputs[n]`. The schema cannot express this:
 * `^[a-z][A-Za-z0-9]*$` describes the *shape* of an identifier, and a reserved
 * word has a valid shape.
 *
 * The list comes from the language, not from preference: ECMAScript's reserved
 * words, the words reserved only under strict mode (an emitted module is always
 * strict), and the two names strict mode refuses to bind.
 */
const RESERVED = new Set(
  [
    // Always reserved.
    'break case catch class const continue debugger default delete do else enum export extends',
    'false finally for function if import in instanceof new null return super switch this throw',
    'true try typeof var void while with',
    // Reserved under strict mode and in modules, and an emitted file is a module.
    'await implements interface let package private protected public static yield',
    // Not reserved words, but strict mode still refuses to bind them.
    'arguments eval',
  ].flatMap((line) => line.split(' ')),
)

/** The only keys a rung-3 patch may carry, read from the props it lands on. */
const PATCH_PROP = 'patch'

/**
 * The checks that cannot run everywhere.
 *
 * This module is the half the browser runs, so it has no compiler. Whether an
 * input's `type` is one TypeScript type is a question for the compiler's
 * parser, and a caller that has one passes it in. `lawful.ts` does, and the
 * package's root entry (and so `pnpm emit` and the MCP server) uses
 * `lawful.ts`. Without it, types are left to whoever has a compiler.
 */
export interface SpecJudges {
  /** Why a string is not one TypeScript type, as the end of a sentence, or `null`. */
  inputType?: (type: string) => string | null
  /**
   * Why an input's type has no type on the screen's native platform by the
   * native screen contract's table, as the end of a sentence, or `null`.
   * Asked of an `ios` or `android` screen's inputs whose type `inputType`
   * accepts.
   */
  nativeType?: (input: ScreenInput, spec: ScreenSpec) => string | null
  /**
   * Whether the native platform's member package draws a member or a
   * compound part. A screen that uses one it does not draw would not compile,
   * so each such node is a fault. Left out where the member package is not at
   * hand, as in the browser.
   */
  renders?: (component: string) => boolean
}

/** How a spec is checked, beyond the document itself. */
export interface SpecOptions {
  /**
   * The web framework the screen will be emitted for. A member that
   * framework's vocabulary does not ship is a fault that gives the reason.
   * `react` when absent.
   */
  framework?: Framework
  /**
   * The member package of the screen's native platform (`readNativePackage`
   * in `emit-native.ts`). With it, an `ios` or `android` screen's types are
   * checked against the names the package declares and its members against
   * the ones it draws. The root entry's `validateSpec` (`lawful.ts`) reads
   * it; this module only types it.
   */
  native?: NativePackage
}

/** A platform a native screen emitter writes. */
export type NativePlatform = Exclude<Platform, 'web'>

/**
 * A native platform's member package, as the emitters and the validator read
 * it: the generated contract every member's props are declared in, and the
 * members the package draws.
 */
export interface NativePackage {
  platform: NativePlatform
  /** The text of the generated contract: `Contracts.swift` or `Contracts.kt`. */
  contract: string
  /**
   * What the package draws, by the name a screen calls: `PMButton` on both
   * platforms, and a compound part joined on Android (`PMSettingsRowGroup`).
   */
  rendered: readonly string[]
  /**
   * On Android, the text of `Members.kt`: the composables a screen calls, which
   * say where a member has several ways to be called (`ContractStruct.shapes`).
   */
  calls?: string
}

/** The object forms a value takes, each by the key that names it. */
const VALUE_FORMS =
  'an object here is a binding (`$`), an element (`component`), a structured object ' +
  '(`$object`), a list (`$each`), a case (`$when`), a placed block (`$block`) or an asset ' +
  '(`$asset`)'

/** What the shape check adds where a value is an object of no form the format has. */
const PLAIN_OBJECT =
  'a binding is `{ "$": "anInput" }`, an element is `{ "component": … }`, and a plain object, ' +
  'such as a column or an option, is written `{ "$object": { … } }`'

export function validateSpec(
  registry: SpecVocabulary,
  document: unknown,
  judges: SpecJudges = {},
  options: SpecOptions = {},
): SpecValidation {
  // This runs before the shape check because of how the shape check would
  // report it. A binding that is not a path fails the schema's pattern, and a
  // value is a union, so the fault would be the union's best guess ("expected a
  // string") for a document whose author wrote an expression where a name goes.
  const expressions = bindingFaults(document, '$')
  if (expressions.length > 0) return { ok: false, faults: expressions }

  const components = new Map<string, SpecMember>(
    registry.components.map((component) => [component.name, component]),
  )
  const primitives = new Map<string, SpecPrimitive>(
    registry.exceptions.primitives.map((primitive) => [primitive.name, primitive]),
  )

  // A prop written beside `props` is a key the schema lacks. The shape check
  // would list the element's four fields. This says what the key is.
  const outside = propsOutsideProps(document, '$', (name) =>
    surfaceOf(name, components, primitives),
  )
  const shapeFaults = validateShape(SCREEN_SHAPE, document).map((message) => {
    const [path = '$', ...rest] = message.split(': ')
    const said = rest.join(': ')
    // The one union in the format is a value, and the object a value is most
    // often miswritten as is a plain one. Each form is named by the key that
    // says what it is.
    const written = / and this one has (.*)$/.exec(said)?.[1]
    return {
      path,
      message:
        outside.get(path) ??
        (said.startsWith('an object here has ') && written !== undefined
          ? `${VALUE_FORMS}, and this one has ${written} — ${PLAIN_OBJECT}`
          : said),
    }
  })
  if (shapeFaults.length > 0) return { ok: false, faults: shapeFaults }

  const spec = document as ScreenSpec
  const platform = spec.platform ?? DEFAULT_PLATFORM
  const framework = options.framework ?? DEFAULT_FRAMEWORK
  const faults: SpecFault[] = []

  // A web framework writes web screens. A phone platform has its own vocabulary.
  if (framework !== DEFAULT_FRAMEWORK && platform !== DEFAULT_PLATFORM) {
    faults.push({
      path: '$.platform',
      message:
        `${/^[aeiou]/.test(framework) ? 'an' : 'a'} ${framework} screen runs on the web, and ` +
        `this one names ${platform} — remove ` +
        '`platform`, or validate it without a framework',
    })
  }
  const inputs = new Set(spec.inputs.map((input) => input.name))
  /** Every identifier the emitted file imports from the vocabulary, by the emitter's rule. */
  const used = new Set<string>()
  /** Every member and compound part the tree composes, by its full name. */
  const composed = new Set<string>()

  checkInputNames(spec, faults)
  checkInputTypes(spec, faults, judges.inputType)
  checkTypeImports(spec, faults)
  checkStates(spec, faults)

  /** The states the screen declares, by id. */
  const declaredStates = new Set((spec.states ?? []).map((state) => state.id))
  /** Every lasting id the screen holds, with the path it was first written at. */
  const ids = new Map<string, string>()
  const recordId = (id: string | undefined, path: string): void => {
    if (id === undefined) return
    const before = ids.get(id)
    if (before === undefined) {
      ids.set(id, path)
      return
    }
    faults.push({
      path: `${path}.id`,
      message:
        `\`${id}\` is the id of \`${before}\` too — a lasting id names one thing, so a selection, ` +
        'a comment or a history entry finds it; give this one an id of its own, or leave it out ' +
        'and let the design project give one',
    })
  }
  recordId(spec.id, '$')
  ;(spec.states ?? []).forEach((state, index) => recordId(state.id, `$.states[${index}]`))

  /* ---- the walk --------------------------------------------------------- */

  const actionInputs = new Set(
    spec.inputs.filter((input) => isActionType(input.type)).map((input) => input.name),
  )
  const typeOf = new Map(spec.inputs.map((input) => [input.name, input.type]))
  /** Each prop bound to data, for the states' data to be read against its type. */
  const bound: Bound[] = []

  /** A binding's head, checked: an input, or the item of an enclosing `$each`. */
  const checkHead = (written: string, path: string, scope: Scope, what = 'binds to'): void => {
    const [head = written] = written.split('.')
    if (inputs.has(head) || scope.has(head)) return
    faults.push({
      path,
      message:
        `\`${written}\` ${what} "${head}", which the screen does not declare as an input` +
        (scope.size === 0
          ? ''
          : ` and no enclosing \`$each\` names (${listed([...scope.keys()].map((name) => `\`${name}\``))})`) +
        ` — declare \`${head}\` in \`inputs\` with its type, or bind an input that is declared`,
    })
  }

  /**
   * `rendered` says whether React draws the value: a child, or an item of a
   * list in a prop that holds an element, which the emitter writes as a
   * fragment. A string, a binding and an element can all be drawn. A
   * structured object cannot, and one in that position would be emitted as a
   * pair of braces that is neither a child nor an expression.
   *
   * `place` says what may stand there beside a value: `drawn` where elements
   * are drawn (a child, or a prop whose type takes a node), so `$each` and
   * `$when` may; `event` for a prop whose type is a function, so a binding may
   * pass an item `with` it; `data` anywhere else. `scope` holds the items of
   * the enclosing `$each`es, by name.
   */
  const walkValue = (
    value: SpecValue,
    path: string,
    rendered: boolean,
    place: Place,
    scope: Scope,
    surface: string | null,
  ): void => {
    if (Array.isArray(value)) {
      const drawn = rendered || value.some((item) => !Array.isArray(item) && isElement(item))
      value.forEach((item, index) =>
        walkValue(item, `${path}[${index}]`, drawn, place, scope, surface),
      )
      return
    }
    if (isBinding(value)) {
      // The schema requires a binding to be a path. What remains is whether the
      // path's head is a declared input, or an item in scope.
      checkHead(value.$, path, scope)
      if (value.with !== undefined) checkWith(value, path, place, scope)
      return
    }
    if (isObjectValue(value)) {
      if (rendered) {
        faults.push({
          path,
          message:
            'a structured object is data, and this is a place where things are drawn — a child, ' +
            'or a list that holds an element. Pass it to the prop that takes it',
        })
        return
      }
      if (place === 'drawn') {
        // A prop whose type takes a node draws what it holds, and a member draws no object.
        faults.push({ path, message: objectInSlot(path, value.$object, registry.components) })
        return
      }
      // A structured prop can also hold an icon role. `emptyState` takes one, as
      // a string in an object, not as a prop on a component. The closed role
      // set must be enforced in both positions, or it is not closed.
      const role = value.$object['icon']
      const icon = typeof role === 'string' ? iconFault(indexOf(registry), role) : null
      if (icon !== null) faults.push({ path: `${path}.icon`, message: icon.message })
      for (const [key, item] of Object.entries(value.$object)) {
        walkValue(item, `${path}.${key}`, false, 'data', scope, surface)
      }
      return
    }
    if (isEach(value) || isWhen(value)) {
      if (place !== 'drawn') {
        faults.push({ path, message: notDrawnHere(isEach(value) ? '$each' : '$when', place) })
        return
      }
      if (isEach(value)) walkEach(value, path, scope, surface)
      else walkWhen(value, path, rendered, scope, surface)
      return
    }
    if (isBlock(value)) {
      // Whether the block exists is the design project's check: a spec does not hold its blocks.
      if (place !== 'drawn') faults.push({ path, message: blockNotDrawnHere(place) })
      recordId(value.id, path)
      return
    }
    if (isAsset(value)) {
      if (rendered || place !== 'data') {
        faults.push({
          path,
          message: assetNotHere(place === 'event' && !rendered ? 'event' : 'drawn'),
        })
      }
      return
    }
    if (isElement(value)) walkElement(value, path, scope, surface, place)
  }

  /** `$each`: its list, its item's name, and its element with the item in scope. */
  const walkEach = (each: SpecEach, path: string, scope: Scope, surface: string | null): void => {
    checkHead(each.$each, path, scope, 'draws the list')
    const [head = each.$each] = each.$each.split('.')
    if (actionInputs.has(head)) {
      faults.push({
        path,
        message: `\`$each\` draws a list, and \`${head}\` is an action — name a data input that holds the list`,
      })
    } else if (each.$each === head && inputs.has(head)) {
      const type = typeOf.get(head) ?? ''
      if (!isListType(type)) {
        faults.push({
          path,
          message:
            `\`$each\` draws a list, and \`${head}\` is \`${abbreviated(type)}\` — give the input a ` +
            'list type (`Ticket[]`), or bind it to the prop that takes it',
        })
      }
    }
    const taken = itemNameTaken(each.as, inputs, scope)
    if (taken !== null) faults.push({ path: `${path}.as`, message: taken })
    const inner = new Map(scope)
    inner.set(each.as, { list: each.$each })
    walkValue(each.element, `${path}.element`, true, 'drawn', inner, surface)
  }

  /**
   * `$when`: what decides, and the case each of its values draws. A boolean's
   * cases are `true` and `false`, at any path, as the compiler holds a path's
   * type. A union's cases are its literals, and only an input's own type says
   * what they are.
   */
  const walkWhen = (
    when: SpecWhen,
    path: string,
    rendered: boolean,
    scope: Scope,
    surface: string | null,
  ): void => {
    checkHead(when.$when, path, scope, 'decides by')
    const [head = when.$when] = when.$when.split('.')
    const whole = when.$when === head && inputs.has(head)
    const type = whole ? (typeOf.get(head) ?? '').trim() : null
    const literals = type === null ? null : literalsOf(type)
    const written = Object.keys(when.cases)
    const quoted = (names: readonly string[]) => listed(names.map((name) => `\`"${name}"\``))
    if (actionInputs.has(head)) {
      faults.push({
        path,
        message: `\`$when\` decides by data, and \`${head}\` is an action — name a \`boolean\` input or one whose type is a union of string literals`,
      })
    } else if (written.length === 0) {
      faults.push({
        path: `${path}.cases`,
        message:
          '`cases` holds no case — write what each value draws: `"true"` and `"false"` for a ' +
          'boolean, each literal for a union of string literals',
      })
    } else if (type === 'boolean' || (type === null && decidesByBoolean(when))) {
      for (const literal of written.filter((name) => !BOOLEAN_CASES.includes(name))) {
        faults.push({
          path: `${path}.cases.${literal}`,
          message: `\`${when.$when}\` is a boolean, whose cases are \`"true"\` and \`"false"\`, and this one is \`"${abbreviated(literal)}"\``,
        })
      }
    } else if (literals !== null && decidesByBoolean(when)) {
      faults.push({
        path: `${path}.cases`,
        message: `the cases \`"true"\` and \`"false"\` are a boolean's, and \`${head}\` is \`${abbreviated(type ?? '')}\` — give the input the type \`boolean\`, or name its literals apart from those two`,
      })
    } else if (literals !== null) {
      for (const literal of written.filter((name) => !literals.includes(name))) {
        faults.push({
          path: `${path}.cases.${literal}`,
          message: `\`${head}\` is never \`'${abbreviated(literal)}'\` — its cases are ${quoted(literals)}`,
        })
      }
    } else {
      faults.push({
        path,
        message:
          `\`$when\` decides by a value of a closed type, and ` +
          (whole
            ? `\`${head}\` is \`${abbreviated(type ?? '')}\` — give it the type \`boolean\` or a ` +
              'union of string literals; a container computes one from anything else (`hasReplies`)'
            : `\`${when.$when}\` is a path into ${scope.has(head) ? 'an item' : 'an input'}, whose ` +
              'type the check cannot read — a path decides only by a boolean, with the cases ' +
              '`"true"` and `"false"`; hand a union in as an input of its own'),
      })
    }
    for (const [key, branch] of branchesOf(when)) {
      walkValue(branch, `${path}.${key}`, rendered, 'drawn', scope, surface)
    }
  }

  /** `with`: on an action bound to an event, inside an `$each`, naming its items. */
  const checkWith = (binding: Binding, path: string, place: Place, scope: Scope): void => {
    const [head = binding.$] = binding.$.split('.')
    if (place !== 'event' || !actionInputs.has(head)) {
      faults.push({
        path: `${path}.with`,
        message:
          '`with` calls an action with an item, so it stands on an action bound to an event ' +
          '(`"onClick": { "$": "onOpen", "with": ["ticket"] }`)' +
          (place === 'event' ? `, and \`${binding.$}\` is no action` : ', and this is no event'),
      })
      return
    }
    ;(binding.with ?? []).forEach((passed, index) => {
      const [item = passed] = passed.split('.')
      if (scope.has(item)) return
      faults.push({
        path: `${path}.with[${index}]`,
        message:
          `\`with\` passes the item of an enclosing \`$each\`, and \`${passed}\` is ` +
          (inputs.has(item)
            ? `the input \`${item}\`, which the container already holds`
            : 'no item') +
          (scope.size === 0
            ? ' — this binding is in no `$each`'
            : ` — the items here are ${listed([...scope.keys()].map((name) => `\`${name}\``))}`),
      })
    })
  }

  /**
   * A binding whose input's type the prop cannot take: a `number` bound to
   * Text's `tone`, data bound to an event, an action bound to data. The
   * emitted file would not compile. Only a binding to a whole input is read,
   * because a path into an input or an item has a type the check cannot see,
   * and only types the check can read are compared (`readableParts`).
   */
  const checkBinding = (
    component: string,
    prop: string,
    declared: SpecProp,
    value: SpecValue,
    path: string,
    scope: Scope,
  ): void => {
    if (!isBinding(value) || value.$.includes('.') || scope.has(value.$)) return
    const type = typeOf.get(value.$)
    if (type === undefined) return
    // A native screen's events and actions are judged with its contract
    // (`checkNativeScreen`), in the words of its model and its actions.
    const message = bindingFault(
      component,
      prop,
      declared.type,
      value.$,
      type,
      isNativePlatform(platform),
    )
    if (message !== null) faults.push({ path, message })
  }

  const walkElement = (
    element: SpecElement,
    path: string,
    scope: Scope,
    surface: string | null,
    place: Place | 'root',
  ): void => {
    const props = element.props ?? {}
    const known = knownSurface(element.component, components, primitives, platform)
    recordId(element.id, path)
    if (element.states !== undefined) {
      checkElementStates(element.states, `${path}.states`, place, declaredStates, faults)
    }
    // Same as the emitter: a compound part adds its owner, whether or not the
    // registry knows the name.
    used.add(element.component.split('.')[0] ?? element.component)
    composed.add(element.component)

    const written: WrittenMember = {
      component: element.component,
      props,
      children: element.children !== undefined,
      complete: true,
    }
    if (known !== null) {
      checkPlatform(element, known, platform, path, faults)
      checkFramework(element, known, framework, path, faults)
    }
    for (const fault of judgeMember(registry, written, known, { platform, framework })) {
      faults.push({
        path: fault.prop === null ? path : `${path}.props.${fault.prop}`,
        message: fault.message,
      })
    }
    if (known !== null) {
      // A native screen writes a grid member's variant and tone as literals,
      // and `checkCell` refuses either bound, so its type is not read again.
      const cell =
        isNativePlatform(platform) && known.part === undefined && known.component?.grid != null
      for (const [name, value] of Object.entries(props)) {
        const declared = known.types.get(name)
        if (declared === undefined) continue
        if (isBinding(value)) {
          bound.push({ component: element.component, prop: declared, binding: value.$, scope })
        }
        if (cell && (name === 'variant' || name === 'tone')) continue
        checkBinding(element.component, name, declared, value, `${path}.props.${name}`, scope)
        if (isAsset(value) && !takesText(declared.type)) {
          faults.push({
            path: `${path}.props.${name}`,
            message:
              `\`${element.component}\` prop \`${name}\` wants \`${abbreviated(declared.type)}\`, ` +
              'and an asset is written as text — put the asset where a prop takes text: a ' +
              'picture’s `src`, an icon’s name',
          })
        }
      }
      const children = element.children ?? []
      const declared = known.types.get('children')
      const [only] = children
      if (declared !== undefined && children.length === 1 && only !== undefined) {
        checkBinding(element.component, 'children', declared, only, `${path}.children[0]`, scope)
      }
    }
    if (element.component === CARD && surface !== null) {
      faults.push({ path, message: nestedCard(surface) })
    }

    checkException(element, known, path, faults)

    const inner = surfaceWithin(element, known, surface)
    for (const [name, value] of Object.entries(props)) {
      walkValue(
        value,
        `${path}.props.${name}`,
        false,
        placeOf(known?.types.get(name)),
        scope,
        inner.props,
      )
    }
    ;(element.children ?? []).forEach((child, index) =>
      walkValue(child, `${path}.children[${index}]`, true, 'drawn', scope, inner.children),
    )
  }

  walkElement(spec.root, '$.root', new Map(), null, 'root')
  checkStateData(spec, bound, registry.dataTypes ?? [], faults)
  checkUsage(spec.root, registry.icons.trailing, faults)
  checkScreenName(spec, screenImports(used, composed, framework), faults)
  if (isNativePlatform(platform)) {
    checkNativeScreen(spec, platform, components, primitives, faults, judges)
  }
  return { ok: faults.length === 0, faults }
}

/* -------------------------------------------------------------------------- */
/* The identifiers the emitted file will hold                                 */
/* -------------------------------------------------------------------------- */

/**
 * Input names, checked as the emitted *parameter list*, not as strings.
 *
 * There are two faults about the same names. A reserved word cannot be a
 * binding at all. Two inputs with one name become one entry in the props
 * interface and two identifiers in the destructuring, which is `TS2300` from a
 * generated file about a document that validated cleanly. The names are
 * checked in order and each repeat is reported where it appears, so the path
 * names the *second* `onSave`, not the first.
 */
function checkInputNames(spec: ScreenSpec, faults: SpecFault[]): void {
  const seen = new Set<string>()
  spec.inputs.forEach((input, index) => {
    const path = `$.inputs[${index}].name`
    if (RESERVED.has(input.name)) {
      faults.push({
        path,
        message:
          `\`${input.name}\` is a word the language has taken — the emitted component ` +
          'destructures its inputs, and no parameter can be called that',
      })
    }
    if (seen.has(input.name)) {
      faults.push({
        path,
        message:
          `\`${input.name}\` is declared twice — the props interface would hold one field and ` +
          'the destructuring two identifiers of the same name',
      })
    }
    seen.add(input.name)
  })
}

/* -------------------------------------------------------------------------- */
/* What a design project adds                                                 */
/* -------------------------------------------------------------------------- */

/**
 * The states a screen declares. Each state's literal (`stateLiteral`) is a case of the
 * `screenState` input a lowered screen decides by and a key of the emitted states' constant, so
 * two states may not share one, and the screen may not declare an input of that name itself. A
 * state holds data for the screen's data inputs: a key that names no input, or an action, would
 * be a value no prop receives.
 */
function checkStates(spec: ScreenSpec, faults: SpecFault[]): void {
  const states = spec.states ?? []
  if (states.length > 0) {
    spec.inputs.forEach((input, index) => {
      if (input.name !== SCREEN_STATE_INPUT) return
      faults.push({
        path: `$.inputs[${index}].name`,
        message:
          `\`${SCREEN_STATE_INPUT}\` is the input a screen with states is emitted with, which ` +
          'says the state it shows — name this input for what it holds',
      })
    })
  }
  const inputs = new Map(spec.inputs.map((input) => [input.name, input.type]))
  const literals = new Map<string, number>()
  states.forEach((state, index) => {
    const path = `$.states[${index}]`
    const literal = stateLiteral(state)
    const before = literals.get(literal)
    if (before === undefined) literals.set(literal, index)
    else {
      faults.push({
        path: `${path}.name`,
        message:
          `\`${abbreviated(state.name)}\` is \`${literal}\` in the emitted screen, as the state at ` +
          `\`$.states[${before}]\` is — name the two apart`,
      })
    }
    for (const name of Object.keys(state.data)) {
      const type = inputs.get(name)
      if (type === undefined) {
        faults.push({
          path: `${path}.data.${name}`,
          message:
            `a state holds data for the screen's inputs, and the screen declares no input ` +
            `\`${name}\` — declare it in \`inputs\`, or leave it out of the state`,
        })
      } else if (isActionType(type)) {
        faults.push({
          path: `${path}.data.${name}`,
          message:
            `\`${name}\` is an action, and a state holds data — the container supplies what an ` +
            'action does; leave it out of the state',
        })
      }
    }
  })
}

/**
 * An element's `states`: the states it shows in, each one the screen declares. A lowered screen
 * draws the element inside a `$when` on its state, so `states` stands only where elements are
 * drawn, and never on `root`, which every state draws.
 */
function checkElementStates(
  states: readonly string[],
  path: string,
  place: Place | 'root',
  declared: ReadonlySet<string>,
  faults: SpecFault[],
): void {
  if (place === 'root') {
    faults.push({
      path,
      message:
        '`root` is drawn in every state — give `states` to the elements inside it that some ' +
        'states leave out',
    })
    return
  }
  if (place !== 'drawn') {
    faults.push({
      path,
      message:
        `an element shows by state only where elements are drawn, and this is ` +
        `${place === 'event' ? 'an event' : 'data'} — give \`states\` to the element that holds it`,
    })
    return
  }
  if (states.length === 0) {
    faults.push({
      path,
      message:
        '`states` names no state, so the element shows in none — name the states it shows in, ' +
        'or leave `states` out to show it in every state',
    })
  }
  const seen = new Set<string>()
  states.forEach((state, index) => {
    if (seen.has(state)) {
      faults.push({ path: `${path}[${index}]`, message: `\`${state}\` is named twice` })
    }
    seen.add(state)
    if (!declared.has(state)) {
      faults.push({
        path: `${path}[${index}]`,
        message:
          `\`${state}\` is no state the screen declares` +
          (declared.size === 0
            ? ' — the screen declares no `states`'
            : ` — its states are ${listed([...declared].map((id) => `\`${id}\``))}`),
      })
    }
  })
}

/** A prop bound to data: the member, the prop as the registry types it, and the path it reads. */
interface Bound {
  component: string
  prop: SpecProp
  binding: string
  /** The items of the enclosing `$each`es, by name, so a path into an item reads the list. */
  scope: Scope
}

/** The most values one binding is read at in one state's data: a list's items, through each list. */
const MAX_BOUND_VALUES = 1000

/** A path into a state's data, as a fault writes it below `$.states[n].data`. */
const dataPath = (at: readonly (string | number)[]): string =>
  at.map((step) => (typeof step === 'number' ? `[${step}]` : `.${step}`)).join('')

/** A value as a fault quotes it. */
const shownValue = (value: unknown): string =>
  `\`${abbreviated(JSON.stringify(value) ?? 'undefined')}\``

/**
 * The values a binding reads in a state's data, each with its path: the input's value and the
 * fields below it, or, for a path into an `$each`'s item, the field of each item of the list.
 */
function boundValues(
  binding: string,
  scope: Scope,
  data: Readonly<Record<string, unknown>>,
  depth = 0,
): { value: unknown; at: (string | number)[] }[] {
  const [head = binding, ...rest] = binding.split('.')
  const read = (value: unknown, at: (string | number)[]) => {
    let held = value
    const path = [...at]
    for (const key of rest) {
      if (typeof held !== 'object' || held === null || Array.isArray(held)) return []
      if (!Object.hasOwn(held, key)) return []
      held = (held as Record<string, unknown>)[key]
      path.push(key)
    }
    return [{ value: held, at: path }]
  }
  const item = scope.get(head)
  if (item !== undefined) {
    if (depth > MAX_DEPTH_OF_LISTS) return []
    const outer = new Map(scope)
    outer.delete(head)
    return boundValues(item.list, outer, data, depth + 1)
      .flatMap(({ value, at }) =>
        Array.isArray(value) ? value.flatMap((each, index) => read(each, [...at, index])) : [],
      )
      .slice(0, MAX_BOUND_VALUES)
  }
  if (!Object.hasOwn(data, head)) return []
  return read(data[head], [head])
}

/** How many `$each`es a binding is read through. */
const MAX_DEPTH_OF_LISTS = 16

/**
 * Each state's data, read against the types it fills. A state's value for an input is read
 * against the input's type, and the value a prop is bound to is read against the prop's type, as
 * the compiler reads the emitted states constant and the member reads the value it is handed.
 * A `null` where an input or a field that may be left out takes no `null` is read as left out:
 * the picture draws the prop's default and the emitted constant leaves it out (`absentNulls`).
 * Named data types are read from the vocabulary's `dataTypes`; a type the reader cannot read
 * takes any value.
 */
function checkStateData(
  spec: ScreenSpec,
  bound: readonly Bound[],
  dataTypes: readonly SpecDataType[],
  faults: SpecFault[],
): void {
  const states = spec.states ?? []
  if (states.length === 0) return
  const inputs = new Map(spec.inputs.map((input) => [input.name, input]))
  states.forEach((state, index) => {
    if (typeof state.data !== 'object' || state.data === null) return
    const base = `$.states[${index}].data`
    const named = `“${abbreviated(state.name)}”`
    const reported = new Set<string>()
    const report = (at: readonly (string | number)[], message: string) => {
      const path = `${base}${dataPath(at)}`
      if (reported.has(path)) return
      reported.add(path)
      faults.push({ path, message })
    }
    const said = (misfit: DataMisfit, at: readonly (string | number)[], whose: string) => {
      const where = `\`${dataPath(at).slice(1)}\``
      if (misfit.holds === undefined) {
        return `the state ${named} leaves out ${where}, which ${whose} requires (${misfit.wants}) — give it a value`
      }
      if (misfit.wants.startsWith('no field')) {
        return `the state ${named} holds ${where}, and ${whose} has no such field — remove it from the state`
      }
      return `the state ${named} holds ${shownValue(misfit.holds)} at ${where}, and ${whose} wants ${misfit.wants} there — change the value, or leave it out`
    }
    for (const [name, value] of Object.entries(state.data)) {
      const input = inputs.get(name)
      // A key that names no input, or an action, is `checkStates`' fault.
      if (input === undefined || isActionType(input.type)) continue
      const shape = readDataType(input.type, dataTypes)
      // A null for a whole input whose type takes none leaves the input out of the state.
      if (value === null && !admitsNull(shape)) continue
      const misfit = dataMisfit(value, shape)
      if (misfit === null) continue
      const at = [name, ...misfit.at]
      report(at, said(misfit, at, `the input \`${name}\`, \`${abbreviated(input.type)}\`,`))
    }
    for (const place of bound) {
      const shape = readDataType(place.prop.type, dataTypes)
      for (const { value, at } of boundValues(place.binding, place.scope, state.data)) {
        if (value === undefined) continue
        if (value === null && place.prop.optional && !admitsNull(shape)) continue
        const misfit = dataMisfit(value, shape)
        if (misfit === null) continue
        const where = [...at, ...misfit.at]
        report(
          where,
          said(
            misfit,
            where,
            `\`${place.component}\`’s \`${place.prop.name}\`, which it is bound to,`,
          ),
        )
      }
    }
  })
}

/**
 * A structured object written where a prop takes something drawn, and the element to write
 * instead: the member whose props hold every key the object has, EmptyState first, as an empty
 * slot most often holds one.
 */
function objectInSlot(
  path: string,
  fields: Readonly<Record<string, unknown>>,
  components: readonly SpecMember[],
): string {
  const prop = /\.props\.([^.[\]]+)(?:\[\d+\])*$/.exec(path)?.[1] ?? 'this prop'
  const keys = Object.keys(fields)
  const fitting =
    keys.length === 0
      ? []
      : components.filter((member) =>
          keys.every((key) => member.props.some((each) => each.name === key)),
        )
  const member =
    fitting.find((each) => each.name === 'EmptyState') ?? (fitting.length === 1 ? fitting[0] : null)
  const element =
    member === null || member === undefined
      ? '`{ "component": "…", "props": { … } }`'
      : `\`{ "component": "${member.name}", "props": { … } }\` with these fields as its props`
  return (
    `\`${prop}\` takes something drawn, and a structured object is data, which no member draws — ` +
    `write the element it shows in its place: ${element}`
  )
}

/** Where a placed block was written in a place no element is drawn. */
function blockNotDrawnHere(place: Place): string {
  return (
    `a block is drawn as elements, and this is ${place === 'event' ? 'an event' : 'data'}, ` +
    'where nothing is drawn — place the block among children, or in a prop that takes a node'
  )
}

/** Where an asset was written in a place that takes no text. */
function assetNotHere(place: 'drawn' | 'event'): string {
  return (
    `an asset is written as text where a prop takes it, and this is ` +
    (place === 'drawn' ? 'a place where things are drawn' : 'an event') +
    ' — put the asset where a prop takes text: a picture’s `src`, an icon’s name'
  )
}

/**
 * Whether a prop's printed type takes text: `string`, or a string literal in a union. A type the
 * check cannot read (a named type) is taken to, as the compiler decides it.
 */
function takesText(type: string): boolean {
  const parts = readableParts(type)
  return parts === null || parts.some((part) => part === 'string' || isStringLiteral(part))
}

/* -------------------------------------------------------------------------- */
/* Lists and choices                                                          */
/* -------------------------------------------------------------------------- */

/** What may stand where a value is: elements drawn, an event's handler, or data. */
type Place = 'drawn' | 'event' | 'data'

/** The items of the enclosing `$each`es, by name, with the list each is drawn from. */
type Scope = ReadonlyMap<string, { list: string }>

/** A prop's place, by the type the registry prints for it. An unknown prop has its fault already. */
function placeOf(prop: SpecProp | undefined): Place {
  if (prop === undefined) return 'drawn'
  if (isActionType(prop.type)) return 'event'
  return takesNodeType(prop.type) ? 'drawn' : 'data'
}

/**
 * Whether an input is a view the app passes on a native screen: its type is
 * `ReactNode` or `ReactElement` by itself, which `types` names from `react`.
 */
export function isViewInput(input: ScreenInput, spec: Pick<ScreenSpec, 'types'>): boolean {
  const type = input.type.trim()
  return (
    (type === 'ReactNode' || type === 'ReactElement') &&
    (spec.types?.['react'] ?? []).includes(type)
  )
}

/** A printed type that holds a node: `ReactNode`, `ReactElement`, `JSX.Element`, alone or in a union. */
export const takesNodeType = (type: string): boolean =>
  /(?:^|[^\w.])(?:React\.)?(?:ReactNode|ReactElement)\b|\bJSX\.Element\b/.test(type)

/** Where `$each` or `$when` was written in a place no element is drawn, and what to write instead. */
function notDrawnHere(form: '$each' | '$when', place: Place): string {
  return (
    `\`${form}\` draws elements, and this is ${place === 'event' ? 'an event' : 'data'}, where ` +
    'nothing is drawn — ' +
    (form === '$each'
      ? 'bind the list itself to the prop that takes it (`"data": { "$": "tickets" }`), or put ' +
        'the `$each` among children'
      : 'a value that depends on the state is computed by the container and bound as an input ' +
        '(`"tone": { "$": "statusTone" }`), or the `$when` goes among children')
  )
}

/**
 * Whether a written TypeScript type is a list, which `$each` draws: `T[]`,
 * `readonly T[]`, `Array<T>` or `ReadonlyArray<T>`, and nothing in a union
 * beside it, as a native list type has no empty case.
 */
export function isListType(type: string): boolean {
  const parts = unionParts(type)
  const [only] = parts
  if (parts.length !== 1 || only === undefined || /\bundefined\b/.test(type)) return false
  const text = unwrapType(only).replace(/^readonly\s+/, '')
  if (/^(?:Readonly)?Array\s*</.test(text) && text.endsWith('>')) return true
  if (!text.endsWith('[]') || isActionType(text)) return false
  // The last `[]` closes at the top level: `(A | B)[]` is a list, `() => A[]` is not.
  let depth = 0
  for (const char of text.slice(0, -2)) {
    if ('(<{['.includes(char)) depth += 1
    else if (')>}]'.includes(char)) depth -= 1
  }
  return depth === 0
}

/** The literals of a union of string literals, or `null` for any other type. */
export function literalsOf(type: string): string[] | null {
  if (/\bundefined\b|\bnull\b/.test(type)) return null
  const parts = unionParts(type).map(unwrapType)
  const literals = parts.map((part) => /^(['"])((?:(?!\1)[^\\])*)\1$/.exec(part)?.[2] ?? null)
  return literals.length === 0 || literals.some((literal) => literal === null)
    ? null
    : (literals as string[])
}

/** A type's text without the parentheses around all of it. */
function unwrapType(text: string): string {
  let inner = text.trim()
  while (inner.startsWith('(') && inner.endsWith(')')) {
    let depth = 0
    let closesAtEnd = true
    for (let at = 0; at < inner.length; at += 1) {
      const char = inner[at] as string
      if (char === '(') depth += 1
      else if (char === ')') depth -= 1
      if (depth === 0 && at < inner.length - 1) {
        closesAtEnd = false
        break
      }
    }
    if (!closesAtEnd) break
    inner = inner.slice(1, -1).trim()
  }
  return inner
}

/**
 * The names an item may not take, because the emitted file already uses them
 * where the item is read: the screen's own record names (`props` in Solid and
 * Vue, `model` and `actions` on a native platform), every target language's
 * reserved words, the inputs and the enclosing items.
 */
const RECORD_NAMES = new Set(['props', 'model', 'actions', 'slot'])

function itemNameTaken(name: string, inputs: ReadonlySet<string>, scope: Scope): string | null {
  const why = inputs.has(name)
    ? 'an input has the name, which the item would hide inside its element'
    : scope.has(name)
      ? 'an enclosing `$each` names its item so, which this one would hide'
      : RECORD_NAMES.has(name)
        ? 'the emitted file reads its inputs through that name'
        : RESERVED.has(name) || SWIFT_KEYWORDS.has(name) || KOTLIN_KEYWORDS.has(name)
          ? 'a language a screen is emitted in has taken the word'
          : null
  return why === null
    ? null
    : `\`${name}\` cannot name the item — ${why}; name it for one item of the list (\`ticket\` for \`tickets\`)`
}

/** `a`, `a and b`, `a, b and c`. */
function listed(items: string[]): string {
  return items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] as string}`
}

/** Long enough to recognise what was written, short enough to stay one line of a fault. */
function abbreviated(text: string): string {
  const flat = text.replace(/\s+/g, ' ')
  return flat.length <= 60 ? flat : `${flat.slice(0, 57)}…`
}

/**
 * Every binding in a document that is not a path, found before any other
 * check.
 *
 * A binding is the one value the emitter prints as code. If a binding were
 * checked only on its first segment, `items.map((item) => <button …>)` would
 * pass, because its head is a valid input. That would add an expression
 * language to the format, and give a spec one place to write a raw element or
 * a style. The schema's pattern forbids it. This walk reports it in words, at
 * the node, to the author.
 *
 * It reads plain JSON, not a spec, because it runs before the document is known
 * to be one.
 */
function bindingFaults(value: unknown, path: string): SpecFault[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => bindingFaults(item, `${path}[${index}]`))
  }
  if (typeof value !== 'object' || value === null) return []

  const record = value as Record<string, unknown>
  const binding = record['$']
  if (typeof binding === 'string' && !BINDING_PATH.test(binding)) {
    return [
      {
        path,
        message: `\`${abbreviated(binding)}\` is not a binding — ${INDEX.test(binding) ? INDEXED : BOUND}`,
      },
    ]
  }
  // The other fields that name a path: a list, a choice, a key and an item an action is called
  // with. Each is printed as code, as a binding is.
  const faults: SpecFault[] = []
  for (const [field, what] of [
    ['$each', LISTED],
    ['$when', CHOSEN],
  ] as const) {
    const named = record[field]
    if (typeof named === 'string' && !BINDING_PATH.test(named)) {
      faults.push({ path, message: notAPath(named, INDEX.test(named) ? INDEXED : what) })
    }
  }
  if (typeof record['$each'] === 'string' && typeof record['key'] === 'string') {
    const key = record['key']
    if (!BINDING_PATH.test(key)) faults.push({ path: `${path}.key`, message: notAPath(key, KEYED) })
  }
  const passed = record['with']
  if (typeof binding === 'string' && Array.isArray(passed)) {
    passed.forEach((item, index) => {
      if (typeof item === 'string' && !BINDING_PATH.test(item)) {
        faults.push({ path: `${path}.with[${index}]`, message: notAPath(item, PASSED) })
      }
    })
  }
  if (faults.length > 0) return faults

  return Object.entries(record).flatMap(([key, item]) =>
    // A state's data is data: a value there named `$` is not a binding.
    key === 'data' && STATE_PATH.test(path) ? [] : bindingFaults(item, `${path}.${key}`),
  )
}

/** Where a state is in a document, whose `data` holds values and no bindings. */
const STATE_PATH = /^\$\.states\[\d+\]$/

/** An index into a list, which a spec reads as an item of `$each` or as an input of its own. */
const INDEX = /\[[^\]]*\]/

/** What a fault about a path that is not one says next, by the field the path is in. */
const BOUND =
  'a binding names an input and, with dots, a path into it (`draft.subject`). It cannot hold ' +
  'an expression: a call, an index, a condition or an element is computed by the container ' +
  'that renders this screen, and handed in as an input'
const INDEXED =
  'a path is names joined by dots, and holds no index, because an item a list may not have ' +
  'would stop a native view. Draw every item with `{ "$each": "steps", "as": "step", ' +
  '"element": { … } }`, or hand the one item the screen needs in as an input of its own ' +
  '(`firstStep`)'
const LISTED =
  '`$each` names the list it draws, as a binding names a value: an input, or a dotted path ' +
  'into an input or an item (`ticket.replies`). A list that is filtered or sorted is computed ' +
  'by the container and handed in as an input'
const CHOSEN =
  '`$when` names what decides, as a binding names a value: a `boolean` or a union of string ' +
  'literals, whose cases say what each value draws. A condition with an operator (`count > 0`) ' +
  'is computed by the container and handed in as a `boolean` input (`hasReplies`)'
const KEYED =
  'a key is a path of names into the item (`id`, `author.id`), the field that tells one item ' +
  'from the others'
const PASSED =
  '`with` names the item of an enclosing `$each`, or a dotted path into it (`ticket.id`), that ' +
  'the action is called with'

/** A path field that is no path, and what to write instead. */
const notAPath = (written: string, instead: string): string =>
  `\`${abbreviated(written)}\` is not a path — ${instead}`

/** The fields of an element, as `ELEMENT` in the schema lists them. */
const ELEMENT_FIELDS = new Set(['id', 'component', 'props', 'children', 'states', 'exception'])

/**
 * Every prop written as a field of its element, beside `props`, by the path
 * the shape check reports it at, with what to say there.
 *
 * `{"component": "AuthPage", "props": {…}, "cardFooter": …}` closes `props` one
 * prop early. The key is a prop the member has, so the fault can name the slip
 * where the shape check knows only that an element has no such field.
 *
 * It reads plain JSON, not a spec, because it runs before the document is known
 * to be one.
 */
function propsOutsideProps(
  value: unknown,
  path: string,
  surface: (name: string) => Surface | null,
  found = new Map<string, string>(),
): Map<string, string> {
  if (Array.isArray(value)) {
    value.forEach((item, index) => propsOutsideProps(item, `${path}[${index}]`, surface, found))
    return found
  }
  if (typeof value !== 'object' || value === null) return found

  const record = value as Record<string, unknown>
  const name = record['component']
  const props = typeof name === 'string' ? surface(name)?.props : undefined
  for (const [key, item] of Object.entries(record)) {
    if (props?.has(key) === true && !ELEMENT_FIELDS.has(key)) {
      const member = abbreviated(String(name))
      found.set(
        `${path}.${key}`,
        `\`${key}\` is a prop of \`${member}\`, written here as a field of the element — a prop ` +
          `goes inside \`props\`: \`{ "component": "${member}", "props": { "${key}": … } }\``,
      )
    }
    propsOutsideProps(item, `${path}.${key}`, surface, found)
  }
  return found
}

/**
 * An input's type, passed to the check that understands types.
 *
 * The format has no model of TypeScript, and `tsc` decides whether `Ticket[]`
 * means anything. But the emitter prints the type into the middle of an
 * interface, so before that it must be exactly one type that stays where it
 * was put. That is the compiler's question. This module runs in the browser
 * and has no compiler, so a caller that has one supplies the check
 * (`SpecJudges`).
 */
function checkInputTypes(
  spec: ScreenSpec,
  faults: SpecFault[],
  judge: SpecJudges['inputType'],
): void {
  if (judge === undefined) return
  spec.inputs.forEach((input, index) => {
    const fault = judge(input.type)
    if (fault === null) return
    faults.push({
      path: `$.inputs[${index}].type`,
      message:
        `\`${abbreviated(input.type)}\` ${fault} — an input's type is one TypeScript type, ` +
        'written into the props interface as it stands',
    })
  })
}

/** A name the emitted file can import: an identifier, and nothing around it. */
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/** A module specifier, as it sits between the quotes of an import. */
const MODULE = /^[^\s'"`\\]+$/

/** What a `types` entry written as a default or a namespace import is told. */
const NO_NAMESPACE =
  'A spec has no default or namespace import: name the type itself (`ReactNode`), and write ' +
  'it in the input’s type without the namespace (`ReactNode`, not `React.ReactNode`)'

/**
 * The `types` block, checked as the import lines it becomes.
 *
 * `import type { Ticket } from './types'` is built from a key and a list of
 * names, and both are printed verbatim. A name that is not an identifier, or a
 * module that contains a quote, adds a second statement to that line.
 */
function checkTypeImports(spec: ScreenSpec, faults: SpecFault[]): void {
  for (const [module, names] of Object.entries(spec.types ?? {})) {
    if (!MODULE.test(module)) {
      faults.push({
        path: `$.types.${abbreviated(module)}`,
        message:
          'is not a module specifier — it is written between the quotes of an import, so it ' +
          'holds no quote, backslash or space',
      })
    }
    names.forEach((name, index) => {
      // A reserved word has the shape of a name and cannot be imported as one.
      if (IDENTIFIER.test(name) && !RESERVED.has(name)) return
      faults.push({
        path: `$.types.${abbreviated(module)}[${index}]`,
        message:
          `\`${abbreviated(name)}\` is not a type name — an import names identifiers` +
          (/\bas\b|\*/.test(name) ? `. ${NO_NAMESPACE}` : ''),
      })
    })
  }
}

/** `SettingsRowGroup` for `SettingsRow.Group`: the class an Angular member or part is exported as. */
export const angularClassName = (component: string): string => component.replace('.', '')

/** What an emitted Angular screen imports from `@angular/core`. */
const ANGULAR_CORE_IMPORTS = ['Component', 'input']

/**
 * The identifiers the emitted file imports, beside the types, each with where
 * it comes from. Every emitter imports the members by the React emitter's
 * rule (`used`: a compound part adds its owner). An Angular screen also
 * imports `Component` and `input` from Angular, and each member and part by
 * its class (`TabsContent` for `Tabs.Content`).
 */
function screenImports(
  used: Set<string>,
  composed: Set<string>,
  framework: Framework,
): Map<string, string> {
  const imports = new Map<string, string>()
  for (const member of used) imports.set(member, 'a member this screen composes')
  if (framework !== 'angular') return imports
  for (const name of ANGULAR_CORE_IMPORTS) imports.set(name, 'a name from `@angular/core`')
  for (const component of composed) {
    imports.set(angularClassName(component), 'a member or part this screen composes')
  }
  return imports
}

/**
 * The screen's own name, checked against the names the emitted file already
 * has.
 *
 * The emitter writes two identifiers of its own, `Screen` and `ScreenProps`,
 * into a file that already imports every member the tree composes and every
 * type the `types` block declares. A collision is not a harmless shadowed
 * variable. `{"name": "Stack"}` on a tree containing a Stack emits a component
 * that renders itself until the call stack overflows. That happens at runtime,
 * in the consumer's app, from a document that passed every other law here. In
 * an Angular module the same collision is a duplicate identifier, and the
 * module does not compile.
 */
function checkScreenName(
  spec: ScreenSpec,
  imports: Map<string, string>,
  faults: SpecFault[],
): void {
  const taken = new Map(imports)
  for (const [module, names] of Object.entries(spec.types ?? {})) {
    for (const name of names) taken.set(name, `a type it imports from \`${module}\``)
  }

  for (const written of [spec.name, `${spec.name}Props`]) {
    const origin = taken.get(written)
    if (origin === undefined) continue
    faults.push({
      path: '$.name',
      message:
        `the emitted file would both declare \`${written}\` and import it as ${origin} — ` +
        'the declaration shadows the import, so name the screen something the file does not ' +
        'already hold',
    })
  }
}

/* -------------------------------------------------------------------------- */
/* The native screen contract                                                 */
/* -------------------------------------------------------------------------- */

/** Whether a platform is one a native screen emitter writes, held to the native screen contract. */
export const isNativePlatform = (platform: Platform): platform is NativePlatform =>
  platform === 'ios' || platform === 'android'

/** The language each native platform's screen is written in, for a fault. */
const LANGUAGE: Readonly<Record<NativePlatform, string>> = { ios: 'Swift', android: 'Kotlin' }

/** The toolkit each native platform's members are drawn with, for a fault. */
const TOOLKIT: Readonly<Record<NativePlatform, string>> = { ios: 'SwiftUI', android: 'Compose' }

/** Where each native platform lists the members it does not draw yet. */
const PENDING_LIST: Readonly<Record<NativePlatform, string>> = {
  ios: 'packages/native/src/pending.ts',
  android: 'packages/native/src/kotlin-pending.ts',
}

/** The page archetype that frames an app's router rather than being a screen. */
const FRAME = 'AppShell'

/** The tier of the page archetypes, which own the four load states on a native platform. */
const ARCHETYPES = 'archetypes'

/** A page archetype's web state props, which `loadStatus` sets on a native platform. */
const STATUS_OWNED = ['empty', 'pending']

/**
 * The action every page archetype takes on a native platform beside the
 * registry's props: loading again after it failed.
 */
const RETRY: SpecProp = { name: 'onRetry', type: '(() => void) | undefined', optional: true }

/**
 * Words Swift has taken, which an input of an `ios` screen cannot be named,
 * because each input is a field of the model or the actions. `async` and
 * `await` are contextual, and taken too: the emitter's law reads them in the
 * file as asynchronous calls.
 */
export const SWIFT_KEYWORDS = new Set(
  [
    'Any Self Type as associatedtype async await break case catch class continue default defer',
    'deinit do else enum extension fallthrough false fileprivate for func guard if import in init',
    'inout internal is let nil operator private protocol public repeat rethrows return self static',
    'struct subscript super switch throw throws true try typealias var where while',
  ].flatMap((line) => line.split(' ')),
)

/**
 * Kotlin's hard keywords, which no property or function can be named
 * unescaped. An input of an `android` screen cannot take one, nor a name of
 * `Any`'s three functions, which every action interface already has.
 */
export const KOTLIN_KEYWORDS = new Set(
  [
    'as break class continue do else false for fun if in interface is null object package return',
    'super this throw true try typealias typeof val var when while',
  ].flatMap((line) => line.split(' ')),
)
const KOTLIN_TAKEN = new Set([...KOTLIN_KEYWORDS, 'equals', 'hashCode', 'toString'])

/** `InboxView` and `InboxScreen` → `Inbox`; a name with neither suffix is used whole. */
export function screenStem(name: string): string {
  return name.replace(/(View|Screen)$/, '')
}

/**
 * The names a native screen's file declares: the model, the actions and the
 * view on iOS; on Android also the inert actions, an object.
 */
export function nativeDeclarations(platform: NativePlatform, name: string): string[] {
  const stem = screenStem(name)
  return platform === 'ios'
    ? [`${stem}Model`, `${stem}Actions`, `${stem}View`]
    : [`${stem}Model`, `${stem}Actions`, `${stem}Screen`, `${stem}Inert`]
}

/**
 * Names the emitted file already uses from its platform, which a declaration
 * would shadow: every SwiftUI body draws through `AnyView` and `EmptyView`.
 */
const PLATFORM_NAMES: Readonly<Record<NativePlatform, ReadonlySet<string>>> = {
  ios: new Set(['AnyView', 'EmptyView', 'Group', 'Text', 'View']),
  android: new Set(['Composable', 'Text']),
}

/** A page archetype that owns the four load states: every archetype but the app's frame. */
const ownsLoadStatus = (component: SpecMember | undefined) =>
  component !== undefined && component.tier === ARCHETYPES && component.name !== FRAME

/**
 * A member's props on the platform: on a natively emitted platform, a page
 * archetype also takes `onRetry`, which the native contract adds.
 */
function withNativeProps(
  known: Surface | null,
  component: string,
  platform: Platform,
): Surface | null {
  if (known === null || !isNativePlatform(platform)) return known
  if (!ownsLoadStatus(known.component) || component !== known.component?.name) return known
  if (known.props.has(RETRY.name)) return known
  const types = new Map(known.types)
  types.set(RETRY.name, RETRY)
  return { ...known, props: new Set(types.keys()), types }
}

/**
 * A member's props with the values its entry on the platform adds: `provider` also takes
 * `"apple"` on iOS, where the platform draws it. A part's props take none.
 */
function withPlatformValues(known: Surface | null, platform: Platform): Surface | null {
  const adds = known?.part === undefined ? known?.component?.platforms[platform].adds : undefined
  if (known === null || adds === undefined) return known
  const types = new Map(known.types)
  for (const [name, values] of Object.entries(adds)) {
    const declared = types.get(name)
    if (declared === undefined) continue
    const added = Object.keys(values).map((value) => JSON.stringify(value))
    types.set(name, { ...declared, type: [declared.type, ...added].join(' | ') })
  }
  return { ...known, types }
}

/**
 * The native screen contract's faults (`design/native/screen-contract.md`),
 * each at the input or node it concerns, with what to do instead. One rule
 * holds on both native platforms; where its words differ, the platform's
 * language supplies them.
 *
 * - `loadStatus` is the model's first field, so no input takes the name, and
 *   no input takes a word the platform's language has taken.
 * - Every input's type maps by the contract's table (`judges.nativeType`,
 *   which needs the TypeScript parser and is left out where there is none).
 * - The root is a page archetype other than `AppShell`, because the archetype
 *   draws the four load states.
 * - Every member the screen uses is one the platform's member package draws
 *   (`judges.renders`, left out where the package is not at hand), because
 *   the emitted file calls each and would not compile otherwise.
 * - A page archetype's `empty` and `pending` are unbound: the status sets them.
 * - A prop the registry types as a function is an event and is bound to an
 *   action; any other prop, and every child, holds model data; no binding is a
 *   path into an action, which has no fields.
 * - A grid member's `variant` and `tone` are one lawful cell on a native
 *   platform, so they are literals and name one cell between them.
 * - A member whose children the registry types `string` takes one text.
 * - The file's declarations are not names `types` already gives it, nor a
 *   name the file uses from its platform.
 */
function checkNativeScreen(
  spec: ScreenSpec,
  platform: NativePlatform,
  components: Map<string, SpecMember>,
  primitives: Map<string, SpecPrimitive>,
  faults: SpecFault[],
  judges: SpecJudges,
): void {
  const language = LANGUAGE[platform]
  const taken = platform === 'ios' ? SWIFT_KEYWORDS : KOTLIN_TAKEN
  const actions = new Set(
    spec.inputs.filter((input) => isActionType(input.type)).map((input) => input.name),
  )
  // A view the app passes is drawn where a member draws a node, and holds no data and no fields.
  const views = new Set(
    spec.inputs.filter((input) => isViewInput(input, spec)).map((input) => input.name),
  )
  const notData = (name: string, binding: string) =>
    `\`${name}\` holds data, and \`${binding}\` is a view the app passes — bind it among children, or in a prop that takes a node`
  spec.inputs.forEach((input, index) => {
    if (!views.has(input.name) || !['model', 'actions'].includes(input.name)) return
    faults.push({
      path: `$.inputs[${index}].name`,
      message: `\`${input.name}\` is a view the app passes, which the view takes beside \`model\` and \`actions\` — name it for what it draws`,
    })
  })

  spec.inputs.forEach((input, index) => {
    const path = `$.inputs[${index}]`
    if (input.name === 'loadStatus') {
      faults.push({
        path: `${path}.name`,
        message:
          '`loadStatus` is the model’s first field, which the root archetype draws the four load ' +
          'states from — name the input something else, and set the status in the app’s store',
      })
    } else if (taken.has(input.name)) {
      faults.push({
        path: `${path}.name`,
        message: `\`${input.name}\` is a word ${language} has taken — every input is a field of the model or the actions, and no field can be called that`,
      })
    }
    // A type that is not one TypeScript type has its fault already.
    const unparsed = judges.inputType === undefined ? null : judges.inputType(input.type)
    if (judges.nativeType === undefined || unparsed !== null) return
    const fault = judges.nativeType(input, spec)
    if (fault !== null) {
      faults.push({ path: `${path}.type`, message: `\`${abbreviated(input.type)}\` ${fault}` })
    }
  })

  const root = components.get(spec.root.component)
  if (!ownsLoadStatus(root)) {
    faults.push({
      path: '$.root',
      message:
        `a native screen’s root is a page archetype that draws the four load states, and ` +
        `\`${spec.root.component}\` is not one — use ListPage, DetailPage, FormPage, Dashboard, ` +
        'SettingsPage, MasterDetailPage, SearchPage, ConversationPage or AuthPage' +
        (spec.root.component === FRAME ? '; AppShell is the app’s frame around its router' : ''),
    })
  }

  /** Every binding in a value that is a path into an action. */
  const intoActions = (value: SpecValue, path: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => intoActions(item, `${path}[${index}]`))
    } else if (isBinding(value)) {
      const [head = value.$, ...rest] = value.$.split('.')
      if (rest.length > 0 && actions.has(head)) {
        faults.push({
          path,
          message: `\`${value.$}\` is a path into the action \`${head}\`, and an action has no fields — bind \`${head}\` itself, or a model input`,
        })
      }
      if (rest.length > 0 && views.has(head)) {
        faults.push({
          path,
          message: `\`${value.$}\` is a path into the view \`${head}\`, and a view the app passes has no fields — bind \`${head}\` itself where a node is drawn`,
        })
      }
    } else if (isObjectValue(value)) {
      for (const [key, item] of Object.entries(value.$object)) intoActions(item, `${path}.${key}`)
    } else if (isEach(value)) {
      walk(value.element, `${path}.element`)
    } else if (isWhen(value)) {
      for (const [key, branch] of branchesOf(value)) intoActions(branch, `${path}.${key}`)
    } else if (isElement(value)) {
      walk(value, path)
    }
  }

  const walk = (element: SpecElement, path: string): void => {
    const surface = withNativeProps(
      surfaceOf(element.component, components, primitives),
      element.component,
      platform,
    )
    const component = surface?.component
    const isOwner = component !== undefined && element.component === component.name
    const props = element.props ?? {}

    // A member the registry does not know has its fault already, and so has a
    // part the platform does not carry.
    if (
      surface !== null &&
      partFault(element.component, surface, platform, DEFAULT_FRAMEWORK) === null &&
      judges.renders !== undefined &&
      !judges.renders(element.component)
    ) {
      faults.push({
        path,
        message:
          `\`${element.component}\` has no ${TOOLKIT[platform]} rendering yet ` +
          `(\`${PENDING_LIST[platform]}\`), so a screen for ${platform} that uses it would not ` +
          'compile — leave it out until it is drawn, or compose the screen from members that are',
      })
    }

    for (const [name, value] of Object.entries(props)) {
      const at = `${path}.props.${name}`
      intoActions(value, at)
      if (isOwner && ownsLoadStatus(component) && STATUS_OWNED.includes(name)) {
        faults.push({
          path: at,
          message: `\`${element.component}\`’s \`${name}\` is set from \`loadStatus\` on a native screen — remove it, and set the model’s \`loadStatus\` in the app’s store`,
        })
        continue
      }
      const declaredType = surface?.types.get(name)?.type
      if (declaredType === undefined) continue
      if (isActionType(declaredType)) {
        if (!isBinding(value)) {
          faults.push({
            path: at,
            message: `\`${name}\` is an event, and an event is handed an action — bind it to a function-typed input`,
          })
        } else if (!actions.has(value.$.split('.')[0] ?? value.$)) {
          faults.push({
            path: at,
            message: `\`${name}\` is an event, and \`${value.$}\` is ${views.has(value.$) ? 'a view the app passes' : 'model data'} — bind it to a function-typed input, an action`,
          })
        }
      } else if (isBinding(value) && actions.has(value.$)) {
        faults.push({
          path: at,
          message: `\`${name}\` holds data, and \`${value.$}\` is an action — bind it to a model input`,
        })
      } else if (isBinding(value) && views.has(value.$) && !takesNodeType(declaredType)) {
        faults.push({ path: at, message: notData(name, value.$) })
      }
    }

    if (isOwner && component.grid !== null) checkCell(component, props, path, faults)

    const children = element.children ?? []
    children.forEach((child, index) => {
      const at = `${path}.children[${index}]`
      if (isBinding(child) && actions.has(child.$)) {
        faults.push({
          path: at,
          message: `a child is drawn, and \`${child.$}\` is an action — bind a model input`,
        })
      }
      intoActions(child, at)
    })
    const childrenType = surface?.types.get('children')?.type
    const texts = (children.flat(Infinity as 1) as SpecValue[]).filter((child) => child !== null)
    const oneText = childrenType !== undefined && /^string( \| undefined)?$/.test(childrenType)
    if (oneText && texts.length > 1) {
      faults.push({
        path: `${path}.children`,
        message: `\`${element.component}\` takes its children as one text on a native screen, and this has ${texts.length} — join them in the app’s store and bind one input`,
      })
    }
    if (oneText) {
      children.forEach((child, index) => {
        if (isBinding(child) && views.has(child.$)) {
          faults.push({ path: `${path}.children[${index}]`, message: notData('children', child.$) })
        }
        if (!isEach(child) && !isWhen(child)) return
        faults.push({
          path: `${path}.children[${index}]`,
          message: `\`${element.component}\` takes its children as one text on a native screen, and \`${isEach(child) ? '$each' : '$when'}\` draws views — bind one text input the store fills, or put the \`${isEach(child) ? '$each' : '$when'}\` around the \`${element.component}\``,
        })
      })
    }
  }
  walk(spec.root, '$.root')

  const declaredTypes = new Map<string, string>()
  for (const [module, names] of Object.entries(spec.types ?? {})) {
    for (const name of names) declaredTypes.set(name, module)
  }
  const stem = screenStem(spec.name)
  const written = nativeDeclarations(platform, spec.name)
  if (stem === '') {
    faults.push({
      path: '$.name',
      message: `\`${spec.name}\` leaves no name once its suffix is gone, and the file declares ${listed(written.map((name) => `\`<Name>${name}\``))} — name the screen for what it shows`,
    })
    return
  }
  for (const name of written) {
    const module = declaredTypes.get(name)
    if (module !== undefined) {
      faults.push({
        path: '$.name',
        message: `the emitted file declares \`${name}\`, which \`types\` also names from \`${module}\` — name the screen something else`,
      })
    }
    if (PLATFORM_NAMES[platform].has(name)) {
      faults.push({
        path: '$.name',
        message: `the emitted file declares \`${name}\`, which it also uses from ${TOOLKIT[platform]} — name the screen something else`,
      })
    }
  }
}

/**
 * A grid member's `variant` and `tone` on a native platform: one lawful cell,
 * written as literals, that the two name between them. Given alone, a half
 * must pair with one tone or variant only.
 */
function checkCell(
  component: SpecMember,
  props: Record<string, SpecValue>,
  path: string,
  faults: SpecFault[],
): void {
  const grid = component.grid as Readonly<Record<string, readonly string[]>>
  const variant = props['variant']
  const tone = props['tone']
  for (const [name, value] of [
    ['variant', variant],
    ['tone', tone],
  ] as const) {
    if (value !== undefined && typeof value !== 'string') {
      faults.push({
        path: `${path}.props.${name}`,
        message: `\`${component.name}\`’s variant and tone are one lawful cell on a native screen, chosen in the spec — write \`${name}\` as a literal`,
      })
      return
    }
  }
  if ((variant === undefined) === (tone === undefined)) return
  const cells = Object.entries(grid).flatMap(([cellVariant, tones]) =>
    tones.map((cellTone) => ({ variant: cellVariant, tone: cellTone })),
  )
  const matches = cells.filter((cell) =>
    variant === undefined ? cell.tone === tone : cell.variant === variant,
  )
  if (matches.length <= 1) return
  const [given, missing] = variant === undefined ? ['tone', 'variant'] : ['variant', 'tone']
  faults.push({
    path: `${path}.props.${given}`,
    message: `\`${component.name}\`’s variant and tone are one lawful cell on a native screen, and \`${String(variant ?? tone)}\` pairs with ${matches.map((cell) => `\`${variant === undefined ? cell.variant : cell.tone}\``).join(', ')} — give \`${missing}\` too`,
  })
}

/* -------------------------------------------------------------------------- */
/* What a name resolves to                                                    */
/* -------------------------------------------------------------------------- */

interface Surface {
  props: Set<string>
  /** The full prop records by name: the types the values are checked against. */
  types: Map<string, SpecProp>
  /** Present for a vocabulary member; absent for an exception primitive. */
  component?: SpecMember
  primitive?: SpecPrimitive
  /** Present for a compound part: its name in its member (`Panel` for `Dashboard.Panel`). */
  part?: string
}

/** A member's own props by name. A part's props, which `props` lists with the part's name, are left out. */
function typesOf(props: readonly SpecProp[]): Map<string, SpecProp> {
  const map = new Map<string, SpecProp>()
  for (const prop of props) {
    if (!prop.name.includes('.')) map.set(prop.name, prop)
  }
  return map
}

/**
 * A component name, a compound part, or an exception primitive.
 *
 * A compound part is `SettingsRow.Group`, `Table.Row` or `Dashboard.Panel`:
 * a part the member's export carries, which the registry lists in `parts`
 * with the props its function takes. Whether the screen's framework or
 * platform carries the part is a second question, which `partFault` answers,
 * so a part React has is never reported as a name nobody knows.
 */
function surfaceOf(
  name: string,
  components: Map<string, SpecMember>,
  primitives: Map<string, SpecPrimitive>,
): Surface | null {
  const primitive = primitives.get(name)
  if (primitive) {
    const types = typesOf(primitive.props)
    return { props: new Set(types.keys()), types, primitive }
  }

  const direct = components.get(name)
  if (direct) {
    const types = typesOf(direct.props)
    return { props: new Set(types.keys()), types, component: direct }
  }

  // Exactly two segments. The name is printed as the element's tag, so anything
  // after a second dot would be unchecked text in a code position.
  const segments = name.split('.')
  const [owner, part] = segments
  const compound = owner === undefined ? undefined : components.get(owner)
  if (segments.length !== 2 || compound === undefined || part === undefined) return null

  const found = compound.parts.find((candidate) => candidate.name === part)
  if (found === undefined) return null
  const types = new Map(found.props.map((prop) => [prop.name, prop]))
  return { props: new Set(types.keys()), types, component: compound, part }
}

/**
 * The parts of a member a screen may compose where it is drawn: the ones the
 * framework or platform carries and the registry records the props of. The
 * registry reads a part's props from the React member, so a part only another
 * framework has (`Toast.Viewport`) has no record, and a spec cannot be checked
 * against it.
 */
function composableParts(
  component: SpecMember,
  platform: Platform,
  framework: Framework,
): string[] {
  const recorded = new Set(component.parts.map((part) => part.name))
  return shippedParts(component, platform, framework)
    .map((part) => part.name)
    .filter((name) => recorded.has(name))
}

/** `Table.Row`, `Table.Cell`: the parts of a member a screen may name, as a fault lists them. */
function partNames(component: SpecMember, platform: Platform, framework: Framework): string {
  const names = composableParts(component, platform, framework).map(
    (part) => `\`${component.name}.${part}\``,
  )
  return names.length === 0
    ? `\`${component.name}\` has no parts`
    : `\`${component.name}\`’s parts are ${names.join(', ')}`
}

/**
 * A compound part the screen's framework or platform does not carry, as the
 * fault's message, or `null`.
 *
 * The system card lists a member's parts by the same rule (`shippedParts`).
 * React carries every part. A generated vocabulary carries the parts its
 * shell's files declare. A native platform carries the parts its contract
 * declares, so a screen that named another would not compile. The fault lists
 * the parts the member has there, because a bare refusal leaves the author to
 * guess the next name.
 */
function partFault(
  name: string,
  known: Surface,
  platform: Platform,
  framework: Framework,
): string | null {
  const { component, part } = known
  if (component === undefined || part === undefined) return null
  if (composableParts(component, platform, framework).includes(part)) return null
  const where = platform === DEFAULT_PLATFORM ? `in ${framework}` : `on ${platform}`
  return `\`${name}\` is not a part ${where} — ${partNames(component, platform, framework)} there`
}

/**
 * What to say of a name that is a known member and a part it does not have:
 * the parts it does have. `null` when the name is not that.
 */
function partsOfOwner(
  name: string,
  components: Map<string, SpecMember>,
  platform: Platform,
  framework: Framework,
): string | null {
  const segments = name.split('.')
  const [owner, part] = segments
  const component = owner === undefined ? undefined : components.get(owner)
  if (segments.length !== 2 || component === undefined) return null
  if (shippedParts(component, platform, framework).some((shipped) => shipped.name === part)) {
    return (
      ` — it is a part in ${framework} whose props the registry does not record, so a spec ` +
      'cannot compose it'
    )
  }
  return ` — ${partNames(component, platform, framework)}`
}

/* -------------------------------------------------------------------------- */
/* The platform                                                               */
/* -------------------------------------------------------------------------- */

/**
 * A member with no rendering on the screen's platform.
 *
 * The registry carries each member's entry on each platform, and an `absent`
 * entry names what to use instead. The fault names that substitute and gives
 * the entry's reason, because a fault that only said no would leave the author
 * to guess, and a guess is how a hand-built component starts. An `adapted`
 * member is lawful: it renders, only differently.
 *
 * A compound part answers through its owner, and only the owner is reported.
 * `Table.Row` sits inside a Table, so reporting every row of an absent Table
 * would repeat one fault once per row.
 */
function checkPlatform(
  element: SpecElement,
  known: Surface,
  platform: Platform,
  path: string,
  faults: SpecFault[],
): void {
  const owner = known.component ?? known.primitive
  if (owner === undefined || element.component !== owner.name) return

  const entry = owner.platforms[platform]
  if (entry.status !== 'absent') return

  const substitute = entry.substitute
  const instead =
    substitute === undefined || substitute === NO_SUBSTITUTE
      ? 'it has no substitute, so leave it out'
      : `use \`${substitute}\` instead`
  faults.push({
    path,
    message:
      `\`${owner.name}\` is absent on ${platform} — ${instead}` +
      (entry.reason === undefined ? '' : `. ${entry.reason}`),
  })
}

/**
 * A member the framework's vocabulary does not ship.
 *
 * The registry carries each member's entry in each web framework, and an
 * `absent` one says why. The fault gives that reason, so an author knows
 * whether to wait for a shell or compose something the framework has. As on a
 * platform, a compound part answers through its owner, once.
 */
function checkFramework(
  element: SpecElement,
  known: Surface,
  framework: Framework,
  path: string,
  faults: SpecFault[],
): void {
  const owner = known.component ?? known.primitive
  if (owner === undefined || element.component !== owner.name) return

  const entry = owner.frameworks[framework]
  if (entry.status !== 'absent') return
  faults.push({
    path,
    message:
      `\`${owner.name}\` is absent in ${framework}` +
      (entry.reason === undefined ? '' : ` — ${entry.reason}`),
  })
}

/* -------------------------------------------------------------------------- */
/* One element of a member, as a spec or code writes it                       */
/* -------------------------------------------------------------------------- */

/**
 * A member as it is written, in a spec or in code: its name, the props it is
 * given, and whether it has content. A spec writes every value out. Code may
 * not: a value it computes is any object that is neither a list nor `null`
 * (`{}`), which no check reads, so only the name of such a prop is checked.
 */
export interface WrittenMember {
  readonly component: string
  readonly props: Readonly<Record<string, unknown>>
  /** Whether it has content between its tags, or `children` in a spec. */
  readonly children: boolean
  /** `false` when a spread may hold more props, so no prop counts as missing. */
  readonly complete: boolean
}

/** What a written member gets wrong, as the spec check and the code check both say it. */
export interface MemberFault {
  /** The prop it is about, or `null` for the element itself. */
  readonly prop: string | null
  /**
   * `member`: a name the vocabulary does not have, or does not have here;
   * `prop`: a prop the member does not take; `value`: a value the prop does not
   * take, or a variant × tone cell the grid lacks; `required`: a required prop
   * left out, or content the member does not take.
   */
  readonly kind: 'member' | 'prop' | 'value' | 'required'
  readonly message: string
  /** The names the message offers instead, as data. */
  readonly offers: readonly { member?: string; prop?: string; value?: string }[]
}

/** How a written member is judged beyond its own text. */
export interface JudgeOptions {
  platform?: Platform
  framework?: Framework
  /**
   * Which required props must be written. `all`, and `children` among them,
   * for TSX, where content is the `children` prop. `data` for a syntax where a
   * node is a slot and an event a listener, so only the props that are neither
   * are held. `spec` (the default) for a spec, whose `children` are optional
   * because the emitter writes them.
   */
  required?: 'all' | 'data' | 'spec'
  /**
   * Whether an icon name may be the project's own. A brand's icon declaration
   * adds names to the roles code may write (`<Icon name="damson" />`), and a
   * check that cannot read the declaration leaves a name that could be one
   * alone. A spec draws only the house roles, so its check sets nothing here.
   */
  brandIcons?: boolean
}

/** A name a brand's icon declaration may add: lower kebab case, as its compiler holds it. */
const BRAND_ICON_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** The maps a check looks names up in, made once for each vocabulary. */
interface VocabularyIndex {
  readonly registry: SpecVocabulary
  readonly components: Map<string, SpecMember>
  readonly primitives: Map<string, SpecPrimitive>
  readonly roles: ReadonlySet<string>
}

const INDEXES = new WeakMap<SpecVocabulary, VocabularyIndex>()

function indexOf(registry: SpecVocabulary): VocabularyIndex {
  let index = INDEXES.get(registry)
  if (index === undefined) {
    index = {
      registry,
      components: new Map(registry.components.map((component) => [component.name, component])),
      primitives: new Map(
        registry.exceptions.primitives.map((primitive) => [primitive.name, primitive]),
      ),
      roles: new Set(registry.icons.roles.map((role) => role.name)),
    }
    INDEXES.set(registry, index)
  }
  return index
}

/** A name's props on a platform: the member's, its part's or a primitive's, or `null` for no such name. */
function knownSurface(
  name: string,
  components: Map<string, SpecMember>,
  primitives: Map<string, SpecPrimitive>,
  platform: Platform,
): Surface | null {
  return withPlatformValues(
    withNativeProps(surfaceOf(name, components, primitives), name, platform),
    platform,
  )
}

/**
 * What a written member gets wrong against the registry: the name, each prop's
 * name and literal value, the props it requires, its variant × tone cell, the
 * props it reads together, an icon role, and content it does not take. The
 * spec check and the code check (`code.ts`) both ask this, so a spec and the
 * code it stands for get the same fault in the same words.
 */
export function checkMember(
  registry: SpecVocabulary,
  written: WrittenMember,
  options: JudgeOptions = {},
): MemberFault[] {
  const index = indexOf(registry)
  const platform = options.platform ?? DEFAULT_PLATFORM
  const known = knownSurface(written.component, index.components, index.primitives, platform)
  const faults = judgeMember(registry, written, known, options)
  if (known === null) return faults
  // The platform and the framework, which the spec walk reports beside these.
  const element = { component: written.component }
  const where: SpecFault[] = []
  checkPlatform(element, known, platform, '', where)
  checkFramework(element, known, options.framework ?? DEFAULT_FRAMEWORK, '', where)
  return [
    ...where.map((fault): MemberFault => ({
      prop: null,
      kind: 'member',
      message: fault.message,
      offers: [],
    })),
    ...faults,
  ]
}

/** The props no member takes, which the red rules answer: a style is not a misspelt prop. */
const STYLE_PROPS = new Set(['className', 'class', 'classList', 'style', 'css'])

function judgeMember(
  registry: SpecVocabulary,
  written: WrittenMember,
  known: Surface | null,
  options: JudgeOptions,
): MemberFault[] {
  const index = indexOf(registry)
  const platform = options.platform ?? DEFAULT_PLATFORM
  const framework = options.framework ?? DEFAULT_FRAMEWORK
  const required = options.required ?? 'spec'
  const { component, props } = written
  const faults: MemberFault[] = []

  if (known === null) {
    const parts = partsOfOwner(component, index.components, platform, framework)
    const near = parts === null ? nearestMembers(index, component) : []
    faults.push({
      prop: null,
      kind: 'member',
      message: `no component called \`${component}\`` + (parts ?? didYouMean(near)),
      offers: near.map((member) => ({ member })),
    })
    return faults
  }

  const absent = partFault(component, known, platform, framework)
  if (absent !== null) faults.push({ prop: null, kind: 'member', message: absent, offers: [] })

  /*
   * The prop check is the style law. `className`, `style` and `css` are
   * absent from every governed component's public surface by design, so
   * they fail here as "no such prop", the same fault a typo gets. Nothing
   * offers a prop in their place: the red rules say what a style is instead.
   */
  for (const name of Object.keys(props)) {
    if (known.props.has(name)) continue
    const near = suggestProp(name, known.props, platform)
    faults.push({
      prop: name,
      kind: 'prop',
      message: `\`${component}\` has no prop \`${name}\`${near.text}`,
      offers: near.props.map((prop) => ({ member: component, prop })),
    })
  }

  /*
   * The value check. Checking names alone accepts `label: 42` and
   * `size: "xxl"`, and an agent's most likely mistake is a value, not a
   * name. The registry's printed types decide, and only what they can decide
   * is checked. Literal unions and scalar primitives fault on a mismatch. A
   * type with a member that cannot be checked (`ReactNode`, functions,
   * object shapes) accepts the value, because a validator that guesses is
   * worse than one that abstains.
   */
  const refused = new Set<string>()
  for (const [name, value] of Object.entries(props)) {
    const declared = known.types.get(name)
    if (!declared) continue
    const fault = valueFault(declared.type, value as SpecValue)
    if (fault === null) continue
    refused.add(name)
    const lacked =
      typeof value === 'string' && known.part === undefined
        ? known.component?.platforms[platform].lacks?.[name]?.[value]
        : undefined
    if (lacked !== undefined) {
      faults.push({
        prop: name,
        kind: 'value',
        message: `\`${component}\` prop \`${name}\` cannot be ${fault} on ${platform} — ${lacked}`,
        offers: [],
      })
      continue
    }
    if (typeof value === 'string' && isRoleUnion(index, declared.type)) {
      const icon =
        options.brandIcons === true && BRAND_ICON_NAME.test(value) ? null : iconFault(index, value)
      if (icon !== null) faults.push({ prop: name, ...icon })
      continue
    }
    const wanted = wantedValues(declared.type, value)
    faults.push({
      prop: name,
      kind: 'value',
      message: `\`${component}\` prop \`${name}\` ${wanted.text}, got ${fault}${wanted.near}`,
      offers: wanted.offers.map((offered) => ({ member: component, prop: name, value: offered })),
    })
  }

  // A required prop the emitter cannot default breaks the screen at emit
  // time, and one code leaves out does not compile. Both are reported here.
  for (const [name, declared] of known.types) {
    if (declared.optional || !written.complete || name in props) continue
    if (name === 'children' && (required !== 'all' || written.children)) continue
    if (required === 'data' && (isActionType(declared.type) || takesNodeType(declared.type))) {
      continue
    }
    faults.push({
      prop: null,
      kind: 'required',
      message: `\`${component}\` is missing its required prop \`${name}\``,
      offers: [{ member: component, prop: name }],
    })
  }

  // The grid is the member's. A part has no variant × tone cell of its own.
  if (known.component && known.part === undefined) {
    faults.push(...checkGrid(known.component, props, refused))
    // A spread may hold the other prop of a pair, as it may hold a required one.
    if (written.complete) faults.push(...checkPairs(component, props))
  }
  // An icon role in a prop whose printed type does not list the roles.
  const iconType = known.types.get('icon')?.type
  const brand = options.brandIcons === true && BRAND_ICON_NAME.test(String(props['icon']))
  if (
    typeof props['icon'] === 'string' &&
    iconType !== undefined &&
    !readableType(iconType) &&
    !brand
  ) {
    const fault = iconFault(index, props['icon'])
    if (fault !== null) faults.push({ prop: 'icon', ...fault })
  }
  if (written.children && !known.props.has('children')) {
    faults.push({
      prop: null,
      kind: 'required',
      message: `\`${component}\` takes no children`,
      offers: [],
    })
  }
  return faults
}

/* -------------------------------------------------------------------------- */
/* Bindings against printed types                                             */
/* -------------------------------------------------------------------------- */

/**
 * The parts of a printed type the checks can read, without `undefined` and
 * `null`, or `null` when a part cannot be read: a function, an object shape,
 * a named type. Nullability is left to the compiler, which knows whether the
 * prop is optional.
 */
function readableParts(printed: string): string[] | null {
  if (/[(){}=>[\]<]/.test(printed)) return null
  const parts = printed
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part !== '' && part !== 'undefined' && part !== 'null')
  return parts.length > 0 && parts.every(partIsCheckable) ? parts.map(unquoted) : null
}

/** Whether every part of a printed type is one the checks can read. */
const readableType = (printed: string): boolean => readableParts(printed) !== null

/** `'a'` and `"a"` alike: a string literal is compared by its text. */
const unquoted = (part: string): string => part.replace(/^'(.*)'$/, '"$1"')

const isStringLiteral = (part: string): boolean => /^".*"$/.test(part)
const isNumberLiteral = (part: string): boolean => /^-?\d+(\.\d+)?$/.test(part)

/** Whether a value of one readable part is always a value of the other type, as the compiler judges it. */
function assignable(part: string, to: readonly string[]): boolean {
  if (to.includes(part)) return true
  if (part === 'true' || part === 'false') return to.includes('boolean')
  if (part === 'boolean') return to.includes('true') && to.includes('false')
  if (isStringLiteral(part)) return to.includes('string')
  if (isNumberLiteral(part)) {
    return (
      to.includes('number') ||
      to.some((other) => isNumberLiteral(other) && Number(other) === Number(part))
    )
  }
  return false
}

/**
 * Why an input of one type cannot be bound to a prop of another, or `null`.
 * Three cases are read: two readable types the compiler would refuse to
 * assign; an action bound to a prop that holds data; and data of a readable
 * or list type bound to an event. `typesOnly` reads the first alone. Anything
 * else is left to the compiler.
 */
function bindingFault(
  component: string,
  prop: string,
  declared: string,
  input: string,
  type: string,
  typesOnly: boolean,
): string | null {
  const action = isActionType(type)
  if (isActionType(declared)) {
    if (typesOnly || action || !(readableType(type) || isListType(type))) return null
    return (
      `\`${component}\` prop \`${prop}\` is an event, and \`${input}\` is \`${abbreviated(type)}\`, ` +
      'not a function — bind an action input (`() => void`) to it'
    )
  }
  const wants = readableParts(declared)
  if (wants === null || (typesOnly && action)) return null
  if (action) {
    // The run-time walk says this of a callback input in the same words
    // (`unreceivedCallback` in `@polymorph/screen`), and its check test holds
    // the two equal, so a host hears one fault whichever reports it.
    return (
      `\`${input}\` is a callback input, and no callback receives it here: a member would hand it ` +
      'on as text or data, or call it while it draws — bind it to a prop or a field whose type is a ' +
      'function'
    )
  }
  const given = readableParts(type)
  if (given === null || given.every((part) => assignable(part, wants))) return null
  return (
    `\`${component}\` prop \`${prop}\` wants \`${declared}\`, and \`${input}\` is ` +
    `\`${abbreviated(type)}\`, which it does not take — give \`${input}\` the prop's type, ` +
    'or bind an input that has it'
  )
}

/* -------------------------------------------------------------------------- */
/* Cards do not nest                                                          */
/* -------------------------------------------------------------------------- */

const CARD = 'Card'

/** What the content of an element sits on, for its props and for its children. */
interface Within {
  props: string | null
  children: string | null
}

/**
 * The surface an element's content sits on (`card.md`): a Card's own, and a
 * ListPage's body panel, which is drawn in Card's surface recipe unless its
 * `body` is `bare`. A member of the overlays tier draws its content apart
 * (a dialog in a portal), and content whose surface the check cannot know
 * (`body` bound to an input) is on none, so nothing in either is reported.
 */
function surfaceWithin(element: SpecElement, known: Surface | null, outer: string | null): Within {
  if (element.component === CARD) return { props: 'a Card', children: 'a Card' }
  if (known?.component?.tier === 'overlays') return { props: null, children: null }
  if (element.component === 'ListPage') {
    const body = element.props?.['body']
    const panel = body === undefined || body === 'panel'
    return {
      props: outer,
      children: panel ? 'a ListPage’s body panel' : body === 'bare' ? outer : null,
    }
  }
  return { props: outer, children: outer }
}

function nestedCard(surface: string): string {
  return (
    `a Card inside ${surface} — cards do not nest (\`card.md\`): group inside a Card with a ` +
    'Stack' +
    (surface.startsWith('a ListPage')
      ? ', or give the ListPage `"body": "bare"` so the Cards sit on the page'
      : ', or make the inner region its own section of the screen')
  )
}

/* -------------------------------------------------------------------------- */
/* Values against printed types                                               */
/* -------------------------------------------------------------------------- */

/** How many values a fault prints whole. Gap's eleven steps are printed; the icon roles are not. */
const PRINTED_VALUES = 12

/** The fewest literals a union of icon roles has: more than any closed set of variants. */
const ROLE_UNION = 20

/** Whether a printed type is the icon roles' union, whose fault names roles rather than printing them. */
function isRoleUnion(index: VocabularyIndex, printed: string): boolean {
  const literals = (readableParts(printed) ?? []).filter(isStringLiteral)
  return (
    literals.length >= ROLE_UNION && literals.every((part) => index.roles.has(part.slice(1, -1)))
  )
}

/**
 * What a prop wants, as a fault says it, and the values nearest the one given.
 * A short union is printed whole, and a long one by its first values and its
 * count, so a fault stays a line. The values nearest a string are offered
 * after it.
 */
function wantedValues(
  printed: string,
  value: unknown,
): { text: string; near: string; offers: string[] } {
  const parts = readableParts(printed)
  const literals = parts?.filter(isStringLiteral).map((part) => part.slice(1, -1)) ?? []
  const offers =
    typeof value === 'string' && literals.length > 0
      ? nearestNames(value, literals, 'values', 3)
      : []
  const near = didYouMean(offers.map((offer) => JSON.stringify(offer)))
  if (parts === null || parts.length <= PRINTED_VALUES)
    return { text: `wants \`${printed}\``, near, offers }
  const first = parts.slice(0, 6).map((part) => `\`${part}\``)
  return { text: `wants one of its ${parts.length} values (${first.join(', ')}, …)`, near, offers }
}

/**
 * `null` when the value satisfies the printed type, or when the type is beyond
 * what a JSON validator can check. Otherwise the value, printed for the fault.
 *
 * Checkable parts: `string`/`number`/`boolean`, `null`, `true`/`false`, quoted
 * and numeric literals, and arrays of any of those. A structural print (parens,
 * braces, an arrow) or an unrecognised name (`ReactNode`) makes the whole union
 * uncheckable, so the value passes. Bindings, `$object`s and nested elements are
 * runtime shapes and pass through unchecked.
 *
 * **`null` is a value, not an absence.** If it were treated as a non-array
 * object, it would take the uncheckable-structure exit before the printed type
 * was consulted. Then `label: null` would validate against `string` on every
 * component in the vocabulary, and the emitted screen would render a Button
 * with no name. It is a scalar like any other, and it matches exactly one part:
 * `null`. `undefined` stays filtered out, because absence is the optional
 * flag's concern and the required-prop check above handles it. An explicit
 * `null` in a JSON document is something the author wrote.
 */
function valueFault(printed: string, value: unknown): string | null {
  const scalar =
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  if (!scalar) {
    if (!Array.isArray(value)) return null
    if (!value.every((item) => ['string', 'number', 'boolean'].includes(typeof item))) return null
  }
  if (/[(){}=>]/.test(printed)) return null

  const parts = printed
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part !== '' && part !== 'undefined')

  let checkable = 0
  for (const part of parts) {
    const arrayForm = /^(readonly\s+)?(.+)\[\]$/.exec(part)
    const element = arrayForm ? (arrayForm[2] as string) : null
    if (element !== null) {
      if (!partIsCheckable(element)) return null
      checkable += 1
      if (Array.isArray(value) && value.every((item) => scalarMatches(element, item))) return null
      continue
    }
    if (!partIsCheckable(part)) return null
    checkable += 1
    if (!Array.isArray(value) && scalarMatches(part, value)) {
      return null
    }
  }

  return checkable === 0 ? null : JSON.stringify(value)
}

function partIsCheckable(part: string): boolean {
  // `null` must be checkable. Otherwise a printed `string | null` could not check
  // its second part and would skip the *whole* union, which would open a wider
  // gap: `value: 42` on a nullable prop would pass.
  if (['string', 'number', 'boolean', 'null', 'true', 'false'].includes(part)) return true
  if (/^["'].*["']$/.test(part)) return true
  if (/^-?\d+(\.\d+)?$/.test(part)) return true
  return false
}

function scalarMatches(part: string, value: unknown): boolean {
  if (part === 'string') return typeof value === 'string'
  if (part === 'number') return typeof value === 'number'
  if (part === 'boolean') return typeof value === 'boolean'
  if (part === 'null') return value === null
  if (part === 'true') return value === true
  if (part === 'false') return value === false
  const quoted = /^["'](.*)["']$/.exec(part)
  if (quoted) return value === quoted[1]
  if (/^-?\d+(\.\d+)?$/.test(part)) return value === Number(part)
  return false
}

/* -------------------------------------------------------------------------- */
/* The grid                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Props a member reads only together. Image's `width` and `height` give the
 * picture's ratio as a pair, and one without the other is ignored on every
 * platform (`image.md`), so a spec that gives one would draw a picture at a
 * size its author did not ask for.
 */
const READ_TOGETHER: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  Image: [['width', 'height']],
}

function checkPairs(component: string, props: Readonly<Record<string, unknown>>): MemberFault[] {
  return (READ_TOGETHER[component] ?? []).flatMap(([one, other]): MemberFault[] => {
    const given = [one, other].filter((name) => name in props)
    const [alone] = given
    if (given.length !== 1 || alone === undefined) return []
    const missing = alone === one ? other : one
    return [
      {
        prop: alone,
        kind: 'required',
        message:
          `\`${component}\` reads \`${one}\` and \`${other}\` together and ignores one alone — ` +
          `give \`${missing}\` too, or neither`,
        offers: [{ member: component, prop: missing }],
      },
    ]
  })
}

/* -------------------------------------------------------------------------- */

/**
 * The lawful cells, checked as data.
 *
 * A grid maps each variant to the tones lawful with it. Button has no neutral
 * *filled* cell, and at a call site that is a type error, not an ugly button. A
 * spec is not typechecked when it is written, so the same law is checked here.
 * This check is a main reason to validate a spec before emitting it, because
 * `variant: "solid", tone: "neutral"` is exactly the plausible combination an
 * agent invents. The fault names both ways out: the tones the variant takes,
 * and the variants that draw the tone.
 *
 * A prop whose value the value check already refused is not read again, so a
 * variant the type does not hold is one fault, not two.
 */
function checkGrid(
  component: SpecMember,
  props: Readonly<Record<string, unknown>>,
  refused: ReadonlySet<string>,
): MemberFault[] {
  const grid = component.grid
  if (!grid) return []

  const variant = props['variant']
  const tone = props['tone']
  if (typeof variant !== 'string' || refused.has('variant')) return []

  const tones = grid[variant]
  if (tones === undefined) {
    const near = nearestNames(variant, Object.keys(grid), 'values', 2)
    return [
      {
        prop: 'variant',
        kind: 'value',
        message: `\`${component.name}\` has no variant \`${variant}\` — it has ${Object.keys(grid).join(', ')}`,
        offers: near.map((value) => ({ member: component.name, prop: 'variant', value })),
      },
    ]
  }

  if (typeof tone !== 'string' || refused.has('tone') || tones.includes(tone)) return []
  const drawing = Object.entries(grid)
    .filter(([, lawful]) => lawful.includes(tone))
    .map(([name]) => name)
  return [
    {
      prop: 'tone',
      kind: 'value',
      message:
        `\`${component.name}\` has no \`${variant}\` × \`${tone}\` cell — ${variant} takes ${tones.join(', ')}` +
        (drawing.length === 0
          ? ''
          : `; ${drawing.join(', ')} ${drawing.length === 1 ? 'takes' : 'take'} ${tone}`),
      offers: [
        ...tones.map((value) => ({ member: component.name, prop: 'tone', value })),
        ...drawing.map((value) => ({ member: component.name, prop: 'variant', value })),
      ],
    },
  ]
}

/**
 * Icon roles, checked against the closed enum.
 *
 * This case is why the enum exists: *the closed role vocabulary kills a top
 * agent failure mode — hallucinated icon names become type errors*. In TSX they
 * are. In a spec they would be unchecked strings, and the screen would render
 * with a missing glyph. So the check must exist here too, or the guarantee
 * stops at the language boundary.
 *
 * A prop whose printed type is the role union gets this fault in place of the
 * value fault, which would print every role. A structured prop's `icon` gets it
 * too: `emptyState` holds a role as a string in an object.
 */
function iconFault(index: VocabularyIndex, icon: string): Omit<MemberFault, 'prop'> | null {
  if (index.roles.has(icon)) return null
  const near = nearestNames(icon, index.roles, 'icons', 3)
  return {
    kind: 'value',
    message:
      `\`${icon}\` is not an icon role — the set is closed` +
      (near.length === 0 ? '; the card lists every role' : `, did you mean ${quotedList(near)}?`),
    offers: near.map((value) => ({ prop: 'icon', value })),
  }
}

/* -------------------------------------------------------------------------- */
/* The usage rules                                                            */
/* -------------------------------------------------------------------------- */

/** A prop's value as the usage rules read it: text, absent, or computed (a binding, an element). */
const writtenOf = (value: SpecValue | undefined): Written =>
  value === undefined ? undefined : typeof value === 'string' ? value : null

/** One dialog or section, with the paths of the main Buttons it holds, in document order. */
interface UsageScope {
  readonly name: string
  readonly scope: ActionScope
  /**
   * Each main Button's path, with the branches of the `$when`s between it and the scope, and the
   * states it shows in (`null` for every state).
   */
  readonly buttons: { at: string; branches: Branches; states: readonly string[] | null }[]
  /** The main Buttons an `$each` draws once for each item, which are more than one by themselves. */
  readonly repeated: Set<string>
}

/** A scheme, as a URL parser reads one at the start of an address. */
const ADDRESS_SCHEME = /^ *([a-zA-Z][a-zA-Z0-9+.-]*):/

/**
 * Why a written address may not be emitted, or `null`. A spec is often written by a model, and
 * an address it writes is followed by whoever opens the screen, so a scheme that runs code or
 * shows content the application did not write (`javascript:`, `data:`, `blob:`) is refused when
 * the spec is checked, as a screen drawn at run time refuses it (`@polymorph/screen`). A control
 * character is refused too, because a browser removes one from inside an address, so
 * `java\tscript:` is followed as `javascript:`. Paths and bare names are the application's own
 * to write and are left alone here. A list of picture files (`srcSet`) is not read.
 */
function addressSchemeFault(key: string, written: unknown): string | null {
  if (key === 'srcSet' || !ADDRESS_KEYS.has(key) || typeof written !== 'string') return null
  const lawful = ADDRESS_SCHEMES.map((scheme) => `\`${scheme}\``).join(', ')
  for (let at = 0; at < written.length; at += 1) {
    const code = written.charCodeAt(at)
    if (code <= 0x1f || code === 0x7f) {
      return (
        `\`${key}\` holds a control character, which hides what the address names — write the ` +
        `address plainly: a path from \`/\`, or one of ${lawful}`
      )
    }
  }
  const scheme = ADDRESS_SCHEME.exec(written)?.[1]?.toLowerCase()
  if (scheme === undefined || ADDRESS_SCHEMES.includes(`${scheme}:`)) return null
  return (
    `\`${key}\` names the scheme \`${scheme}:\`, which a screen may not link to or load — ` +
    `write a path from \`/\`, or an address that names one of ${lawful}; an action that runs ` +
    'code is an event the screen declares, not a link'
  )
}

/**
 * The usage rules a screen is held to, as the red rules hold application code
 * to them (`one-main-button`, `danger-last`, `trailing-icon`), from the same
 * definitions (`@polymorph/rules/usage`):
 *
 * - One main Button (`solid`, `accent`, Button's defaults) in a dialog or a
 *   section. A Dialog's or a Popover's `trigger` stays on the page, so it is
 *   counted outside. Props are read before children, as the rule reads a
 *   member's props before its content, so a Dialog's `footer` keeps its main
 *   action. Two main Buttons in two branches of one `$when` never render
 *   together, as two branches of one conditional do not for the rule, and a
 *   main Button an `$each` draws is drawn for each item, so more than one.
 * - Within one group of Buttons placed together, a danger Button comes last,
 *   and one in a group of its own may come first (`DANGER_ORDER`). A group is
 *   one list, an element's children or a prop that holds several, up to a
 *   `Separator`.
 * - A trailing icon is one of the roles the vocabulary lists in `icons.trailing`.
 *
 * A value bound to an input is computed, and none of them reads it. A
 * `Bespoke` zone lifts them inside it, as it lifts the rules.
 */
function checkUsage(
  root: SpecElement,
  trailing: readonly string[] | undefined,
  faults: SpecFault[],
): void {
  const scopes: UsageScope[] = []

  /**
   * A list of siblings, divided into its groups at each `Separator`: in a group, a danger
   * Button before a Button that is surely not one. A Button an element wraps apart from the
   * others is in that element's list, a group of its own.
   */
  const row = (items: readonly SpecValue[], path: string): void => {
    const indexed = items.map((item, index) => ({ item, at: `${path}[${index}]` }))
    const divider = ({ item }: { item: SpecValue }) =>
      isElement(item) && item.component === GROUP_DIVIDER
    for (const group of groupsOf(indexed, divider)) {
      const places = group.flatMap(({ item, at }) =>
        isElement(item) && item.component === BUTTON
          ? [{ tone: writtenOf(item.props?.['tone']), at }]
          : [],
      )
      for (const index of dangerBeforeOthers(places.map(({ tone }) => [tone]))) {
        faults.push({
          path: places[index]?.at ?? path,
          message:
            'a danger Button before another Button in its group — the destructive one comes ' +
            'last, so the safe one is met first; move it last, or into a group of its own',
        })
      }
    }
  }

  /** The states shown both by an element's `states` and by those of the elements around it. */
  type Shown = readonly string[] | null

  const value = (
    written: SpecValue,
    path: string,
    scope: UsageScope | null,
    branches: Branches,
    shown: Shown,
  ): void => {
    if (Array.isArray(written)) {
      row(written, path)
      written.forEach((item, index) => value(item, `${path}[${index}]`, scope, branches, shown))
    } else if (isObjectValue(written)) {
      for (const [key, field] of Object.entries(written.$object)) {
        const why = addressSchemeFault(key, field)
        if (why !== null) faults.push({ path: `${path}.${key}`, message: why })
        value(field, `${path}.${key}`, scope, branches, shown)
      }
    } else if (isEach(written)) {
      // The element is drawn once for each item, so a main Button it holds outside a scope of
      // its own is drawn as many times in the scope around it.
      const before = scope?.buttons.length ?? 0
      element(written.element, `${path}.element`, scope, branches, shown)
      for (const { at } of scope?.buttons.slice(before) ?? []) scope?.repeated.add(at)
    } else if (isWhen(written)) {
      // One branch is drawn, so two main Buttons in two branches of one `$when` are alternatives,
      // as two branches of one conditional are to the rule.
      branchesOf(written).forEach(([key, branch], index) =>
        value(branch, `${path}.${key}`, scope, [...branches, [written, index]], shown),
      )
    } else if (isElement(written)) {
      element(written, path, scope, branches, shown)
    }
  }

  const element = (
    written: SpecElement,
    path: string,
    scope: UsageScope | null,
    branches: Branches,
    around: Shown,
  ): void => {
    if (written.component === 'Bespoke') return
    // Two main Buttons shown in no state in common never render together.
    const own = written.states
    const shown =
      own === undefined ? around : around === null ? own : around.filter((id) => own.includes(id))
    const props = written.props ?? {}
    if (written.component === BUTTON) {
      const main = isMainButton(writtenOf(props['variant']), writtenOf(props['tone']))
      if (main === true && scope !== null) scope.buttons.push({ at: path, branches, states: shown })
      const role = props['trailingIcon']
      if (trailing !== undefined && typeof role === 'string' && !isTrailingRole(role, trailing)) {
        faults.push({
          path: `${path}.props.trailingIcon`,
          message:
            `\`${role}\` does not trail its text — an icon leads its text, and only ` +
            `${listed(trailing.map((name) => `\`${name}\``))} trail it; ` +
            (props['icon'] === undefined
              ? `make it \`"icon": "${role}"\``
              : `drop it, or make it \`"icon": "${role}"\` in place of the other`),
        })
      }
    }
    const opened = actionScope(written.component)
    const inner: UsageScope | null =
      opened === null
        ? scope
        : { name: opened.name, scope: opened.scope, buttons: [], repeated: new Set() }
    if (opened !== null && inner !== null) scopes.push(inner)
    // A scope opened here holds its Buttons apart: the branches outside it decide nothing in it.
    const within = opened === null ? branches : []
    for (const [name, held] of Object.entries(props)) {
      const why = addressSchemeFault(name, held)
      if (why !== null) faults.push({ path: `${path}.props.${name}`, message: why })
      const outside = opened !== null && opened.scope.outside.includes(name)
      value(
        held,
        `${path}.props.${name}`,
        outside ? scope : inner,
        outside ? branches : within,
        shown,
      )
    }
    if (written.children !== undefined) {
      value(written.children, `${path}.children`, inner, within, shown)
    }
  }

  element(root, '$.root', null, [], null)

  for (const scope of scopes) {
    for (const at of scope.repeated) {
      faults.push({
        path: at,
        message:
          `a main Button inside an \`$each\` is drawn once for each item, so this ` +
          `\`${scope.name}\` holds more than one — a ${scope.scope.kind} has one solid accent ` +
          'Button; make this one `"variant": "outline", "tone": "neutral"`, or give each item a ' +
          'section of its own (a `Card`)',
      })
    }
    const counted = scope.buttons.filter(({ at }) => !scope.repeated.has(at))
    for (const index of extraMainButtons(counted)) {
      faults.push({
        path: counted[index]?.at ?? '$.root',
        message:
          `a second main Button in this \`${scope.name}\` — a ${scope.scope.kind} has one solid ` +
          'accent Button, which marks its next step; make this one ' +
          '`"variant": "outline", "tone": "neutral"`',
      })
    }
  }
}

/**
 * The main Buttons of one scope that are one too many, by their index in document order: each one
 * that renders beside a main Button before it. Two render together unless they are branches of
 * one `$when` (`areAlternatives`) or show in no state in common.
 */
function extraMainButtons(
  buttons: readonly { branches: Branches; states: readonly string[] | null }[],
): number[] {
  const meet = (a: readonly string[] | null, b: readonly string[] | null) =>
    a === null || b === null || a.some((id) => b.includes(id))
  return buttons.flatMap((button, index) =>
    buttons
      .slice(0, index)
      .some(
        (earlier) =>
          !areAlternatives(earlier.branches, button.branches) &&
          meet(earlier.states, button.states),
      )
      ? [index]
      : [],
  )
}

/* -------------------------------------------------------------------------- */
/* The ladder                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Declared exceptions, checked in both directions.
 *
 * An *undeclared* exception is the fault the exception ladder cares about. A
 * scope, bespoke zone or patch without a written reason is invisible deviation,
 * which the ladder exists to prevent. The reverse is also a fault. An
 * `exception` on a node that takes none makes the inventory overstate how far a
 * codebase has climbed, and an inventory nobody trusts is not read.
 */
function checkException(
  element: SpecElement,
  known: Surface | null,
  path: string,
  faults: SpecFault[],
): void {
  const needed = known?.primitive?.rung ?? (element.props?.[PATCH_PROP] !== undefined ? 3 : null)
  const declared = element.exception

  if (declared === undefined) {
    if (needed !== null) {
      faults.push({
        path,
        message:
          `\`${element.component}\` is a rung-${needed} exception and is not declared — add ` +
          `"exception": { "rung": ${needed}, "because": "…" }`,
      })
    }
    return
  }

  if (needed === null) {
    faults.push({
      path: `${path}.exception`,
      message: `\`${element.component}\` takes no exception — nothing here deviates from the vocabulary; remove \`exception\``,
    })
    return
  }

  if (!SPEC_RUNGS.includes(declared.rung)) {
    faults.push({
      path: `${path}.exception.rung`,
      message: `rung ${declared.rung} is not something a screen can declare — ${SPEC_RUNGS.join(', ')} are`,
    })
  } else if (declared.rung !== needed) {
    faults.push({
      path: `${path}.exception.rung`,
      message: `\`${element.component}\` is rung ${needed}, declared as rung ${declared.rung} — declare \`"rung": ${needed}\``,
    })
  }

  // A reason that says nothing is effectively an undeclared exception. The
  // threshold is deliberately low but above zero.
  if (declared.because.trim().split(/\s+/).length < 4) {
    faults.push({
      path: `${path}.exception.because`,
      message: 'say why the vocabulary was not enough — this is read by whoever finds it later',
    })
  }
}

/* -------------------------------------------------------------------------- */
/* Corrections                                                                */
/* -------------------------------------------------------------------------- */

/** `` `a`, `b`, `c` ``: names offered as code, in the words every correction uses. */
const quotedList = (names: readonly string[]): string =>
  names.map((name) => `\`${name}\``).join(', ')

/** ` — did you mean `a`, `b`?`, or nothing when there is nothing near. */
const didYouMean = (names: readonly string[]): string =>
  names.length === 0 ? '' : ` — did you mean ${quotedList(names)}?`

/**
 * The members nearest a name the vocabulary lacks. An agent told "no" with no
 * alternative builds its own, and a home-built component is invisible
 * deviation.
 *
 * The name is looked up as `near.ts` looks up any name: spelled another way,
 * in the alias table, contained, a few edits away. Then the purposes are
 * searched, because an industry term (`Modal`) is often the word a purpose
 * opens with (Dialog's is "Modal interruption").
 */
function nearestMembers(index: VocabularyIndex, name: string): string[] {
  const named = nearestNames(
    name,
    [...index.components.keys(), ...index.primitives.keys()],
    'members',
    3,
  )
  const lowered = name.toLowerCase()
  const byPurpose =
    lowered.length < SUGGESTION_FLOOR
      ? []
      : index.registry.components
          .filter((component) => component.purpose.toLowerCase().includes(lowered))
          .map((component) => component.name)
  return [...new Set([...named, ...byPurpose])].slice(0, 3)
}

/**
 * Long enough that `as` is not offered as a correction for `className`, which is
 * what an unbounded substring match does: "classname" contains "as".
 */
const SUGGESTION_FLOOR = 4

/** The props nearest one a member lacks, and the words that offer them. */
function suggestProp(
  name: string,
  props: ReadonlySet<string>,
  platform: Platform,
): { text: string; props: string[] } {
  // A spec names a prop as the web does, and a native platform camelCases a hyphenated one
  // (`aria-label` is `ariaLabel` in Swift and Kotlin), so the camelCased name is the web's.
  const hyphenated = [...props].find((prop) => prop.includes('-') && camelOf(prop) === name)
  if (hyphenated !== undefined) {
    return {
      text:
        ` — a spec names a prop as the web does, \`${hyphenated}\`, which ` +
        (isNativePlatform(platform)
          ? `the ${LANGUAGE[platform]} screen writes as \`${name}\``
          : `Swift and Kotlin write as \`${name}\``) +
        `; write \`"${hyphenated}"\``,
      props: [hyphenated],
    }
  }
  // A style is no misspelt prop. The red rules say what to write instead.
  if (STYLE_PROPS.has(name)) return { text: '', props: [] }
  // No member takes a margin, and no prop is near one: the space is the parent's.
  if (MARGIN.test(name)) return { text: MARGIN_ANSWER, props: [] }
  const near = nearestNames(name, props, 'props', 2)
  return { text: didYouMean(near), props: near }
}

/** A margin as another system names it: `margin`, `marginTop`, `m`, `mx`, `mt`. */
const MARGIN = /^(?:margin(?:[A-Z-]\w*)?|m[xytblrse]?)$/

const MARGIN_ANSWER =
  ' — a member sets no space around itself: the space between members is the `gap` of the ' +
  '`Stack`, `Inline` or `Grid` that holds them'

/** `aria-label` → `ariaLabel`: a hyphenated prop as Swift and Kotlin name it. */
const camelOf = (name: string): string =>
  name.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())
