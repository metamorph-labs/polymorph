import type { ScreenVocabulary, TableDataType, TableMember, TablePrimitive } from './members'
import { CATALOGUE } from './vocabulary-catalogue.gen'

/** Replace catalogue entries with the complete entries a host selected. */
function selected<T extends TableMember | TablePrimitive>(
  catalogue: readonly T[],
  fragments: readonly ScreenVocabulary[],
  read: (fragment: ScreenVocabulary) => readonly T[],
): T[] {
  const complete = new Map(
    fragments.flatMap((fragment) => read(fragment).map((entry) => [entry.name, entry])),
  )
  return catalogue.map((entry) => complete.get(entry.name) ?? entry)
}

/** Keep one named data type when several selected members reach it. */
function dataTypes(fragments: readonly ScreenVocabulary[]): TableDataType[] {
  const found = new Map<string, TableDataType>()
  for (const fragment of fragments) {
    for (const type of fragment.dataTypes ?? []) found.set(type.name, type)
  }
  return [...found.values()]
}

/**
 * A vocabulary containing complete metadata only for selected members.
 *
 * The shared catalogue keeps every member's identity and framework status, so
 * a document still distinguishes an unknown name from a known member the host
 * did not admit. Selected fragments replace those small catalogue entries and
 * bring only the named data types their props can reach.
 */
export function selectVocabulary(fragments: readonly ScreenVocabulary[]): ScreenVocabulary {
  for (const fragment of fragments) {
    if (fragment.version !== CATALOGUE.version) {
      throw new Error(
        `cannot combine Polymorph screen vocabularies ${CATALOGUE.version} and ${fragment.version}`,
      )
    }
  }
  return {
    ...CATALOGUE,
    selective: true,
    components: selected(CATALOGUE.components, fragments, (fragment) => fragment.components),
    exceptions: {
      primitives: selected(
        CATALOGUE.exceptions.primitives,
        fragments,
        (fragment) => fragment.exceptions.primitives,
      ),
    },
    dataTypes: dataTypes(fragments),
  }
}
