/** Search over the help centre: every word of the query must be in the title, summary or body. */

export interface Searchable {
  slug: string
  title: string
  summary: string
  body: string
}

export function words(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0)
}

/** The articles that hold every word, those with a word in the title first. */
export function searchArticles<T extends Searchable>(articles: readonly T[], query: string): T[] {
  const terms = words(query)
  if (terms.length === 0) return [...articles]
  const scored = articles
    .map((article, index) => {
      const title = article.title.toLowerCase()
      const rest = `${article.summary} ${article.body}`.toLowerCase()
      if (!terms.every((term) => title.includes(term) || rest.includes(term))) return null
      const score = terms.filter((term) => title.includes(term)).length
      return { article, score, index }
    })
    .filter((hit) => hit !== null)
  scored.sort((a, b) => b.score - a.score || a.index - b.index)
  return scored.map((hit) => hit.article)
}

/** The sentence of a body that holds the first word found, for a result's second line. */
export function excerpt(article: Searchable, query: string): string {
  const terms = words(query)
  if (terms.length === 0) return article.summary
  const plain = article.body.replace(/[#*`>|]/g, ' ').replace(/\s+/g, ' ')
  const sentences = plain.split(/(?<=[.?!])\s+/)
  const found = sentences.find((sentence) =>
    terms.some((term) => sentence.toLowerCase().includes(term)),
  )
  if (found === undefined || terms.some((term) => article.summary.toLowerCase().includes(term)))
    return article.summary
  return found.length > 180 ? `${found.slice(0, 177)}…` : found
}
