/**
 * The words of a screen as another language would make them, for a view of the screen: longer,
 * or in another script. Neither is a translation. Each keeps what a translation changes for the
 * layout and nothing else.
 *
 * Longer words (`longerWords`) are the pseudo-localisation translators' tools make: about 40% more
 * letters, which is what English grows by in German, French or Finnish, with every letter that has
 * an accented form written with it, so a capital is as tall as one with a diacritic above it. Each
 * text starts with `[` and ends with `]`, so a text whose end is cut shows that it is. The words
 * stay readable: a vowel is said longer, and each letter keeps its shape.
 *
 * Thai (`thaiWords`) has marks above and below its letters, so its lines are taller than Latin
 * ones, and it puts no space between words, so a line breaks only where the browser's dictionary
 * finds a word's end. Each English word is written as a real Thai word of about its length, chosen
 * by the word, so the same word reads the same everywhere and the browser finds the words. The
 * system's fonts have no Thai letters, so the browser draws them in the device's own Thai font, as
 * it would for a person reading the product in Thai.
 *
 * Digits, punctuation and a text with no letters are left as they are, and so is a word that is
 * data rather than language: an address (`ana@meter.example`), a link, or a number with its unit
 * (`1.2M`, `0.1pts`).
 */

/** A word a view leaves as it is: an address, a link, a domain, or a number with a unit. */
const KEPT = /@|:\/\/|\p{L}\.\p{L}|\d[.,]\d/u

/** A text's words and the spaces between them: the words at even places, the spaces at odd. */
const spaced = (text: string) => text.split(/(\s+)/)

/** How many more letters a word has in the longer view, for each letter it has. */
export const LONGER_BY = 0.4

/** Each Latin letter's accented form, chosen to keep the letter's shape. */
const ACCENTED: Readonly<Record<string, string>> = {
  a: 'å',
  c: 'ç',
  d: 'ď',
  e: 'é',
  g: 'ĝ',
  h: 'ĥ',
  i: 'î',
  j: 'ĵ',
  k: 'ķ',
  l: 'ļ',
  n: 'ñ',
  o: 'ö',
  r: 'ŕ',
  s: 'š',
  t: 'ţ',
  u: 'ü',
  w: 'ŵ',
  y: 'ý',
  z: 'ž',
  A: 'Å',
  C: 'Ç',
  D: 'Ď',
  E: 'É',
  G: 'Ĝ',
  H: 'Ĥ',
  I: 'Î',
  J: 'Ĵ',
  K: 'Ķ',
  L: 'Ļ',
  N: 'Ñ',
  O: 'Ö',
  R: 'Ŕ',
  S: 'Š',
  T: 'Ţ',
  U: 'Ü',
  W: 'Ŵ',
  Y: 'Ý',
  Z: 'Ž',
}

const accent = (letter: string) => ACCENTED[letter] ?? letter

const LETTERS = /\p{L}/u
const WORD = /(\p{L}+)/u
const VOWEL = /[aeiouyAEIOUY]/

/** A word with about 40% more letters, said longer on its vowels, every letter accented. */
function longerWord(word: string): string {
  const letters = [...word]
  const extra = Math.round(letters.length * LONGER_BY)
  const vowels = letters.flatMap((letter, at) => (VOWEL.test(letter) ? [at] : []))
  // A word with no vowel is said longer on every letter.
  const stretched = vowels.length > 0 ? vowels : letters.map((_letter, at) => at)
  const repeats = new Map<number, number>()
  for (let one = 0; one < extra; one += 1) {
    const at = stretched[one % stretched.length] as number
    repeats.set(at, (repeats.get(at) ?? 0) + 1)
  }
  return letters
    .map((letter, at) => {
      const accented = accent(letter)
      return accented + accented.toLowerCase().repeat(repeats.get(at) ?? 0)
    })
    .join('')
}

/** A text as the longer view draws it: its words longer and accented, between `[` and `]`. */
export function longerWords(text: string): string {
  if (!LETTERS.test(text)) return text
  const body = spaced(text)
    .map((word, at) =>
      at % 2 === 1 || KEPT.test(word)
        ? word
        : word
            .split(WORD)
            .map((part, inner) => (inner % 2 === 1 ? longerWord(part) : part))
            .join(''),
    )
    .join('')
  const start = body.length - body.trimStart().length
  const end = body.trimEnd().length
  return `${body.slice(0, start)}[${body.slice(start, end)}]${body.slice(end)}`
}

/**
 * Real Thai words, common in a product's interface. Many carry a mark above or below a letter, or
 * both, so a line of them is as tall as Thai text is.
 */
const THAI_WORDS = [
  'ที่',
  'ได้',
  'ให้',
  'ไม่',
  'และ',
  'ของ',
  'ใน',
  'มี',
  'เป็น',
  'จะ',
  'กับ',
  'แล้ว',
  'ความ',
  'การ',
  'คน',
  'ลบ',
  'ส่ง',
  'ปิด',
  'เปิด',
  'ใหม่',
  'ทีม',
  'ชื่อ',
  'ปุ่ม',
  'ราคา',
  'อีเมล',
  'เพิ่ม',
  'สร้าง',
  'เลือก',
  'บัญชี',
  'บันทึก',
  'ยกเลิก',
  'ข้อมูล',
  'รายการ',
  'ค้นหา',
  'แก้ไข',
  'ถัดไป',
  'ผู้ใช้',
  'สถานะ',
  'วันที่',
  'จำนวน',
  'สำเร็จ',
  'ลูกค้า',
  'สินค้า',
  'รายงาน',
  'ปฏิทิน',
  'สมาชิก',
  'ประวัติ',
  'หน้าจอ',
  'ตั้งค่า',
  'ภาพรวม',
  'ทั้งหมด',
  'ยืนยัน',
  'ข้อความ',
  'โครงการ',
  'หน้าแรก',
  'ผิดพลาด',
  'คำเตือน',
  'กิจกรรม',
  'เงื่อนไข',
  'ผู้ดูแล',
  'ย้อนกลับ',
  'รหัสผ่าน',
  'อัปโหลด',
  'ดาวน์โหลด',
  'ช่วยเหลือ',
  'ชำระเงิน',
  'ตัวเลือก',
  'แผนภูมิ',
  'เพิ่มเติม',
  'กำลังโหลด',
  'คำสั่งซื้อ',
  'ใบแจ้งหนี้',
  'รายละเอียด',
  'เข้าสู่ระบบ',
  'ค่าเริ่มต้น',
  'ออกจากระบบ',
  'การแจ้งเตือน',
] as const

/** The marks Thai writes above or below a letter, which take no width of their own. */
const THAI_MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/gu

/** How many letters wide a Thai word is drawn: its letters, without the marks over and under them. */
export const thaiWidth = (word: string): number => word.replace(THAI_MARK, '').length

/** FNV-1a over a word's characters: the same word always picks the same Thai word. */
function hash(word: string): number {
  let value = 0x811c9dc5
  for (let at = 0; at < word.length; at += 1) {
    value = Math.imul(value ^ word.charCodeAt(at), 0x01000193)
  }
  return value >>> 0
}

/** The Thai word that stands for an English one: one about as wide, chosen by the word. */
function thaiWord(word: string): string {
  const target = Math.max(1, Math.round([...word].length * 0.9))
  const nearest = Math.min(...THAI_WORDS.map((each) => Math.abs(thaiWidth(each) - target)))
  const near = THAI_WORDS.filter((each) => Math.abs(thaiWidth(each) - target) <= nearest + 1)
  return near[hash(word.toLowerCase()) % near.length] as string
}

/** A Latin word, with an apostrophe inside it: `don't`. */
const LATIN_WORD = /[A-Za-z\u00C0-\u024F]+(?:['’][A-Za-z\u00C0-\u024F]+)*/g

const LATIN_END = /[A-Za-z\u00C0-\u024F]$/
const LATIN_START = /^[A-Za-z\u00C0-\u024F]/

/**
 * A text as the Thai view draws it: each Latin word a Thai one, with no space between two words.
 * A space beside a number, punctuation or a word that is data stays, as Thai keeps a space between
 * phrases.
 */
export function thaiWords(text: string): string {
  LATIN_WORD.lastIndex = 0
  if (!LATIN_WORD.test(text)) return text
  const parts = spaced(text)
  const kept = parts.map((part) => KEPT.test(part))
  return parts
    .map((part, at) => {
      if (at % 2 === 0) return kept[at] ? part : part.replace(LATIN_WORD, thaiWord)
      // The spaces between two words go, as Thai writes them.
      const before = parts[at - 1] ?? ''
      const after = parts[at + 1] ?? ''
      const words =
        !kept[at - 1] && !kept[at + 1] && LATIN_END.test(before) && LATIN_START.test(after)
      return words ? '' : part
    })
    .join('')
}
