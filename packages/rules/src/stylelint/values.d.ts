export interface RawValue {
  text: string
  reason: string
  index: number
}

export declare const STRUCTURAL_LITERALS: ReadonlySet<string>
/** The CSS system colours' keywords, lowercased: lawful only under forced colours. */
export declare const SYSTEM_COLORS: ReadonlySet<string>
export declare function isGovernedProperty(property: string): boolean
export declare function findRawValues(
  value: string,
  property: string,
  where?: { forcedColors?: boolean },
): RawValue[]
