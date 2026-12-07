/**
 * EmojiPicker's model (`design/components/emoji-picker.md`). Every framework's
 * EmojiPicker draws the
 * categories this module gives and moves through them with its keys, so each
 * one offers the same emoji in the same order and steps the same way.
 *
 * The table holds characters and nothing else: no names and no keywords. Each
 * emoji's button is named by the character itself, which a screen reader reads
 * by its name in the reader's own language, so the table needs no translation.
 * It is drawn from Unicode's `emoji-test.txt` (Unicode 17.0), in its order,
 * which is CLDR's, and holds each fully qualified emoji of Emoji 13.1 or
 * earlier, the set every system released since 2021 draws in colour. It leaves
 * out the skin-tone and hair components and the sequences that carry them,
 * the gendered sequences of a person emoji (the person's own form stays), the
 * country and subdivision flags, which Windows draws as two letters, and the
 * Component group. The Flags group's other flags join the symbols.
 *
 * The categories are split on first use, inside the functions, and the module
 * has no other top-level code. The engine declares no side effects, so a
 * bundler leaves the table out of an application that does not call these
 * functions.
 */

import { readDirection } from './direction'

/** The built-in categories, in the order the picker shows them. */
export type EmojiCategoryId =
  'smileys' | 'people' | 'animals' | 'food' | 'travel' | 'activities' | 'objects' | 'symbols'

/** The emoji of each built-in category, separated by white space. */
const TABLE: Readonly<Record<EmojiCategoryId, string>> = {
  smileys: `😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛
😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😶‍🌫️ 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤
😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 😟 🙁 ☹️ 😮
😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈
👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊 💌
💘 💝 💖 💗 💓 💞 💕 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 ❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💋 💯 💢
💥 💫 💦 💨 🕳️ 💬 👁️‍🗨️ 🗨️ 🗯️ 💭 💤`,
  people: `👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 👍 👎 ✊ 👊 🤛
🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦿 🦵 🦶 👂 🦻 👃 🧠 🫀 🫁 🦷 🦴 👀
👁️ 👅 👄 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧑‍🦰 🧑‍🦱 🧑‍🦳 🧑‍🦲 🧓 👴 👵 🙍 🙎 🙅 🙆 💁
🙋 🧏 🙇 🤦 🤷 🧑‍⚕️ 🧑‍🎓 🧑‍🏫 🧑‍⚖️ 🧑‍🌾 🧑‍🍳 🧑‍🔧 🧑‍🏭 🧑‍💼 🧑‍🔬 🧑‍💻 🧑‍🎤 🧑‍🎨 🧑‍✈️ 🧑‍🚀 🧑‍🚒 👮 🕵️ 💂
🥷 👷 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🤱 🧑‍🍼 👼 🎅 🤶 🧑‍🎄 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞
🧟 💆 💇 🚶 🧍 🧎 🧑‍🦯 🧑‍🦼 🧑‍🦽 🏃 💃 🕺 🕴️ 👯 🧖 🧗 🤺 🏇 ⛷️ 🏂 🏌️ 🏄 🚣 🏊
⛹️ 🏋️ 🚴 🚵 🤸 🤼 🤽 🤾 🤹 🧘 🛀 🛌 🧑‍🤝‍🧑 👭 👫 👬 💏 💑 🗣️ 👤 👥 🫂 👪 👣`,
  animals: `🐵 🐒 🦍 🦧 🐶 🐕 🦮 🐕‍🦺 🐩 🐺 🦊 🦝 🐱 🐈 🐈‍⬛ 🦁 🐯 🐅 🐆 🐴 🐎 🦄 🦓 🦌
🦬 🐮 🐂 🐃 🐄 🐷 🐖 🐗 🐽 🐏 🐑 🐐 🐪 🐫 🦙 🦒 🐘 🦣 🦏 🦛 🐭 🐁 🐀 🐹
🐰 🐇 🐿️ 🦫 🦔 🦇 🐻 🐻‍❄️ 🐨 🐼 🦥 🦦 🦨 🦘 🦡 🐾 🦃 🐔 🐓 🐣 🐤 🐥 🐦 🐧
🕊️ 🦅 🦆 🦢 🦉 🦤 🪶 🦩 🦚 🦜 🐸 🐊 🐢 🦎 🐍 🐲 🐉 🦕 🦖 🐳 🐋 🐬 🦭 🐟
🐠 🐡 🦈 🐙 🐚 🦀 🦞 🦐 🦑 🦪 🐌 🦋 🐛 🐜 🐝 🪲 🐞 🦗 🪳 🕷️ 🕸️ 🦂 🦟 🪰
🪱 🦠 💐 🌸 💮 🏵️ 🌹 🥀 🌺 🌻 🌼 🌷 🌱 🪴 🌲 🌳 🌴 🌵 🌾 🌿 ☘️ 🍀 🍁 🍂
🍃 🍄`,
  food: `🍇 🍈 🍉 🍊 🍋 🍌 🍍 🥭 🍎 🍏 🍐 🍑 🍒 🍓 🫐 🥝 🍅 🫒 🥥 🥑 🍆 🥔 🥕 🌽
🌶️ 🫑 🥒 🥬 🥦 🧄 🧅 🥜 🌰 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 🥓 🍔 🍟
🍕 🌭 🥪 🌮 🌯 🫔 🥙 🧆 🥚 🍳 🥘 🍲 🫕 🥣 🥗 🍿 🧈 🧂 🥫 🍱 🍘 🍙 🍚 🍛
🍜 🍝 🍠 🍢 🍣 🍤 🍥 🥮 🍡 🥟 🥠 🥡 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🥧 🍫 🍬 🍭
🍮 🍯 🍼 🥛 ☕ 🫖 🍵 🍶 🍾 🍷 🍸 🍹 🍺 🍻 🥂 🥃 🥤 🧋 🧃 🧉 🧊 🥢 🍽️ 🍴
🥄 🔪 🏺`,
  travel: `🌍 🌎 🌏 🌐 🗺️ 🗾 🧭 🏔️ ⛰️ 🌋 🗻 🏕️ 🏖️ 🏜️ 🏝️ 🏞️ 🏟️ 🏛️ 🏗️ 🧱 🪨 🪵 🛖 🏘️
🏚️ 🏠 🏡 🏢 🏣 🏤 🏥 🏦 🏨 🏩 🏪 🏫 🏬 🏭 🏯 🏰 💒 🗼 🗽 ⛪ 🕌 🛕 🕍 ⛩️
🕋 ⛲ ⛺ 🌁 🌃 🏙️ 🌄 🌅 🌆 🌇 🌉 ♨️ 🎠 🎡 🎢 💈 🎪 🚂 🚃 🚄 🚅 🚆 🚇 🚈
🚉 🚊 🚝 🚞 🚋 🚌 🚍 🚎 🚐 🚑 🚒 🚓 🚔 🚕 🚖 🚗 🚘 🚙 🛻 🚚 🚛 🚜 🏎️ 🏍️
🛵 🦽 🦼 🛺 🚲 🛴 🛹 🛼 🚏 🛣️ 🛤️ 🛢️ ⛽ 🚨 🚥 🚦 🛑 🚧 ⚓ ⛵ 🛶 🚤 🛳️ ⛴️
🛥️ 🚢 ✈️ 🛩️ 🛫 🛬 🪂 💺 🚁 🚟 🚠 🚡 🛰️ 🚀 🛸 🛎️ 🧳 ⌛ ⏳ ⌚ ⏰ ⏱️ ⏲️ 🕰️
🕛 🕧 🕐 🕜 🕑 🕝 🕒 🕞 🕓 🕟 🕔 🕠 🕕 🕡 🕖 🕢 🕗 🕣 🕘 🕤 🕙 🕥 🕚 🕦
🌑 🌒 🌓 🌔 🌕 🌖 🌗 🌘 🌙 🌚 🌛 🌜 🌡️ ☀️ 🌝 🌞 🪐 ⭐ 🌟 🌠 🌌 ☁️ ⛅ ⛈️
🌤️ 🌥️ 🌦️ 🌧️ 🌨️ 🌩️ 🌪️ 🌫️ 🌬️ 🌀 🌈 🌂 ☂️ ☔ ⛱️ ⚡ ❄️ ☃️ ⛄ ☄️ 🔥 💧 🌊`,
  activities: `🎃 🎄 🎆 🎇 🧨 ✨ 🎈 🎉 🎊 🎋 🎍 🎎 🎏 🎐 🎑 🧧 🎀 🎁 🎗️ 🎟️ 🎫 🎖️ 🏆 🏅
🥇 🥈 🥉 ⚽ ⚾ 🥎 🏀 🏐 🏈 🏉 🎾 🥏 🎳 🏏 🏑 🏒 🥍 🏓 🏸 🥊 🥋 🥅 ⛳ ⛸️
🎣 🤿 🎽 🎿 🛷 🥌 🎯 🪀 🪁 🔫 🎱 🔮 🪄 🎮 🕹️ 🎰 🎲 🧩 🧸 🪅 🪆 ♠️ ♥️ ♦️
♣️ ♟️ 🃏 🀄 🎴 🎭 🖼️ 🎨 🧵 🪡 🧶 🪢`,
  objects: `👓 🕶️ 🥽 🥼 🦺 👔 👕 👖 🧣 🧤 🧥 🧦 👗 👘 🥻 🩱 🩲 🩳 👙 👚 👛 👜 👝 🛍️
🎒 🩴 👞 👟 🥾 🥿 👠 👡 🩰 👢 👑 👒 🎩 🎓 🧢 🪖 ⛑️ 📿 💄 💍 💎 🔇 🔈 🔉
🔊 📢 📣 📯 🔔 🔕 🎼 🎵 🎶 🎙️ 🎚️ 🎛️ 🎤 🎧 📻 🎷 🎺 🪗 🎸 🎹 🎻 🪕 🥁 🪘
📱 📲 ☎️ 📞 📟 📠 🔋 🔌 💻 🖥️ 🖨️ ⌨️ 🖱️ 🖲️ 💽 💾 💿 📀 🧮 🎥 🎞️ 📽️ 🎬 📺
📷 📸 📹 📼 🔍 🔎 🕯️ 💡 🔦 🏮 🪔 📔 📕 📖 📗 📘 📙 📚 📓 📒 📃 📜 📄 📰
🗞️ 📑 🔖 🏷️ 🪙 💰 💴 💵 💶 💷 💸 💳 🧾 💹 ✉️ 📧 📨 📩 📤 📥 📦 📫 📪 📬
📭 📮 🗳️ ✏️ ✒️ 🖋️ 🖊️ 🖌️ 🖍️ 📝 💼 📁 📂 🗂️ 📅 📆 🗒️ 🗓️ 📇 📈 📉 📊 📋 📌
📍 📎 🖇️ 📏 📐 ✂️ 🗃️ 🗄️ 🗑️ 🔒 🔓 🔏 🔐 🔑 🗝️ 🔨 🪓 ⛏️ ⚒️ 🛠️ 🗡️ ⚔️ 💣 🪃
🏹 🛡️ 🪚 🔧 🪛 🔩 ⚙️ 🗜️ ⚖️ 🦯 🔗 ⛓️ 🪝 🧰 🧲 🪜 ⚗️ 🧪 🧫 🧬 🔬 🔭 📡 💉
🩸 💊 🩹 🩺 🚪 🛗 🪞 🪟 🛏️ 🛋️ 🪑 🚽 🪠 🚿 🛁 🪤 🪒 🧴 🧷 🧹 🧺 🧻 🪣 🧼
🪥 🧽 🧯 🛒 🚬 ⚰️ 🪦 ⚱️ 🧿 🗿 🪧`,
  symbols: `🏧 🚮 🚰 ♿ 🚹 🚺 🚻 🚼 🚾 🛂 🛃 🛄 🛅 ⚠️ 🚸 ⛔ 🚫 🚳 🚭 🚯 🚱 🚷 📵 🔞
☢️ ☣️ ⬆️ ↗️ ➡️ ↘️ ⬇️ ↙️ ⬅️ ↖️ ↕️ ↔️ ↩️ ↪️ ⤴️ ⤵️ 🔃 🔄 🔙 🔚 🔛 🔜 🔝 🛐
⚛️ 🕉️ ✡️ ☸️ ☯️ ✝️ ☦️ ☪️ ☮️ 🕎 🔯 ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ ⛎
🔀 🔁 🔂 ▶️ ⏩ ⏭️ ⏯️ ◀️ ⏪ ⏮️ 🔼 ⏫ 🔽 ⏬ ⏸️ ⏹️ ⏺️ ⏏️ 🎦 🔅 🔆 📶 📳 📴
⚧️ ✖️ ➕ ➖ ➗ ♾️ ‼️ ⁉️ ❓ ❔ ❕ ❗ 〰️ 💱 💲 ⚕️ ♻️ ⚜️ 🔱 📛 🔰 ⭕ ✅ ☑️
✔️ ❌ ❎ ➰ ➿ 〽️ ✳️ ✴️ ❇️ ©️ ®️ ™️ #️⃣ *️⃣ 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣
🔟 🔠 🔡 🔢 🔣 🔤 🅰️ 🆎 🅱️ 🆑 🆒 🆓 ℹ️ 🆔 Ⓜ️ 🆕 🆖 🅾️ 🆗 🅿️ 🆘 🆙 🆚 🈁
🈂️ 🈷️ 🈶 🈯 🉐 🈹 🈚 🈲 🉑 🈸 🈴 🈳 ㊗️ ㊙️ 🈺 🈵 🔴 🟠 🟡 🟢 🔵 🟣 🟤 ⚫
⚪ 🟥 🟧 🟨 🟩 🟦 🟪 🟫 ⬛ ⬜ ◼️ ◻️ ◾ ◽ ▪️ ▫️ 🔶 🔷 🔸 🔹 🔺 🔻 💠 🔘
🔳 🔲 🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️`,
}

/** The glyph each built-in category's tab shows, an emoji of the category that reads as its name. */
const GLYPHS: Readonly<Record<EmojiCategoryId, string>> = {
  smileys: '😀',
  people: '👋',
  animals: '🐶',
  food: '🍎',
  travel: '🚗',
  activities: '⚽',
  objects: '💡',
  symbols: '🔣',
}

/** The built-in categories' ids, in the table's order. */
const IDS: readonly EmojiCategoryId[] = [
  'smileys',
  'people',
  'animals',
  'food',
  'travel',
  'activities',
  'objects',
  'symbols',
]

let split: ReadonlyMap<EmojiCategoryId, readonly string[]> | null = null

/** The built-in table, split into lists on first use. */
function builtIn(id: EmojiCategoryId): readonly string[] {
  split ??= new Map(IDS.map((each) => [each, TABLE[each].trim().split(/\s+/)]))
  return split.get(id) ?? []
}

/** One group of emoji a picker offers: a stable id, its name, and its emoji in the order they are drawn. */
export interface EmojiCategory {
  id: string
  label: string
  emojis: readonly string[]
}

/** A category as a renderer draws it: its tab shows `glyph`. */
export interface EmojiPickerCategory extends EmojiCategory {
  glyph: string
}

/**
 * The words EmojiPicker writes: the name of its row of categories and the name
 * of each built-in category. The member's `messages` prop has this shape.
 */
export interface EmojiPickerWords {
  categories: string
  smileys: string
  people: string
  animals: string
  food: string
  travel: string
  activities: string
  objects: string
  symbols: string
}

export const EMOJI_PICKER_WORDS: EmojiPickerWords = {
  categories: 'Emoji categories',
  smileys: 'Smileys and emotion',
  people: 'People and body',
  animals: 'Animals and nature',
  food: 'Food and drink',
  travel: 'Travel and places',
  activities: 'Activities',
  objects: 'Objects',
  symbols: 'Symbols and flags',
}

/** EmojiPicker's words: the app's, or the English defaults. */
export function emojiPickerWords(messages?: EmojiPickerWords): EmojiPickerWords {
  return messages ?? EMOJI_PICKER_WORDS
}

/** The emoji in a row of the grid. The grid has this many columns at every width. */
export const EMOJI_COLUMNS = 8

/**
 * The categories a picker shows: the caller's, or the built-in table named in
 * `messages`. A category with no emoji is left out, and so is an emoji listed
 * twice in one category after its first place. A caller's category shows its
 * first emoji on its tab.
 */
export function emojiPickerModel(
  categories?: readonly EmojiCategory[],
  messages?: EmojiPickerWords,
): EmojiPickerCategory[] {
  const words = emojiPickerWords(messages)
  const given: EmojiPickerCategory[] =
    categories === undefined
      ? IDS.map((id) => ({ id, label: words[id], emojis: builtIn(id), glyph: GLYPHS[id] }))
      : categories.map((category) => {
          const emojis = [...new Set(category.emojis)]
          return { id: category.id, label: category.label, emojis, glyph: emojis[0] ?? '' }
        })
  return given.filter((category) => category.emojis.length > 0)
}

/** Whether a picker given these categories (the built-in table when none) offers the emoji. */
export function offersEmoji(
  categories: readonly EmojiCategory[] | undefined,
  emoji: string,
): boolean {
  if (categories !== undefined)
    return categories.some((category) => category.emojis.includes(emoji))
  return IDS.some((id) => builtIn(id).includes(emoji))
}

/** A category's emoji as the rows of the grid, `EMOJI_COLUMNS` to a row; the last row may be short. */
export function emojiRows(emojis: readonly string[]): { key: number; emojis: string[] }[] {
  const rows: { key: number; emojis: string[] }[] = []
  for (let at = 0; at < emojis.length; at += EMOJI_COLUMNS) {
    rows.push({ key: at, emojis: emojis.slice(at, at + EMOJI_COLUMNS) })
  }
  return rows
}

/**
 * The cell a key moves to from the cell at `at`, in a grid of `count` emoji
 * `EMOJI_COLUMNS` wide, or `undefined` for a key the grid does not take. The
 * arrows that point along a row follow the reading direction, so in a
 * right-to-left page the arrow that points left moves to the next emoji; they
 * run on past the end of a row into the next. Up and Down move a row. Down
 * from a cell with no cell below it moves to the last emoji when there is a
 * row below, as the last row may be short. Home and End move to the start and
 * the end of the row, and with Control to the first and the last emoji. A move
 * stops at either end and does not wrap.
 */
export function emojiGridStep(
  key: string,
  at: number,
  count: number,
  direction: 'ltr' | 'rtl',
  control = false,
): number | undefined {
  const last = count - 1
  const rowStart = at - (at % EMOJI_COLUMNS)
  if (key === 'Home') return control ? 0 : rowStart
  if (key === 'End') return control ? last : Math.min(rowStart + EMOJI_COLUMNS - 1, last)
  if (control) return undefined
  const forward = direction === 'rtl' ? -1 : 1
  switch (key) {
    case 'ArrowRight':
      return Math.min(last, Math.max(0, at + forward))
    case 'ArrowLeft':
      return Math.min(last, Math.max(0, at - forward))
    case 'ArrowDown':
      if (at + EMOJI_COLUMNS <= last) return at + EMOJI_COLUMNS
      return rowStart + EMOJI_COLUMNS <= last ? last : at
    case 'ArrowUp':
      return at - EMOJI_COLUMNS >= 0 ? at - EMOJI_COLUMNS : at
    default:
      return undefined
  }
}

/**
 * The tab a key moves to from the tab at `at`, of `count` tabs, or `undefined`
 * for a key the row does not take. The arrows follow the reading direction and
 * wrap at the ends, and Home and End move to the first and the last tab, as in
 * WAI-ARIA's tabs pattern.
 */
export function emojiTabStep(
  key: string,
  at: number,
  count: number,
  direction: 'ltr' | 'rtl',
): number | undefined {
  const forward = direction === 'rtl' ? -1 : 1
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  if (key === 'ArrowRight') return (at + forward + count) % count
  if (key === 'ArrowLeft') return (at - forward + count) % count
  return undefined
}

/** The parts of a keyboard event the picker's keys read, which a DOM event and React's both have. */
export interface EmojiKeyEvent {
  readonly key: string
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly altKey: boolean
  readonly shiftKey: boolean
  readonly currentTarget: EventTarget | null
  preventDefault(): void
}

/** The elements of a composite that a key moves between, and where the focused one is among them. */
function siblings(event: EmojiKeyEvent, around: string, items: string) {
  const item = event.currentTarget
  if (!(item instanceof HTMLElement)) return null
  const composite = item.closest(around)
  if (composite === null) return null
  const all = Array.from(composite.querySelectorAll<HTMLElement>(items))
  const at = all.indexOf(item)
  return at === -1 ? null : { composite, all, at }
}

/**
 * A key on an emoji of the grid: focus moves to the emoji `emojiGridStep`
 * names and `moved` is called with its index, so the grid keeps that emoji as
 * its one tab stop. A key with Alt, Meta or Shift is left to the browser, and
 * so is Control with any key but Home and End.
 */
export function roveEmojiGrid(event: EmojiKeyEvent, moved: (index: number) => void): void {
  if (event.metaKey || event.altKey || event.shiftKey) return
  const found = siblings(event, '[role="grid"]', '[data-emoji-picker-part="emoji"]')
  if (found === null) return
  const target = emojiGridStep(
    event.key,
    found.at,
    found.all.length,
    readDirection(found.composite),
    event.ctrlKey,
  )
  if (target === undefined) return
  event.preventDefault()
  found.all[target]?.focus()
  moved(target)
}

/**
 * A key on a tab of the category row: focus moves to the tab `emojiTabStep`
 * names and `choose` is called with its index, so the grid shows that
 * category as focus arrives, as in a tab list that follows focus.
 */
export function roveEmojiTabs(event: EmojiKeyEvent, choose: (index: number) => void): void {
  if (event.metaKey || event.altKey || event.shiftKey || event.ctrlKey) return
  const found = siblings(event, '[role="tablist"]', '[role="tab"]')
  if (found === null) return
  const target = emojiTabStep(event.key, found.at, found.all.length, readDirection(found.composite))
  if (target === undefined) return
  event.preventDefault()
  found.all[target]?.focus()
  choose(target)
}
