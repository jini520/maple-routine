// 웹 유틸리티. 홈의 분류와 도구 카드, 판매 분배금 계산기의 카드다. 입력 상태와 정산 금액은 앱과 같은 core `useItemSplit` 이 내고
// (그쪽 시험은 core `features/item-split`), 여기서는 웹이 그 상태를 어느 카드에 어떻게 그리는지 본다.
import type { ItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ItemSplitBody } from '../../templates/ItemSplitBody'
import { UtilityHomeBody } from '../../templates/UtilityHomeBody'
import { ItemSplitResultCard, ItemSplitSaleCard, ItemSplitShareCard } from '../ItemSplitCards'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

function split(patch: Partial<ItemSplit> = {}): ItemSplit {
  return {
    unit: 'base',
    selectUnit: noop,
    saleText: '',
    typeSale: noop,
    addSale: noop,
    clearSale: noop,
    salePriceMeso: 0,
    mode: '기본',
    selectMode: noop,
    partySize: 2,
    setPartySize: noop,
    percentText: '50',
    typePercent: noop,
    saleFeePercent: 3,
    setSaleFeePercent: noop,
    splitFeePercent: 3,
    setSplitFeePercent: noop,
    transfer: null,
    ...patch,
  }
}

describe('UtilityHomeBody', () => {
  // 앱 유틸리티 탭과 같은 차례다. MASPI 는 시세를 보는 도구라 두 계산기와 다른 분류다.
  it('`데이터` 분류의 MASPI 가 `계산기` 분류의 두 계산기보다 앞이다', () => {
    const page = html(<UtilityHomeBody faq={null} />)
    const order = ['데이터', 'MASPI', '계산기', '판매 분배금 계산기', '주간 보스 수입 계산기'].map((text) => page.indexOf(`>${text}<`))

    expect(order.every((at) => at >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('도구 카드는 그 도구 페이지로 가는 링크다', () => {
    const page = html(<UtilityHomeBody faq={null} />)

    expect(page).toMatch(/<a [^>]*href="\/utility\/maspi"/)
    expect(page).toMatch(/<a [^>]*href="\/utility\/item-split"/)
    expect(page).toMatch(/<a [^>]*href="\/utility\/boss-profit-calculator"/)
  })
})

describe('판매 분배금 계산기', () => {
  // 앱은 네 카드를 한 줄씩 쌓는다. 웹은 넓은 폭이라 입력 카드를 왼쪽에 쌓고 결과를 오른쪽에 둔다.
  it('왼쪽에 판매가 · 분배 방식 · 경매장 수수료를 쌓고 정산 금액은 그 뒤 오른쪽 열이다', () => {
    const page = html(<ItemSplitBody faq={null} split={split()} onCopy={noop} />)
    const order = ['판매가', '분배 방식', '경매장 수수료', '정산 금액'].map((title) => page.indexOf(`>${title}<`))

    expect(order.every((at) => at >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  // 지울 값이 없을 때 `초기화` 가 서 있으면 눌러도 아무 일이 없다.
  it('`초기화` 는 판매가가 있을 때만 선다', () => {
    expect(html(<ItemSplitSaleCard split={split()} />)).not.toContain('초기화')
    expect(html(<ItemSplitSaleCard split={split({ saleText: '3300000000', salePriceMeso: 3_300_000_000 })} />)).toContain('초기화')
  })

  it('판매가 칸은 친 글자를 쉼표로 띄워 보이고 위에 억 · 만 읽기를 둔다', () => {
    const card = html(<ItemSplitSaleCard split={split({ saleText: '3300000000', salePriceMeso: 3_300_000_000 })} />)

    expect(card).toMatch(/<input[^>]*aria-label="판매가"[^>]*value="3,300,000,000"/)
    expect(card).toContain('>33억<')
  })

  it('억 단위를 고르면 칸 옆 단위 글자가 `억 메소` 다', () => {
    const card = html(<ItemSplitSaleCard split={split({ unit: 'eok', saleText: '33', salePriceMeso: 3_300_000_000 })} />)

    expect(card).toContain('>억 메소<')
  })

  // 비율은 `나 : 나머지` 두 쪽이라 파티원 수가 들어가지 않는다.
  it('분배 방식이 비율이면 파티 인원 스테퍼 대신 내 몫 % 칸이 선다', () => {
    const even = html(<ItemSplitShareCard split={split()} />)
    const ratio = html(<ItemSplitShareCard split={split({ mode: '비율', percentText: '40' })} />)

    expect(even).toContain('aria-label="분배 파티원 수"')
    expect(even).toContain('최대 6명')
    expect(ratio).not.toContain('aria-label="분배 파티원 수"')
    expect(ratio).toMatch(/<input[^>]*aria-label="분배 비율 내 몫"[^>]*value="40"/)
  })

  // 안내 글이 선 자리에는 복사할 금액이 없다.
  it('정산 금액 카드는 판매가 없음 · 혼자 · 금액을 가르고, 금액일 때만 복사 단추가 선다', () => {
    const empty = html(<ItemSplitResultCard salePriceMeso={0} transfer={null} onCopy={noop} />)
    const alone = html(<ItemSplitResultCard salePriceMeso={1_000_000_000} transfer={null} onCopy={noop} />)
    const amount = html(<ItemSplitResultCard salePriceMeso={3_300_000_000} transfer={1_624_873_096} onCopy={noop} />)

    expect(empty).toContain('판매가를 입력하세요')
    expect(alone).toContain('혼자서는 나눌 것이 없습니다')
    expect([empty, alone].some((card) => card.includes('정산 금액 복사'))).toBe(false)
    expect(amount).toContain('>1,624,873,096<')
    expect(amount).toContain('16억 2487만 3096')
    expect(amount).toMatch(/<button[^>]*aria-label="정산 금액 복사"/)
  })
})
