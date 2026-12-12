import { createApp, h } from 'vue'

// Vue alone: the baseline every Vue application ships, with or without polymorph.
createApp({ render: () => h('button', { type: 'button' }, 'Save') }).mount('#root')
