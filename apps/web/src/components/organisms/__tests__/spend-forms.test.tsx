// 웹 가계부 창의 지출 폼. 값과 저장할 기록은 앱과 같은 core 훅이 내고(그쪽 시험은 core `spend-forms.spec` · `catalog-spend-form.spec`),
// 여기서는 웹이 480 창의 칸에 펼칠 때 정한 것을 본다. 지출 분류 고르기의 열린 칸, 항목 격자와 고친 항목의 칸 줄, 아이템 구매의 관세 · 보관
// 체크, 수입 이전 줄의 체크, 메소마켓의 억 단위 칸과 지출 · 수입 글자다.
import { catalogTilePrice } from '@maple-routine/core/features/cashbook/catalog-spend-form'
import { tariffOptions } from '@maple-routine/core/features/cashbook/item-buy-form'
import { spendCategories } from '@maple-routine/core/lib/cashbook/categories'
import { findSpendChoice, spendGroupsOf, spendRewardCoins, spendRewardItemKeys } from '@maple-routine/core/lib/cashbook/spend-catalog'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { BossIncomeTransferForm } from '../BossIncomeTransferForm'
import { CashbookCategoryPicker } from '../CashbookCategoryPicker'
import { WEB_SPEND_KEYS, isWebSpendRecord } from '../CashbookModal'
import { CatalogSpendForm } from '../CatalogSpendForm'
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
    expect(tile(markup, 'symbol')).toContain('disabled')
  })

  // 수입 이전 · 환전은 `기타` 로 저장된다. 분류만 보고 열면 그 기록이 웹에 없는 폼이거나 기타 폼으로 열린다.
  it('웹에 그 폼이 있는 지출 기록만 고쳐 열 수 있다', () => {
    const transfer = { receiverOcid: 'ocid-sena', transferMeso: 1, feePercent: 3, feeAuto: true }
    expect(isWebSpendRecord(spend({ transfer }))).toBe(true)
    expect(isWebSpendRecord(spend({ category: 'content' }))).toBe(true)
    expect(isWebSpendRecord(spend({ category: 'hexa_matrix' }))).toBe(false)
  })
})

describe('항목을 고르는 지출 폼', () => {
  /** 창 머리 대신 이름과 돌아가는 길이 있는지만 적는다 */
  const head = (title: string, back: (() => void) | null) => <h2 data-back={back !== null}>{title}</h2>
  const shared = { dateKey: '2026-11-26', characters, accounts, lastPointRate: null, lastEpicDungeonRewards: {}, head, onSave: noop, onClose: noop }

  // 항목마다 값이 정해져 있어 타일 아래에 그 값이 선다. 고르기 전에는 저장할 것이 없어 바닥 줄도 없다.
  it('새 기록은 분류 이름 머리 아래 묶음 이름과 값을 단 타일 격자가 서고 저장 줄이 없다', () => {
    const markup = html(<CatalogSpendForm category="content" {...shared} />)
    expect(markup).toContain('<h2 data-back="false">컨텐츠</h2>')
    for (const group of spendGroupsOf('content', '2026-11-26')) {
      expect(markup).toContain(`>${group.group}</span>`)
      for (const choice of group.choices) {
        const price = catalogTilePrice(choice.items)
        expect(markup).toMatch(new RegExp(`data-spend-tile="${choice.key}"[\\s\\S]*?>${choice.label}<${price === null ? '' : `[\\s\\S]*?>${price}<`}`))
      }
    }
    expect(markup).not.toContain('>저장<')
  })

  // 에픽던전은 형태마다 단계를 따로 사고, 산 단계가 주화를 준다. 고쳐 열면 그 단계와 주화 개수가 그대로 서야 한다.
  it('에픽던전 기록을 고쳐 열면 머리가 던전 이름이고 형태마다 산 단계 · 주화 개수 · 시세가 선다', () => {
    const highMountain = spendGroupsOf('content', '2026-11-26')[0]!.choices[0]!
    const tierByForm = { exp: '1단계', sol_erda: '2단계' }
    const record = spend({
      category: 'content',
      item: highMountain.label,
      formItemKeys: spendRewardItemKeys(highMountain, tierByForm),
      quantity: 1,
      pointAmount: 37_500,
      pointPer100mMeso: 2_500,
      mesoMarketFeePercent: 0,
    })
    const markup = html(<CatalogSpendForm category="content" {...shared} editing={record} onDelete={noop} />)
    expect(markup).toContain(`<h2 data-back="true">${highMountain.label}</h2>`)
    expect(markup).toMatch(/aria-label="경험치"[\s\S]*?aria-checked="true"[^>]*>1단계</)
    expect(markup).toMatch(/aria-label="솔 에르다"[\s\S]*?aria-checked="true"[^>]*>2단계</)
    expect(markup).toMatch(new RegExp(`>${spendRewardCoins(highMountain, tierByForm)}</span><span[^>]*>개</span>`))
    expect(markup).toMatch(/aria-label="시세 · 1억당"[^>]*value="2,500"/)
    expect(markup).toContain('>수정<')
  })

  // 상한이 있는 수량은 스테퍼다. 상한에 닿으면 `+` 를 막아 하루 한도를 넘긴 수량이 적히지 않는다.
  it('상한까지 적은 몬스터 파크를 고쳐 열면 수량 스테퍼의 + 가 막혀 있다', () => {
    const monsterPark = findSpendChoice('content', 'monster_park')!.item
    const record = spend({ category: 'content', item: monsterPark.name, itemKey: monsterPark.key, quantity: monsterPark.maxQuantity!, pointAmount: monsterPark.unitPrice! * monsterPark.maxQuantity!, pointPer100mMeso: 2_500 })
    const markup = html(<CatalogSpendForm category="content" {...shared} editing={record} />)
    expect(markup).toMatch(/aria-label="수량 하나 늘리기" disabled=""/)
    expect(markup).toMatch(new RegExp(`role="group" aria-label="수량"[\\s\\S]*?value="${monsterPark.maxQuantity}"`))
  })

  // 경매장 값인 버프는 적을 때 개당 가격을 친다. 고쳐 열면 총액을 수량으로 나눈 값이 서야 다시 저장해도 총액이 그대로다.
  it('경매장 값으로 적은 버프를 고쳐 열면 개당 가격 · 수량 칸이 서고 시세 줄은 없다', () => {
    const potion = findSpendChoice('buff', 'boss_killer_potion')!.item
    const record = spend({ category: 'buff', item: potion.name, itemKey: potion.key, quantity: 3, mesoAmount: 30_000_000 })
    const markup = html(<CatalogSpendForm category="buff" {...shared} editing={record} />)
    expect(markup).toMatch(/aria-label="개당 가격"[^>]*value="10,000,000"/)
    expect(markup).toMatch(/aria-label="수량"[^>]*value="3"/)
    expect(markup).not.toContain('시세 · 1억당')
  })

  // 매지컬 주문서는 축 둘을 골라 항목 하나를 정한다. 고쳐 열면 그 항목의 축 값이 각각 골라져 있다.
  it('매지컬 주문서를 고쳐 열면 능력치 · 무기 줄에 그 항목의 값이 골라져 있다', () => {
    const magical = spendGroupsOf('scroll', '2026-11-26')
      .flatMap((group) => group.choices)
      .find((choice) => choice.label === '매지컬 주문서')!
    const item = magical.items.find((each) => each.options?.무기 === '두손무기' && each.options?.능력치 === '공격력')!
    const record = spend({ category: 'scroll', item: item.name, itemKey: item.key, quantity: 1, mesoAmount: item.unitPrice })
    const markup = html(<CatalogSpendForm category="scroll" {...shared} editing={record} />)
    expect(markup).toMatch(/aria-label="능력치"[\s\S]*?aria-checked="true"[^>]*>공격력</)
    expect(markup).toMatch(/aria-label="무기"[\s\S]*?aria-checked="true"[^>]*>두손무기</)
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
