import { kebab, type Project } from '@polymorph/project'

/**
 * A screen's name as a designer reads it, and as code writes it.
 *
 * A screen spec has one name, in PascalCase (`SignIn`), which the emitters write as the
 * component's name and `screenFile` writes as the file's. Studio shows it as words in sentence
 * case ("Sign in") and writes the words a designer types back as PascalCase. The words are
 * derived from the name, not kept beside it, so the name in Studio and the name in code cannot
 * drift apart, and a project's format gains no field.
 */

/**
 * The words of a screen's code name, in sentence case: `SignIn` is "Sign in", `OTPSetup` is
 * "OTP setup" and `Step2Details` is "Step 2 details". A run of capitals stays as written.
 */
export function screenTitle(name: string): string {
  const words = name
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/([0-9])([A-Za-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
  return words
    .map((word, index) => {
      const acronym = word.length > 1 && word === word.toUpperCase() && /[A-Z]/.test(word)
      if (acronym) return word
      if (index === 0) return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      return word.toLowerCase()
    })
    .join(' ')
}

/**
 * A member's name as a designer reads it: `DataTable` is "Data table", and a part is named without
 * its owner, which the layers show above it, so `AppShell.NavItem` is "Nav item". The name code
 * writes is shown beside it in the inspector, for the person who builds the screen.
 */
export function memberWords(member: string): string {
  return screenTitle(member.split('.').at(-1) ?? member)
}

/**
 * The code name a designer's words make: each word with a capital first letter, run together.
 * "Sign in" is `SignIn`, "OTP setup" is `OTPSetup`. Accents are dropped, and anything that is
 * neither a letter nor a digit parts two words.
 */
export function codeName(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('')
}

/**
 * Why these words cannot name the screen `id`, or `null` when they can: the code name starts
 * with a letter, and no other screen of the project has a name that is written to the same file.
 */
export function titleFault(title: string, project: Project, id: string): string | null {
  const code = codeName(title)
  if (code === '') return 'Give the screen a name.'
  if (!/^[A-Z]/.test(code)) return 'Start the name with a letter.'
  const taken = Object.values(project.screens).find(
    (screen) => screen.id !== id && kebab(screen.name) === kebab(code),
  )
  if (taken !== undefined) return `Another screen is called “${screenTitle(taken.name)}”.`
  return null
}
