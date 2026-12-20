import type { ScreenSpec, SpecElement } from '../src/schema'

/**
 * A screen as a design project writes it, with every addition the format has for one: lasting
 * ids, the pairing it wears, two states, an element and a list shown in one state each, a placed
 * block and an asset. The lowering, check and emitter laws read it with `BLOCKS` and `ASSETS`.
 */
export const TEAM: ScreenSpec = {
  spec: 'polymorph-screen/1',
  id: 'scr_team0001',
  name: 'TeamView',
  purpose: 'The people on a team, with the team’s logo and a way to invite another.',
  theme: { system: 'plain', palette: 'zinc' },
  types: { './members': ['Member'] },
  inputs: [
    { name: 'members', type: 'Member[]', doc: 'The people on the team.' },
    { name: 'onInvite', type: '() => void' },
  ],
  states: [
    {
      id: 'st_loaded01',
      name: 'Loaded',
      data: { members: [{ id: 'm1', name: 'Ada Okafor' }] },
    },
    { id: 'st_empty001', name: 'Empty', data: { members: [] } },
  ],
  root: {
    id: 'n_root0001',
    component: 'Stack',
    props: { gap: 4 },
    children: [
      { id: 'n_head0001', component: 'Heading', children: ['Team'] },
      { $block: 'blk_banner01', id: 'n_place001' },
      {
        id: 'n_logo0001',
        component: 'Image',
        props: { src: { $asset: 'ast_logo0001' }, alt: 'The team’s logo' },
      },
      {
        $each: 'members',
        as: 'member',
        key: 'id',
        element: {
          id: 'n_each0001',
          component: 'Text',
          states: ['st_loaded01'],
          children: [{ $: 'member.name' }],
        },
      },
      {
        id: 'n_empty001',
        component: 'EmptyState',
        states: ['st_empty001'],
        props: {
          title: 'No one yet',
          action: {
            id: 'n_invite01',
            component: 'Button',
            props: { label: 'Invite', onClick: { $: 'onInvite' } },
          },
        },
      },
    ],
  },
}

/** The block `TEAM` places: a welcome a team's screens share. */
export const BANNER: { id: string; name: string; root: SpecElement } = {
  id: 'blk_banner01',
  name: 'Welcome',
  root: {
    id: 'n_bann0001',
    component: 'Alert',
    props: { title: 'Welcome' },
    children: [{ id: 'n_bant0001', component: 'Text', children: ['Say hello to the team.'] }],
  },
}

export const BLOCKS = { [BANNER.id]: BANNER }

/** What each asset is written as: its path in the design project. */
export const ASSETS = { ast_logo0001: 'assets/images/logo.svg' }

/** The domain type `TEAM` imports from `./members`, which the emitted screen is typechecked with. */
export const MEMBERS_MODULE = `export interface Member {
  id: string
  name: string
}
`
