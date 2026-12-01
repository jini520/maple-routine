// 웹 가계부 창의 지출 폼. 값과 저장할 기록은 앱과 같은 core 훅이 내고(그쪽 시험은 core `spend-forms.spec`), 여기서는 웹이 480 창의 칸에
// 펼칠 때 정한 것을 본다. 지출 분류 고르기의 열린 칸, 아이템 구매의 관세 · 보관 체크, 수입 이전 줄의 체크, 메소마켓의 억 단위 칸과 지출 ·
// 수입 글자다.
import { tariffOptions } from '@maple-routine/core/features/cashbook/item-buy-form'
import { spendCategories } from '@maple-routine/core/lib/cashbook/categories'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { BossIncomeTransferForm } from '../BossIncomeTransferForm'
import { CashbookCategoryPicker } from '../CashbookCategoryPicker'
import { WEB_SPEND_KEYS, isWebSpendRecord } from '../CashbookModal'
import { EtcSpendForm } from '../EtcForms'
import { ItemBuyForm } from '../ItemBuyForm'
import { MesoMarketExchangeForm } from '../MesoMarketExchangeForm'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

const characters = [
  { ocid: 'ocid-eunho', name: '강은호', level: 287, worldKey: 'scania' },
  { ocid: 'ocid-sena', name: '세나', level: 270, worldKey: 'scania' },
]
const accounts = [{ accountId: 'account-1', label: '메이플 ID 1' }]

function spend(over: Partial<SpendRecord>): SpendRecord {
  return {
    id: 'spend-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-eunho',
    spentOn: '2026-11-26',
    category: 'etc',
    item: null,
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: null,
    mesoAmount: null,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    ...over,
  }
}

/** `data-cashbook-category` 칸 하나의 마크업 */
function tile(markup: string, key: string): string {
  const start = markup.lastIndexOf('<button', markup.indexOf(`data-cashbook-category="${key}"`))
  return markup.slice(start, markup.indexOf('</button>', start))
}

describe('지출 분류 고르기', () => {
  // 웹에 폼이 있는 지출만 눌린다. 나머지 분류를 누르면 아무 일이 없어 흐리게 잠근다.
  it('웹이 여는 지출 분류만 눌리고 나머지는 흐리다', () => {
    const markup = html(<CashbookCategoryPicker categories={spendCategories()} openKeys={WEB_SPEND_KEYS} onSelect={noop} />)
    for (const key of WEB_SPEND_KEYS) expect(tile(markup, key)).not.toContain('disabled')
    expect(tile(markup, 'content')).toContain('disabled')
  })

  // 수입 이전 · 환전은 `기타` 로 저장된다. 분류만 보고 열면 그 기록이 웹에 없는 폼이거나 기타 폼으로 열린다.
  it('웹에 그 폼이 있는 지출 기록만 고쳐 열 수 있다', () => {
    const transfer = { receiverOcid: 'ocid-sena', transferMeso: 1, feePercent: 3, feeAuto: true }
    expect(isWebSpendRecord(spend({ transfer }))).toBe(true)
    expect(isWebSpendRecord(spend({ category: 'item_purchase' }))).toBe(true)
    expect(isWebSpendRecord(spend({ category: 'content' }))).toBe(false)
  })
})

describe('아이템 구매 폼', () => {
  // 새 기록의 종류는 장비라 관세 줄이 선다. 아이템을 고르기 전에는 인벤토리에 보관할 곳이 없다.
  it('새 구매는 구매 비용 · 관세 줄과 메모가 서고, 보관 체크는 흐린 채 꺼져 있다', () => {
    const markup = html(<ItemBuyForm dateKey="2026-11-26" characters={characters} onSave={noop} onClose={noop} />)
    expect(markup).toContain('aria-label="구매 비용"')
    expect(markup).toMatch(new RegExp(`aria-label="관세"[\\s\\S]*>${tariffOptions()[0]}<[\\s\\S]*>${tariffOptions()[1]}<`))
    expect(markup).toContain('aria-label="메모"')
    expect(markup).toMatch(/role="checkbox" aria-checked="false" aria-label="인벤토리에 보관" disabled=""/)
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>저장/)
  })
})

describe('지출 기타 폼', () => {
  it('메포로 적은 기록을 고쳐 열면 금액 · 시세 줄과 수정 · 삭제가 선다', () => {
    const record = spend({ item: '메이플 포인트 상자', pointAmount: 9_000, pointPer100mMeso: 2_500, quantity: 3, mesoMarketFeePercent: 0 })
    const markup = html(<EtcSpendForm editing={record} dateKey="2026-11-26" characters={characters} accounts={accounts} lastPointRate={null} onSave={noop} onDelete={noop} onClose={noop} />)
    expect(markup).toMatch(/aria-label="금액"[^>]*value="3,000"/)
    expect(markup).toMatch(/aria-label="시세 · 1억당"[^>]*value="2,500"/)
    expect(markup).toContain('>수정<')
    expect(markup).toContain('>삭제<')
  })
})

describe('주간 보스 수입 이전 폼', () => {
  // 체크는 칸 이름 옆에 작게 선다. 보내는 캐릭터가 없으면 채울 결정석 몫이 없다.
  it('새 기록은 옮길 메소 줄의 체크가 흐린 채 꺼져 있고 저장을 못 누른다', () => {
    const markup = html(<BossIncomeTransferForm dateKey="2026-11-26" characters={characters} lastBossIncomeTransfers={{}} onSave={noop} onClose={noop} />)
    expect(markup).toMatch(/role="checkbox" aria-checked="false" aria-label="이번주 보스 수입 옮기기" disabled=""/)
    expect(markup.indexOf('옮길 메소')).toBeLessThan(markup.indexOf('이번주 보스'))
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>저장/)
  })

  it('고쳐 열면 보내는 · 받는 캐릭터와 옮긴 메소가 서고 체크는 꺼져 있다', () => {
    const transfer = { receiverOcid: 'ocid-sena', transferMeso: 2_000_000_000, feePercent: 3, feeAuto: false }
    const markup = html(
      <BossIncomeTransferForm
        editing={spend({ item: '주간 보스 수입 이전', quantity: 1, mesoAmount: 60_000_000, transfer })}
        dateKey="2026-11-26"
        characters={characters}
        lastBossIncomeTransfers={{}}
        onSave={noop}
        onDelete={noop}
        onClose={noop}
      />,
    )
    expect(markup).toContain('강은호')
    expect(markup).toContain('세나')
    expect(markup).toMatch(/aria-label="옮길 메소"[^>]*value="2,000,000,000"/)
    expect(markup).toContain('aria-checked="false" aria-label="이번주 보스 수입 옮기기"')
  })
})

describe('메소마켓 환전 수수료 폼', () => {
  // 메소마켓은 1억 단위로 거래해 칸은 억 수를 받지만, 떠나 있는 칸은 다른 메소 줄처럼 메소로 보인다.
  it('판매만 적은 기록을 고쳐 열면 판매 메소가 메소로 서고, 구매는 비어 있으며 큰 숫자 위에 지출 · 수입이 선다', () => {
    const exchange = { soldMeso: 3_000_000_000, sellPointPer100mMeso: 2_500, boughtMeso: null, buyPointPer100mMeso: null, mesoMarketFeePercent: 0 }
    const markup = html(
      <MesoMarketExchangeForm
        editing={spend({ ocid: null, accountId: 'account-1', item: '메소마켓 환전 수수료', quantity: 1, mesoAmount: 0, exchange })}
        dateKey="2026-11-26"
        accounts={accounts}
        lastPointRate={null}
        onSave={noop}
        onDelete={noop}
        onClose={noop}
      />,
    )
    expect(markup).toContain('메이플 ID 1')
    expect(markup).toMatch(/aria-label="판매 메소"[^>]*value="3,000,000,000"/)
    expect(markup).toMatch(/aria-label="구매 메소"[^>]*value=""/)
    expect(markup).toMatch(/aria-label="본 월드 시세 · 1억당"[^>]*value="2,500"/)
    expect(markup).toMatch(/>(지출|수입)<\/p>/)
  })
})
