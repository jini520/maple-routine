import type { SpendCategoryKey } from '../../lib/cashbook/categories'
import type { SpendRecord } from '../../storage/spend'

/**
 * 지출 기록을 고쳐 열 폼의 분류. 주간 보스 수입 이전 · 메소마켓 환전 수수료는 `기타` 로 저장하므로 시트 입력이 있는지로 가른다.
 * 앱 시트와 웹 창이 같은 기록을 같은 폼으로 연다.
 */
export function spendFormCategoryOf(record: SpendRecord): SpendCategoryKey {
  if (record.transfer !== undefined) return 'boss_income_transfer'
  if (record.exchange !== undefined) return 'meso_market_exchange'
  return record.category
}
