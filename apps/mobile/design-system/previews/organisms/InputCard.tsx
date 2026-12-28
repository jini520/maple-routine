import type { ReactNode } from 'react'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { cardPayoutMeso } from '@maple-routine/core/lib/drop/drop-price'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { confirmLabels } from '@maple-routine/core/lib/drop/price-card-labels'
import { mesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'

import type { Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ADELE, DEMO_DROP_PRICES, DEMO_MVP_GRADE, demoPartySize } from '../../demo'
import { InputCardLayer } from '../../parts/organisms/InputCard'

const noop = (): void => undefined

/** 검은 마법사 하드의 드롭. 데모 데이터에 판매가가 있다 */
const ITEM_KEY = 'genesis_badge'
const BOSS_KEY = 'black_mage'
const ITEM_NAME = dropItemNameOf(ITEM_KEY, ITEM_KEY)
const PRICE = mesoTextOf(DEMO_DROP_PRICES[ITEM_KEY] ?? 0)
const PARTY_SIZE = demoPartySize(ADELE.ocid, BOSS_KEY)

/** 아이템 판매 시트의 판매 대금 칸. 값 칸을 눌러 판을 올린 장면이다 */
const SALE_AMOUNT = {
  label: '판매 대금',
  context: ITEM_NAME,
  icon: 'meso',
  unit: '메소',
  reading: true,
  unitKey: 'itemSale',
  chips: MESO_QUICK_ADDS,
  value: PRICE,
} as const

/** 인벤토리 · 가계부가 드롭 한 건을 여는 가격 카드. 문구와 짜임은 core 의 드롭 가격 카드와 같다 */
const DROP_PRICE = {
  label: ITEM_NAME,
  context: `${ADELE.name} · ${bossNameOf(BOSS_KEY, BOSS_KEY)}`,
  icon: dropItemIconOf(ITEM_KEY) ?? 'meso',
  unit: '메소',
  reading: true,
  unitKey: 'dropPrice',
  chips: MESO_QUICK_ADDS,
  value: PRICE,
  share: {
    label: '분배 비율',
    mode: 'even',
    partySize: PARTY_SIZE,
    myShare: 1,
    sharesTotal: PARTY_SIZE,
    maxPartySize: getMaxPartySize(BOSS_KEY, 'hard'),
  },
  fees: {
    autoFee: { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) },
    sale: { auto: true, percent: null },
    split: { auto: true, percent: null },
  },
  payout: { label: '받는 금액', of: cardPayoutMeso },
  ...confirmLabels({ 하나: true, 마지막: true, 자리: 0, 전체: 1, 매긴것: 0, 지금매김: false }),
  exclude: { label: '기록 안함', onPress: noop },
} as const

/** 사냥 계산기 · 핸즈의 메소 획득량 칸. 머리에 넥슨 값으로 되돌리는 버튼이 선다 */
const MESO_RATE = {
  label: '메소 획득량',
  unit: '%',
  chips: COUNT_QUICK_ADDS,
  value: '149',
  headAction: { label: '인게임 데이터와 동기화', onPress: noop },
} as const

/** 카드 층이 덮는 장면 상자. 앱의 화면 한 장 자리이고, 폭은 Figma 의 입력 카드가 선 화면 폭이다 */
function Scene(props: { label: string; height: number; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-xl" style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: props.height }}>
        {props.children}
      </div>
    </div>
  )
}

export const cards: Cards = {
  InputCard: {
    height: 1770,
    width: 840,
    render: () => (
      <div className="grid grid-cols-2 items-start gap-6">
        <Scene label="판 · 판매 대금" height={400}>
          <InputCardLayer {...SALE_AMOUNT} seed={0} onConfirm={noop} onCancel={noop} initialPadOpen />
        </Scene>
        <Scene label="OS 키보드 자리 · 드롭 가격" height={540}>
          <InputCardLayer {...DROP_PRICE} seed={0} onConfirm={noop} onCancel={noop} />
        </Scene>
        <Scene label="수수료 팝오버" height={540}>
          <InputCardLayer {...DROP_PRICE} seed={0} onConfirm={noop} onCancel={noop} initialFeesOpen />
        </Scene>
        <Scene label="머리 버튼 · 메소 획득량" height={540}>
          <InputCardLayer {...MESO_RATE} seed={0} onConfirm={noop} onCancel={noop} />
        </Scene>
        <Scene label="확인의 저장을 기다림" height={540}>
          <InputCardLayer {...DROP_PRICE} seed={0} onConfirm={noop} onCancel={noop} waiting="confirm" />
        </Scene>
        <Scene label="기록 안함의 저장을 기다림" height={540}>
          <InputCardLayer {...DROP_PRICE} seed={0} onConfirm={noop} onCancel={noop} waiting="exclude" />
        </Scene>
      </div>
    ),
  },
}
