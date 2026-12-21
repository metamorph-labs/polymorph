import { describe, expect, it } from 'vitest'

import { checkProject, checkScreen, MAX_DEPTH, type CheckResult } from './check'
import type { Fault, Project, Screen, ScreenElement } from './model'
import { ICON, PNG, registry, starter, WELCOME, withHouseScreens } from './project.fixture'
import { LIMITS } from './safe'

/**
 * The project checker: a lawful project passes as it is, and each way a project can be wrong is
 * a fault that names the file it is in, the path in that file and, where there is one, the id of
 * the element at fault.
 */

const faultsOf = (result: CheckResult): Fault[] => ('faults' in result ? result.faults : [])

/** The starter, changed by `change`, checked. */
function checked(change: (project: Project) => void): Fault[] {
  const project = starter()
  change(project)
  return faultsOf(checkProject(project, registry))
}

const welcome = (project: Project): Screen => project.screens['scr_welcome0'] as Screen

describe('a lawful project', () => {
  it('passes, with each system and palette as the theme reads it and no thread lost', () => {
    const result = checkProject(starter(), registry)
    expect(faultsOf(result)).toEqual([])
    if (!('project' in result)) return
    expect(result.lost).toEqual([])
    expect(Object.keys(result.project.systems)).toEqual(['plain'])
    expect(result.project.screens['scr_welcome0']).toEqual(WELCOME)
  })
})

describe('what the checker refuses, by where it is', () => {
  it('refuses what is no project, and names each part that is missing or unknown', () => {
    for (const value of [null, 1, 'project', [], undefined]) {
      expect(faultsOf(checkProject(value, registry))).toEqual([
        { file: '', path: '$', message: 'a project is an object' },
      ])
    }
    const { canvas: _canvas, ...rest } = starter()
    const faults = faultsOf(checkProject({ ...rest, extra: true }, registry))
    expect(faults).toContainEqual({ file: '', path: '$.canvas', message: 'missing' })
    expect(faults.find((fault) => fault.path === '$.extra')?.message).toMatch(
      /no part of a project/,
    )
  })

  it('checks the manifest’s shape and its lists against the screens and blocks', () => {
    expect(
      checked((project) => (project.manifest.format = 'polymorph-project/2' as never)),
    ).toEqual([expect.objectContaining({ file: 'project.json', path: '$.format' })])
    const lists = checked((project) => {
      project.manifest.screens = ['scr_welcome0', 'scr_welcome0', 'scr_missing0']
    })
    expect(lists.map((fault) => [fault.path, fault.message])).toEqual([
      ['$.screens[1]', '`scr_welcome0` is listed twice'],
      ['$.screens[2]', '`scr_missing0` is no screen of the project'],
      ['$.screens', 'the screen `scr_settings` is not listed — list every screen once'],
    ])
    expect(checked((project) => (project.manifest.name = '  '))).toEqual([
      { file: 'project.json', path: '$.name', message: 'a project has a name' },
    ])
  })

  it('checks each system and palette with the theme’s own schema, in its file', () => {
    const faults = checked((project) => {
      ;(project.systems['plain'] as { axes: { geometry: string } }).axes.geometry = 'wobbly'
    })
    expect(faults).toHaveLength(1)
    expect(faults[0]).toMatchObject({ file: 'systems/plain.json', path: '$.axes.geometry' })
    expect(
      checked((project) => {
        project.palettes['neutral'] = { ...project.palettes['neutral'], name: 'grey' } as never
      }),
    ).toEqual([
      {
        file: 'palettes/neutral.json',
        path: '$.name',
        message: 'the palette is named `grey`, and the project holds it as `neutral`',
      },
    ])
    expect(
      checked((project) => {
        project.systems['Plain'] = project.systems['plain'] as never
      })[0]?.message,
    ).toMatch(/kebab case/)
  })

  it('resolves every pairing and a system’s default palette inside the project', () => {
    const faults = checked((project) => {
      project.manifest.main = { system: 'press', palette: 'neutral' }
      welcome(project).theme = { system: 'plain', palette: 'ochre' }
      delete project.palettes['neutral']
      project.palettes['zinc'] = {
        name: 'zinc',
        accentHue: 250,
        neutralTint: 0,
        chromaBudget: 'low',
      } as never
    })
    expect(faults.map((fault) => `${fault.file} ${fault.path}`)).toEqual([
      'systems/plain.json $.defaultPalette',
      'project.json $.main.system',
      'project.json $.main.palette',
      'screens/welcome-view.json $.theme.palette',
    ])
  })

  it('reports a screen’s spec fault in its file, at its path, with the element’s id', () => {
    const faults = checked((project) => {
      const start = welcome(project).root.children?.[2] as { props: Record<string, unknown> }
      start.props['colour'] = 'red'
    })
    expect(faults).toHaveLength(1)
    expect(faults[0]).toMatchObject({
      file: 'screens/welcome-view.json',
      path: '$.root.children[2].props.colour',
      id: 'n_start000',
    })
  })

  it('checks the fields a project adds to a screen', () => {
    const faults = checked((project) => {
      const screen = welcome(project)
      const [image, hello] = screen.root.children as unknown as [
        Record<string, unknown>,
        Record<string, unknown>,
      ]
      delete image['id']
      hello['states'] = ['st_nowhere0']
      ;(screen.states as { name: string; data: Record<string, unknown> }[])[1]!.name = 'signed-in'
      ;(screen.states as { data: Record<string, unknown> }[])[0]!.data['colour'] = 'red'
    })
    expect(faults.map((fault) => [fault.path, fault.message.split(' — ')[0]])).toEqual([
      ['$.states[0].data.colour', '`colour` is no input of the screen'],
      ['$.states[1].name', '`signed-in` is the name of `$.states[0]` too'],
      ['$.root.children[0].id', 'an element has no `id`'],
      ['$.root.children[1].states[0]', '`st_nowhere0` is no state of this screen'],
    ])
    expect(
      checked((project) => {
        welcome(project).id = 'scr_other000'
      }).map((fault) => fault.message),
    ).toContain('the screen is `scr_other000`, and the project holds it as `scr_welcome0`')
    expect(
      checked((project) => {
        ;(welcome(project).root as { states?: string[] }).states = []
      })[0]?.message,
    ).toMatch(/leave it out to show the element in every state/)
  })

  it('reads each state’s data against the type of the input it fills', () => {
    const faults = checked((project) => {
      ;(welcome(project).states as { data: Record<string, unknown> }[])[0]!.data['signedIn'] = 'yes'
    })
    expect(faults.map((fault) => [fault.file, fault.path])).toEqual([
      ['screens/welcome-view.json', '$.states[0].data.signedIn'],
    ])
    expect(faults[0]?.message).toMatch(/wants true or false there/)
  })

  it('places a block where it is placed, and reports a fault inside it in the block’s file', () => {
    const faults = checked((project) => {
      project.blocks['blk_help0000']!.root = {
        id: 'n_helptext',
        component: 'Text',
        props: { colour: 'red' },
        children: ['Need help?'],
      }
    })
    expect(faults).toEqual([
      expect.objectContaining({
        file: 'blocks/help-footer.json',
        path: '$.root.props.colour',
        id: 'n_helptext',
      }),
    ])
    expect(faults[0]?.message).toMatch(
      /^where `WelcomeView` places it at `\$\.root\.children\[3\]`: /,
    )
  })

  it('refuses a placement of no block, a block that places itself and a block element with states', () => {
    const missing = checked((project) => {
      ;(welcome(project).root.children as unknown as Record<string, unknown>[])[3]!['$block'] =
        'blk_gone0000'
    })
    expect(missing).toEqual([
      expect.objectContaining({
        path: '$.root.children[3].$block',
        file: 'screens/welcome-view.json',
      }),
    ])
    const loop = checked((project) => {
      project.blocks['blk_help0000']!.root.children = [{ $block: 'blk_help0000', id: 'n_loop0000' }]
    })
    expect(loop.map((fault) => fault.message)).toContain(
      'the block places itself, through the blocks it places — a block cannot hold itself',
    )
    const states = checked((project) => {
      project.blocks['blk_help0000']!.root.states = ['st_signedin']
    })
    expect(states[0]).toMatchObject({ file: 'blocks/help-footer.json', path: '$.root.states' })
  })

  it('checks a block no screen places by its members’ names', () => {
    const faults = checked((project) => {
      project.blocks['blk_spare000'] = {
        id: 'blk_spare000',
        name: 'Spare',
        root: { id: 'n_spare000', component: 'Buton' },
      }
      project.manifest.blocks.push('blk_spare000')
    })
    expect(faults).toEqual([
      {
        file: 'blocks/spare.json',
        path: '$.root',
        message: '`Buton` is no member, part or exception primitive of the vocabulary',
        id: 'n_spare000',
      },
    ])
  })

  it('checks an asset’s entry, its file and its bytes', () => {
    const at = (change: (project: Project) => void) =>
      checked(change).map((fault) => `${fault.file} ${fault.path}: ${fault.message}`)
    expect(at((project) => delete project.files['ast_logo0000'])).toEqual([
      'assets/images/logo.png $: the project holds no bytes for `Logo`',
    ])
    expect(
      at((project) => (project.files['ast_logo0000'] = new TextEncoder().encode('GIF89a…'))),
    ).toEqual(['assets/images/logo.png $: the file is named `.png`, and its bytes are a gif file'])
    expect(at((project) => (project.assets['ast_logo0000']!.file = 'logo.bmp'))[0]).toMatch(
      /`\.bmp` is no image’s extension/,
    )
    expect(
      at((project) => {
        project.files['ast_arrow000'] = new TextEncoder().encode(
          ICON.replace('<path', '<script>alert(1)</script><path'),
        )
      }),
    ).toEqual([
      'assets/icons/arrow.svg $: the SVG holds what a project’s SVG may not: the element `script` — read it in through `sanitiseSvg`',
    ])
    const big = new Uint8Array(LIMITS.icon + 1)
    big.set(new TextEncoder().encode('<svg'))
    expect(at((project) => (project.files['ast_arrow000'] = big))).toEqual([
      'assets/icons/arrow.svg $: an icon may be at most 64 KB, and this one is 64 KB (65537 bytes)',
    ])
    expect(at((project) => (project.files['ast_other000'] = PNG))).toEqual([
      'assets/ $: the project holds bytes for `ast_other000`, which no asset names',
    ])
    expect(
      at((project) => {
        project.assets['ast_font0000'] = {
          id: 'ast_font0000',
          kind: 'font',
          name: 'Geist',
          file: 'geist.woff2',
        }
        project.files['ast_font0000'] = new TextEncoder().encode('wOF2')
      }),
    ).toEqual([
      'assets/assets.json $.assets[0].family: a font names its family, which a system’s `fonts` slot names',
    ])
  })

  it('refuses an asset reference to no asset, and a font placed in a screen', () => {
    expect(
      checked((project) => {
        ;(welcome(project).root.children as { props: Record<string, unknown> }[])[0]!.props['src'] =
          {
            $asset: 'ast_gone0000',
          }
      }),
    ).toEqual([expect.objectContaining({ path: '$.root.children[0].props.src.$asset' })])
    expect(
      checked((project) => {
        project.assets['ast_font0000'] = {
          id: 'ast_font0000',
          kind: 'font',
          name: 'Geist',
          file: 'geist.woff2',
          family: 'Geist',
        }
        project.files['ast_font0000'] = new TextEncoder().encode('wOF2')
        ;(welcome(project).root.children as { props: Record<string, unknown> }[])[0]!.props['src'] =
          {
            $asset: 'ast_font0000',
          }
      })[0]?.message,
    ).toMatch(/is a font, which a system’s `fonts` names/)
  })

  it('holds every id unique in the project, and of its kind', () => {
    const faults = checked((project) => {
      project.blocks['blk_help0000']!.root.id = 'n_start000'
    })
    expect(faults).toEqual([
      expect.objectContaining({
        file: 'screens/welcome-view.json',
        path: '$.root.children[2].id',
        id: 'n_start000',
      }),
    ])
    expect(faults[0]?.message).toMatch(/also the id at `blocks\/help-footer\.json` `\$\.root\.id`/)
    expect(
      checked((project) => {
        project.canvas.notes[0]!.id = 'frm_first000'
      })[0],
    ).toMatchObject({ file: 'canvas.json', path: '$.notes[0].id' })
  })

  it('gives each screen and block a file of its own', () => {
    const faults = checked((project) => {
      const copy = structuredClone(welcome(project))
      copy.name = 'WELCOMEView'
      project.screens['scr_settings'] = { ...copy, id: 'scr_settings' }
    })
    expect(faults.map((fault) => fault.message)).toContainEqual(
      expect.stringMatching(/writes `screens\/welcome-view\.json`, as `scr_welcome0` does/),
    )
  })

  it('resolves the canvas’s references and holds its numbers finite', () => {
    const faults = checked((project) => {
      const [first, second] = project.canvas.frames
      first!.screen = 'scr_missing0'
      second!.state = 'st_missing0'
      second!.x = Number.POSITIVE_INFINITY
      project.canvas.groups[0]!.frames.push('frm_welcome1', 'frm_missing0')
      project.canvas.arrows[0]!.from.element = 'n_missing0'
      project.canvas.arrows[0]!.to.state = 'st_signedin'
      project.canvas.notes[0]!.width = 0
    })
    expect(faults.map((fault) => `${fault.path}: ${fault.message}`)).toEqual([
      '$.frames[0].screen: `scr_missing0` is no screen of the project',
      '$.frames[1].x: expected a finite number',
      '$.frames[1].state: `st_missing0` is no state of the screen',
      '$.groups[0].frames[2]: `frm_welcome1` is in another group already — a frame is in one group at most',
      '$.groups[0].frames[3]: `frm_missing0` is no frame of the canvas',
      '$.arrows[0].from.element: `n_missing0` is no element of the screen',
      '$.arrows[0].to.state: `st_signedin` is no state of the screen',
      '$.notes[0].width: a note has a width above zero',
    ])
  })

  it('lets an arrow leave from an element inside a placed block, named through its placement', () => {
    expect(
      checked((project) => {
        project.canvas.arrows[0]!.from.element = 'n_helpat00/n_helptext'
      }),
    ).toEqual([])
  })

  it('refuses the bare id of an element inside a placed block, which a second placement would repeat', () => {
    expect(
      checked((project) => {
        project.canvas.arrows[0]!.from.element = 'n_helptext'
      }),
    ).toEqual([
      {
        file: 'canvas.json',
        path: '$.arrows[0].from.element',
        message: '`n_helptext` is no element of the screen',
      },
    ])
  })

  it('keeps a thread whose element or state is gone, and lists it as lost', () => {
    const project = starter()
    const thread = project.comments[0] as { on: { element?: string; state?: string } }
    thread.on.element = 'n_gone0000'
    thread.on.state = 'st_gone0000'
    const result = checkProject(project, registry)
    expect(faultsOf(result)).toEqual([])
    expect('lost' in result && result.lost).toEqual([
      {
        thread: 'thr_start000',
        screen: 'scr_welcome0',
        element: 'n_gone0000',
        state: 'st_gone0000',
      },
    ])
  })

  it('refuses a thread on no screen or no note', () => {
    expect(
      checked((project) => {
        project.comments[0]!.on = { screen: 'scr_gone0000' }
        project.comments[1]!.on = { note: 'nte_gone0000' }
      }).map((fault) => fault.path),
    ).toEqual(['$.threads[0].on.screen', '$.threads[1].on.note'])
    expect(
      checked((project) => (project.comments[0]!.comments[0]!.at = 'yesterday'))[0],
    ).toMatchObject({
      file: 'comments.json',
      path: '$.threads[0].comments[0].at',
    })
  })
})

describe('screens that use every form a value takes', () => {
  it('passes the repository’s screens that draw lists, choices and objects', () => {
    expect(faultsOf(checkProject(withHouseScreens(), registry))).toEqual([])
  })

  it('refuses a placement or an asset reference that holds more than its fields', () => {
    const faults = checked((project) => {
      const children = welcome(project).root.children as unknown as Record<string, unknown>[]
      children[3]!['props'] = {}
      ;(children[0]!['props'] as Record<string, unknown>)['src'] = {
        $asset: 'ast_logo0000',
        alt: 'x',
      }
    })
    expect(faults.map((fault) => fault.message)).toEqual([
      'an asset reference holds `$asset` and nothing else, and this one has `alt` too',
      'a placed block holds `$block` and `id`, and this one has `props` too',
    ])
  })
})

describe('what a project cannot do to the checker', () => {
  it('never throws, and resolves no name to what an object inherits', () => {
    const names = ['constructor', '__proto__', 'toString', 'hasOwnProperty']
    for (const name of names) {
      const faults = checked((project) => {
        project.canvas.frames[0]!.screen = name
        project.manifest.main = { system: name, palette: name }
        Object.defineProperty(project.screens, name, { value: {}, enumerable: true })
      })
      expect(faults.length).toBeGreaterThan(0)
    }
  })

  it('refuses a screen deeper than the limit before it walks it', () => {
    let deep: Record<string, unknown> = { component: 'Stack' }
    for (let level = 0; level < MAX_DEPTH; level += 1)
      deep = { component: 'Stack', children: [deep] }
    const faults = checked((project) => {
      welcome(project).root = { ...deep, id: 'n_stack000' } as unknown as ScreenElement
    })
    expect(faults).toContainEqual({
      file: 'screens/welcome-view.json',
      path: '$',
      message: `a screen nests deeper than ${MAX_DEPTH} levels`,
    })
  })

  it('reads any value where a screen, a block, a canvas or the comments go', () => {
    const values: unknown[] = [null, 0, 'x', [], {}, [null], { root: null }, { root: [] }]
    for (const value of values) {
      for (const place of ['screens', 'blocks', 'assets', 'canvas', 'comments', 'files'] as const) {
        const project = starter() as unknown as Record<string, unknown>
        if (place === 'canvas' || place === 'comments') project[place] = value
        else project[place] = { x: value }
        expect(() => checkProject(project, registry)).not.toThrow()
      }
    }
  })
})

describe('a screen by itself', () => {
  it('checks a screen with the blocks and assets it is handed', () => {
    const { theme: _theme, ...screen } = structuredClone(WELCOME)
    const root = screen.root.children as unknown[]
    root.splice(0, 1)
    root.splice(2, 1)
    expect(checkScreen(screen, registry)).toEqual({ screen })
    const faults = checkScreen(WELCOME, registry)
    expect('faults' in faults && faults.faults.map((fault) => fault.path)).toEqual([
      '$.root.children[0].props.src.$asset',
      '$.root.children[3].$block',
    ])
    const twice = structuredClone(screen)
    ;(twice.root.children as { id: string }[])[1]!.id = 'n_hello000'
    expect('faults' in checkScreen(twice, registry)).toBe(true)
  })
})
