import { describe, expect, it } from 'vitest'

import {
  CODE_LANGUAGES,
  codeLanguage,
  codeLines,
  codeTokens,
  loadCodeLanguage,
  type CodeToken,
} from './src/syntax'

/**
 * The syntax highlighter (`@polymorph/engine/syntax`): which names mean which
 * language, what each kind of token is, and that the runs always join back
 * into the code. It lives at the package root, not in `src/`, because
 * `src/**` is the engine's browser project and nothing here reads a document.
 */

/** The runs as one string, each run of a kind in brackets with its kind. */
const spell = (runs: readonly CodeToken[] | undefined): string =>
  (runs ?? []).map((run) => (run.kind ? `[${run.kind}:${run.text}]` : run.text)).join('')

/** The texts drawn as one kind. */
const ofKind = (runs: readonly CodeToken[] | undefined, kind: string): string[] =>
  (runs ?? []).filter((run) => run.kind === kind).map((run) => run.text)

describe('a language name', () => {
  it('is read case-blind, by its first word, with or without a class prefix', () => {
    expect(codeLanguage('TypeScript')).toBe('typescript')
    expect(codeLanguage('ts title="a.ts"')).toBe('typescript')
    expect(codeLanguage('language-py')).toBe('python')
    expect(codeLanguage('  yml ')).toBe('yaml')
  })

  it('maps the names code is written as to one language each', () => {
    expect(codeLanguage('sh')).toBe('bash')
    expect(codeLanguage('html')).toBe('markup')
    expect(codeLanguage('dockerfile')).toBe('docker')
    expect(codeLanguage('c++')).toBe('cpp')
  })

  it('is no language when it names none the members highlight', () => {
    expect(codeLanguage(undefined)).toBeUndefined()
    expect(codeLanguage('')).toBeUndefined()
    expect(codeLanguage('text')).toBeUndefined()
    expect(codeLanguage('brainfuck')).toBeUndefined()
  })
})

describe('loading', () => {
  it('resolves false for a language no member highlights, and draws it plain', async () => {
    await expect(loadCodeLanguage('cobol')).resolves.toBe(false)
    expect(codeTokens('MOVE A TO B', 'cobol')).toBeUndefined()
  })

  it('draws nothing before a language is loaded, then its runs', async () => {
    expect(codeTokens('fn main() {}', 'rust')).toBeUndefined()
    await expect(loadCodeLanguage('rs')).resolves.toBe(true)
    expect(spell(codeTokens('fn main() {}', 'rust'))).toBe(
      '[keyword:fn] [function:main][punctuation:()] [punctuation:{}]',
    )
  })

  it('fetches a language once, however many ask', async () => {
    const first = loadCodeLanguage('go')
    expect(loadCodeLanguage('golang')).toBe(first)
    await first
  })

  it('loads every language it lists, and each tokenizes a line of itself', async () => {
    for (const language of CODE_LANGUAGES) {
      await expect(loadCodeLanguage(language), language).resolves.toBe(true)
      expect(codeTokens('x = 1', language), language).toBeDefined()
    }
  })
})

describe('the runs', () => {
  it('join back into the code, in every language, whatever the code', async () => {
    const samples = [
      'const a = `x ${b + 1} y` // done\n/* block\ncomment */',
      '<?php echo "<b>$name</b>"; ?>\n<p class="a">Hi &amp; bye</p>',
      'def f(x: int) -> str:\n    return f"{x!r}"  # note',
      '{"a": [1, true, null], "b": "c"}',
      'SELECT id, name FROM users WHERE id = 1; -- one',
      '\n\n  \t\n',
      '',
    ]
    for (const language of CODE_LANGUAGES) {
      await loadCodeLanguage(language)
      for (const code of samples) {
        const runs = codeTokens(code, language)
        expect(runs?.map((run) => run.text).join(''), `${language}: ${code}`).toBe(code)
      }
    }
  })

  it('are never empty, and two runs side by side differ in kind', async () => {
    await loadCodeLanguage('javascript')
    const runs = codeTokens('let a = 1 + 2; let b = "c" + "d"', 'javascript') ?? []
    expect(runs.every((run) => run.text !== '')).toBe(true)
    runs.slice(1).forEach((run, index) => expect(run.kind).not.toBe(runs[index]?.kind))
  })

  it('divide TypeScript into its kinds', async () => {
    await loadCodeLanguage('ts')
    const runs = codeTokens(
      '// greets\nexport function greet(name: string): string {\n  return `Hi ${name}`, 42\n}',
      'ts',
    )
    expect(ofKind(runs, 'comment')).toEqual(['// greets'])
    expect(ofKind(runs, 'keyword')).toEqual(expect.arrayContaining(['export', 'function']))
    expect(ofKind(runs, 'function')).toContain('greet')
    expect(ofKind(runs, 'number')).toEqual(['42'])
    expect(ofKind(runs, 'string').join('')).toContain('Hi ')
    // Code inside an interpolation is code, not string.
    expect(ofKind(runs, 'string').join('')).not.toContain('name')
  })

  it('leave names a reader reads as the code’s own words without a kind', async () => {
    await loadCodeLanguage('json')
    const runs = codeTokens('{"name": "Ada", "age": 36}', 'json')
    expect(ofKind(runs, 'string')).toEqual(['"Ada"'])
    expect(ofKind(runs, 'number')).toEqual(['36'])
    const plain = runs?.filter((run) => run.kind === undefined).map((run) => run.text.trim())
    expect(plain).toEqual(expect.arrayContaining(['"name"', '"age"']))
  })

  it('draw a markup tag as a keyword, its attribute’s value as a string', async () => {
    await loadCodeLanguage('html')
    const runs = codeTokens('<a href="/x">go</a>', 'html')
    expect(ofKind(runs, 'keyword')).toContain('a')
    expect(ofKind(runs, 'string').join('')).toContain('/x')
    expect(runs?.find((run) => run.text === 'go')?.kind).toBeUndefined()
  })

  it('draw an embedded language through its hooks (PHP inside HTML)', async () => {
    await loadCodeLanguage('php')
    const runs = codeTokens('<p><?php echo $x; ?></p>', 'php')
    expect(ofKind(runs, 'keyword')).toContain('echo')
    expect(spell(runs)).toContain('p')
  })

  it('draw a diff’s added lines in the string hue and removed lines in the keyword hue', async () => {
    await loadCodeLanguage('diff')
    const runs = codeTokens('-old\n+new\n same', 'diff')
    expect(ofKind(runs, 'keyword').join('')).toContain('old')
    expect(ofKind(runs, 'string').join('')).toContain('new')
  })

  it('tokenize a long reply in time linear in its length', async () => {
    await loadCodeLanguage('python')
    const line = 'for i in range(10):\n    print(f"{i}: {i * 2}")  # twice\n'
    const started = performance.now()
    const runs = codeTokens(line.repeat(2000), 'python')
    expect(runs?.map((run) => run.text).join('').length).toBe(line.length * 2000)
    expect(performance.now() - started).toBeLessThan(2000)
  })
})

describe('lines', () => {
  it('cut runs at each break, keep each side’s kind, and keep one more line than breaks', () => {
    const lines = codeLines([
      { text: '/* a\nb */', kind: 'comment' },
      { text: '\n' },
      { text: 'x' },
    ])
    expect(lines).toEqual([
      [{ text: '/* a', kind: 'comment' }],
      [{ text: 'b */', kind: 'comment' }],
      [{ text: 'x' }],
    ])
    expect(codeLines([{ text: 'a\n' }])).toEqual([[{ text: 'a' }], []])
    expect(codeLines([])).toEqual([[]])
  })
})
