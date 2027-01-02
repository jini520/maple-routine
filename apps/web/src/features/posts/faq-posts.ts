import { faqSheetOf, FAQ_SHEET_KEYS } from '@maple-routine/core/lib/faq/faqs'
import type { FaqItem } from '@maple-routine/core/types/faq'
import type { FaqsTable } from '@maple-routine/core/types/game-data'

/** 자주 묻는 질문 페이지의 묶음 하나 */
export interface FaqPost {
  readonly key: string
  readonly title: string
  readonly items: readonly FaqItem[]
}

/**
 * 자주 묻는 질문 페이지에 두는 묶음. 앱이 쓰는 묶음 가운데 문항이 있는 것이고 서버 표의 차례다. 앱의 key 목록에 없는 묶음은 앱이 쓰지 않는
 * 묶음이라 두지 않는다.
 *
 * @example const sheets = faqPostsOf(table)
 */
export function faqPostsOf(table: FaqsTable): FaqPost[] {
  const keys = new Set<string>(FAQ_SHEET_KEYS)
  return table.faqSheets.flatMap(({ key }) => {
    const sheet = keys.has(key) ? faqSheetOf(table, key) : null
    return sheet === null ? [] : [{ key, ...sheet }]
  })
}
