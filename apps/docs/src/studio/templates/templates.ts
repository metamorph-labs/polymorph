import { freshIds, newId, SCREEN_FORMAT, type Screen, type ScreenElement } from '@polymorph/project'
import type { ScreenInput } from '@polymorph/spec/schema'

/**
 * What a new screen starts from: one of the page archetypes (`design/archetypes/`), each with a
 * little sample content in its places, or an empty screen. Each is a screen the check accepts as
 * it is (`templates.test.ts`), so a designer starts from a lawful page and changes it.
 *
 * The content is written once here with ids of the template's own, and each new screen gets new
 * ids for all of them (`freshIds`).
 */

export interface Template {
  /** A name for the template, unique in the list. */
  id: string
  /** What the designer reads: "List", "Form". */
  title: string
  /** What it is for, in one line. */
  description: string
  /** The archetype it is drawn with, or `null` for the empty screen. */
  member: string | null
  /** The screen's outermost element, with the template's own ids. */
  root: ScreenElement
  /** The screen's inputs: the actions its controls are bound to. */
  inputs?: ScreenInput[]
}

const text = (id: string, words: string): ScreenElement => ({
  id,
  component: 'Text',
  children: [words],
})

const button = (id: string, label: string, main = false): ScreenElement => ({
  id,
  component: 'Button',
  props: main ? { label } : { label, variant: 'ghost', tone: 'neutral' },
})

const field = (id: string, label: string, control: ScreenElement): ScreenElement => ({
  id,
  component: 'FormField',
  props: { label },
  children: [control],
})

const items = (prefix: string, titles: readonly string[]): ScreenElement[] =>
  titles.map((title, index) => ({
    id: `n_${prefix}${String(index).padStart(8 - prefix.length, '0')}`,
    component: 'List.Item',
    props: { title },
  }))

const empty = (title: string, description: string) => ({
  $object: { title, description, icon: 'inbox' },
})

export const TEMPLATES: readonly Template[] = [
  {
    id: 'empty',
    title: 'Empty',
    description: 'A blank screen to build from members.',
    member: null,
    root: { id: 'n_empty000', component: 'Stack', props: { gap: 4 } },
  },
  {
    id: 'app-shell',
    title: 'App with a sidebar',
    description: 'A sidebar of places to go, with a page beside it.',
    member: 'AppShell',
    root: {
      id: 'n_shell000',
      component: 'AppShell',
      props: {
        brand: {
          id: 'n_shellbrd',
          component: 'Badge',
          props: { tone: 'accent', variant: 'solid' },
          children: ['Your product'],
        },
        sidebar: [
          {
            id: 'n_shellgrp',
            component: 'AppShell.NavGroup',
            props: { label: 'Main' },
            children: [
              {
                id: 'n_shellnv0',
                component: 'AppShell.NavItem',
                props: { label: 'Home', icon: 'home', current: true },
              },
              {
                id: 'n_shellnv1',
                component: 'AppShell.NavItem',
                props: { label: 'Inbox', icon: 'inbox' },
              },
              {
                id: 'n_shellnv2',
                component: 'AppShell.NavItem',
                props: { label: 'Settings', icon: 'settings' },
              },
            ],
          },
        ],
      },
      children: [
        {
          id: 'n_shellemp',
          component: 'EmptyState',
          props: {
            title: 'This page is empty',
            description: 'Put a page here, such as a list or a form.',
            icon: 'inbox',
          },
        },
      ],
    },
  },
  {
    id: 'list-page',
    title: 'List',
    description: 'Records in a table, with a way to filter them and an empty state.',
    member: 'ListPage',
    root: {
      id: 'n_list0000',
      component: 'ListPage',
      props: {
        title: 'Projects',
        description: 'Everything your team is working on.',
        actions: button('n_listnew0', 'New project', true),
        emptyState: empty('No projects yet', 'Start a project, and it shows up here.'),
      },
      children: [
        {
          id: 'n_listtbl0',
          component: 'Table',
          props: { label: 'Projects' },
          children: [
            {
              id: 'n_listhead',
              component: 'Table.Head',
              children: [
                {
                  id: 'n_listhrow',
                  component: 'Table.Row',
                  children: [
                    { id: 'n_listhc00', component: 'Table.Header', children: ['Name'] },
                    { id: 'n_listhc01', component: 'Table.Header', children: ['Owner'] },
                  ],
                },
              ],
            },
            {
              id: 'n_listbody',
              component: 'Table.Body',
              children: [
                {
                  id: 'n_listrow0',
                  component: 'Table.Row',
                  children: [
                    { id: 'n_listc000', component: 'Table.Cell', children: ['Website refresh'] },
                    { id: 'n_listc001', component: 'Table.Cell', children: ['Priya Raman'] },
                  ],
                },
                {
                  id: 'n_listrow1',
                  component: 'Table.Row',
                  children: [
                    { id: 'n_listc010', component: 'Table.Cell', children: ['Mobile app'] },
                    { id: 'n_listc011', component: 'Table.Cell', children: ['Dez Okafor'] },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'detail-page',
    title: 'Detail',
    description: 'One record: its title, its status and what it holds.',
    member: 'DetailPage',
    root: {
      id: 'n_detail00',
      component: 'DetailPage',
      props: {
        title: 'Website refresh',
        meta: [
          {
            id: 'n_detailbg',
            component: 'Badge',
            props: { tone: 'accent' },
            children: ['In progress'],
          },
        ],
        actions: button('n_detailbt', 'Edit', true),
      },
      children: [text('n_detailtx', 'Describe the record here.')],
    },
  },
  {
    id: 'form-page',
    title: 'Form',
    description: 'Fields to fill in, with the actions that save or cancel them.',
    member: 'FormPage',
    root: {
      id: 'n_form0000',
      component: 'FormPage',
      props: {
        title: 'New project',
        description: 'Give the project a name. You can change it later.',
        actions: [button('n_formcncl', 'Cancel'), button('n_formsave', 'Create project', true)],
      },
      children: [
        field('n_formfld0', 'Name', { id: 'n_formin00', component: 'Input' }),
        field('n_formfld1', 'Notes', { id: 'n_formin01', component: 'Textarea' }),
      ],
    },
  },
  {
    id: 'settings-page',
    title: 'Settings',
    description: 'Groups of settings, each a row with its control.',
    member: 'SettingsPage',
    root: {
      id: 'n_settin00',
      component: 'SettingsPage',
      props: { title: 'Settings' },
      children: [
        {
          id: 'n_settgrp0',
          component: 'SettingsRow.Group',
          props: { title: 'Notifications' },
          children: [
            {
              id: 'n_settrow0',
              component: 'SettingsRow',
              props: {
                label: 'Email me about replies',
                description: 'One email for each reply to something you wrote.',
                control: { id: 'n_settsw00', component: 'Switch', props: { checked: true } },
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'dashboard',
    title: 'Dashboard',
    description: 'Headline numbers, with panels for charts below them.',
    member: 'Dashboard',
    root: {
      id: 'n_dash0000',
      component: 'Dashboard',
      props: {
        title: 'Overview',
        primary: [
          {
            id: 'n_dashpnl0',
            component: 'Dashboard.Panel',
            props: { title: 'Activity' },
            children: [text('n_dashtx00', 'Put a chart here.')],
          },
        ],
      },
    },
  },
  {
    id: 'auth-page',
    title: 'Sign in',
    description: 'A short form on its own, such as signing in or signing up.',
    member: 'AuthPage',
    root: {
      id: 'n_auth0000',
      component: 'AuthPage',
      props: { title: 'Sign in' },
      children: [
        field('n_authfld0', 'Email', {
          id: 'n_authin00',
          component: 'Input',
          props: { type: 'email' },
        }),
        field('n_authfld1', 'Password', {
          id: 'n_authin01',
          component: 'PasswordInput',
          props: { toggleLabel: 'Show password' },
        }),
        button('n_authbtn0', 'Sign in', true),
      ],
    },
  },
  {
    id: 'master-detail-page',
    title: 'List and detail',
    description: 'A list beside the record chosen from it.',
    member: 'MasterDetailPage',
    root: {
      id: 'n_mast0000',
      component: 'MasterDetailPage',
      props: {
        title: 'Messages',
        listLabel: 'Messages',
        backLabel: 'Messages',
        onBack: { $: 'onBack' },
        emptyState: empty('Nothing chosen', 'Choose a message to read it here.'),
        list: {
          id: 'n_mastlist',
          component: 'List',
          props: { label: 'Messages' },
          children: items('mastit', ['Welcome aboard', 'Your invoice', 'Team update']),
        },
        detail: text('n_masttx00', 'The chosen message reads here.'),
      },
    },
    inputs: [{ name: 'onBack', type: '() => void' }],
  },
  {
    id: 'search-page',
    title: 'Search',
    description: 'A search field, with what it finds below it.',
    member: 'SearchPage',
    root: {
      id: 'n_srch0000',
      component: 'SearchPage',
      props: {
        title: 'Search',
        searchLabel: 'Search',
        search: { id: 'n_srchin00', component: 'SearchInput', props: { placeholder: 'Search…' } },
        emptyState: empty('Nothing found', 'Try other words.'),
      },
      children: [
        {
          id: 'n_srchlist',
          component: 'List',
          props: { label: 'Results' },
          children: items('srchit', ['First result', 'Second result']),
        },
      ],
    },
  },
  {
    id: 'conversation-page',
    title: 'Conversation',
    description: 'A thread of messages with an assistant, and where to write the next.',
    member: 'ConversationPage',
    root: {
      id: 'n_conv0000',
      component: 'ConversationPage',
      props: {
        title: 'Assistant',
        thread: {
          id: 'n_convthrd',
          component: 'ChatThread',
          props: {
            label: 'Conversation',
            empty: {
              id: 'n_convempt',
              component: 'EmptyState',
              props: {
                title: 'Ask anything',
                description: 'The answers show here.',
                icon: 'comment',
              },
            },
          },
        },
        composer: {
          id: 'n_convcomp',
          component: 'PromptInput',
          props: { label: 'Message', placeholder: 'Ask a question…', onSubmit: { $: 'onSend' } },
        },
      },
    },
    inputs: [{ name: 'onSend', type: '(text: string) => void' }],
  },
]

/** A new screen from a template, with new ids for it and every element in it. */
export function screenFrom(template: Template, name: string, purpose = ''): Screen {
  const root = freshIds(template.root, newId).value
  return {
    spec: SCREEN_FORMAT,
    id: newId('screen'),
    name,
    purpose,
    inputs: template.inputs === undefined ? [] : template.inputs.map((input) => ({ ...input })),
    root,
  }
}
