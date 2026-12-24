// 웹 보스 수입의 드롭 기록 창 · 아이템 가격 입력 창 · 가격 입력 버튼. 고르는 규칙과 가격 카드는 앱과 같은 core 함수라 앱 테스트가 지키고,
// 여기서는 웹 창이 그 결과를 어떻게 세우는지를 본다. 상자 타일의 물음표, 타일 알약이 적는 몫, 완료 줄의 굳은 난이도, `드롭 연출` 스위치의
// 방향, 미입력 배지, 미입력을 0 으로 적지 않는 목록, 다른 기간의 `ready` 를 이 기간으로 읽지 않는 것, 가격 단계의 빈 칸 글자다.
import { dropPriceCardRequest } from '@maple-routine/core/features/boss-profit/drop-price-card'
import type { DropPriceEntry } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { dropPayoutMeso, formatMesoCompact } from '@maple-routine/core/lib/drop/drop-price'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { DropPriceButton } from '../../molecules/DropPriceButton'
import { BossDropModal } from '../BossDropModal'
import { DropPriceModal, type DropPriceSource } from '../DropPriceModal'
import { PriceEntryStep } from '../PriceEntryStep'

// 자주 묻는 질문 표는 서버 그리기 값이 없는 구독이라 정적 그리기에서 비운다. 이 파일은 창의 내용을 본다.
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))

// 두 창은 스토어를 읽지 않고 배선이 넘긴 값으로 그린다. 캔버스에는 저장소가 없어 페이지 정의가 데모 값을 넘기기 때문이다. 창이 스토어를
// 직접 읽으면 이 가짜가 던져 테스트가 깨진다.
jest.mock('@maple-routine/core/features/boss-profit/drop-price-store', () => ({
  useDropPriceStore: () => {
    throw new Error('아이템 가격 입력 창이 가격 스토어를 직접 읽었다')
  },
}))
jest.mock('@maple-routine/core/features/drop-effect/store', () => ({
  useDropEffectStore: () => {
    throw new Error('드롭 기록 창이 드롭 연출 스토어를 직접 읽었다')
  },
}))
jest.mock('@maple-routine/core/features/mvp-grade/store', () => ({
  useMvpGradeContext: () => {
    throw new Error('창이 MVP 등급을 직접 읽었다')
  },
}))

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

const PRICING = {
  defaultShare: { mode: 'even' as const, partySize: 3, myShare: 2, sharesTotal: 3 },
  characterName: '아델',
  ocid: 'ocid-adel',
  gradeContext: null,
}

/** 카오스 더스크는 장비 둘과 흑옥의 보스 반지 상자가 서는 보스다. 드롭 연출 켜기는 배선이 저장소에서 읽어 넘긴 값이다 */
function dropModal(drops: RecordedDrop[], options: { isComplete?: boolean; pricing?: typeof PRICING; effectEnabled?: boolean } = {}): string {
  return html(
    <BossDropModal
      bossKey="gloom"
      difficulty="chaos"
      periodKey="2026-09-10"
      isComplete={options.isComplete ?? true}
      initialDrops={drops}
      onSave={noop}
      onClose={noop}
      dropEffect={{ enabled: options.effectEnabled ?? true, setEnabled: async () => {} }}
      pricing={options.pricing}
    />,
  )
}

const PRICED_FEAR: RecordedDrop = {
  dropRecordId: 'd1',
  category: 'equipment',
  itemKey: 'giant_terror',
  itemName: '거대한 공포',
  quantity: 1,
  priceState: 'entered',
  priceMeso: 3_000_000_000,
  priceSplitMode: 'even',
  pricePartySize: 3,
  priceShare: 3,
}

const RING_FROM_BOX: RecordedDrop = {
  dropRecordId: 'd2',
  category: 'consumable',
  itemKey: 'restraint_ring',
  itemName: '리스트레인트 링',
  boxOriginKey: 'black_boss_ring_box',
  boxOrigin: '흑옥의 보스 반지 상자',
  ringLevel: 4,
  quantity: 1,
  priceState: 'excluded',
}

describe('드롭 기록 창', () => {
  it('상자 타일은 결과를 고르기 전까지 물음표가 붙고, 고르면 그 결과의 이름과 레벨이 선다', () => {
    const before = dropModal([])
    expect(before).toContain('data-testid="drop-tile-box-mark-black_boss_ring_box"')
    expect(before).toContain('aria-label="흑옥의 보스 반지 상자" aria-pressed="false"')

    const after = dropModal([RING_FROM_BOX])
    expect(after).not.toContain('drop-tile-box-mark-black_boss_ring_box')
    expect(after).toContain('aria-label="리스트레인트 링" aria-pressed="true"')
    expect(after).toContain('lv4')
  })

  it('값을 매긴 타일은 판매 총액이 아니라 내 몫을, 기록 안함은 그 결정을 적는다. 가격을 다루지 않는 창에는 알약도 묻는 줄도 없다', () => {
    const priced = dropModal([PRICED_FEAR, RING_FROM_BOX], { pricing: PRICING })
    expect(priced).toContain(`>${formatMesoCompact(dropPayoutMeso(PRICED_FEAR))}<`)
    expect(priced).not.toContain(`>${formatMesoCompact(3_000_000_000)}<`)
    expect(priced).toContain('aria-label="기록 안함"')
    expect(priced).toContain('모든 아이템의 가격을 입력했습니다')
    expect(priced).toContain('가격 수정')
    expect(priced).toContain('추가 완료 · 2개')

    const plain = dropModal([PRICED_FEAR, RING_FROM_BOX])
    expect(plain).not.toContain('aria-label="가격 입력됨"')
    expect(plain).not.toContain('aria-label="기록 안함"')
    expect(plain).not.toContain('가격 수정')
  })

  // 앱에서 이 스위치가 거꾸로 그려져, 켠 사람에게 연출이 뜨지 않고 끈 사람에게 뜬 적이 있다.
  it('머리의 `드롭 연출` 스위치는 저장된 켜기 값을 거꾸로 그리지 않는다', () => {
    for (const enabled of [true, false]) {
      expect(dropModal([], { effectEnabled: enabled })).toMatch(new RegExp(`role="switch" aria-checked="${enabled}"[^>]*>드롭 연출<`))
    }
  })

  it('완료한 줄은 그 난이도 배지로 굳고, 미완료 줄은 펼치는 난이도 고르개다', () => {
    expect(dropModal([], { isComplete: true })).not.toContain('aria-expanded')
    expect(dropModal([], { isComplete: false })).toContain('aria-label="더스크 난이도 카오스" aria-expanded="false"')
  })
})

describe('아이템 가격 입력 버튼', () => {
  it('미입력이 있을 때만 배지가 서고 9 를 넘으면 9+ 다. 버튼 이름은 실제 수를 읽는다', () => {
    const many = html(<DropPriceButton unpriced={12} onClick={noop} />)
    expect(many).toContain('aria-label="아이템 가격 입력, 미입력 12건"')
    expect(many).toContain('>9+<')

    for (const unpriced of [0, null]) {
      const none = html(<DropPriceButton unpriced={unpriced} onClick={noop} />)
      expect(none).toContain('aria-label="아이템 가격 입력"')
      expect(none).not.toContain('bg-rise')
    }
  })
})

function entry(id: string, drop: RecordedDrop): DropPriceEntry {
  return {
    id,
    ocid: 'ocid-adel',
    bossKey: 'gloom',
    bossName: '더스크',
    difficulty: 'chaos',
    periodKey: '2026-09-10',
    dropIndex: 0,
    drop,
    defaultShare: PRICING.defaultShare,
  }
}

describe('아이템 가격 입력 창', () => {
  const UNPRICED: RecordedDrop = { dropRecordId: 'd3', category: 'equipment', itemKey: 'estella_earring', itemName: '에스텔라 이어링', quantity: 1 }
  const groups = [{ ocid: 'ocid-adel', characterName: '아델', imageUrl: null, entries: [entry('a', PRICED_FEAR), entry('b', RING_FROM_BOX), entry('c', UNPRICED)] }]

  /** 배선이 가격 스토어에서 읽어 넘긴 값. 읽기 · 저장은 이 테스트가 부르지 않는다 */
  function source(state: Pick<DropPriceSource, 'status' | 'periodKey' | 'groups'>): DropPriceSource {
    return { ...state, load: async () => {}, savePrice: async () => {}, excludePrice: async () => {}, gradeContext: null }
  }

  it('미입력은 0 메소가 아니라 입력 글자이고, 요약이 세 상태를 세며 이어서 입력이 미입력 수를 말한다', () => {
    const markup = html(<DropPriceModal periodKey="2026-09-10" source={source({ status: 'ready', periodKey: '2026-09-10', groups })} chain={null} onChangeChain={noop} onClose={noop} />)

    expect(markup).toContain('미입력 1건 이어서 입력')
    expect(markup).toContain('aria-label="에스텔라 이어링 가격 입력"')
    expect(markup).toMatch(/에스텔라 이어링 가격 입력".*?lucide-plus.*?입력<\/span><\/button>/)
    expect(markup).toContain('기록 안함</span></button>')
    // 합계는 내 몫이다. 기록 안함과 미입력은 셈에 들지 않는다.
    expect(markup).toContain(`>${dropPayoutMeso(PRICED_FEAR).toLocaleString()}<`)
  })

  it('다른 기간을 읽어 둔 ready 는 이 기간의 사실로 읽지 않고 불러오는 중이다', () => {
    const markup = html(<DropPriceModal periodKey="2026-09-10" source={source({ status: 'ready', periodKey: '2026-09-03', groups })} chain={null} onChangeChain={noop} onClose={noop} />)

    expect(markup).toContain('불러오고 있어요')
    expect(markup).not.toContain('이어서 입력')
  })
})

describe('가격 단계', () => {
  function step(value: number | undefined): string {
    const request = dropPriceCardRequest({
      target: entry('c', { ...PRICED_FEAR, priceState: undefined, priceMeso: value }),
      characterName: '아델',
      edit: undefined,
      gradeContext: null,
      labels: { confirmLabel: '완료', confirmEmptyLabel: '닫기' },
      onExclude: noop,
      onConfirm: noop,
    })
    return html(<PriceEntryStep request={request} />)
  }

  it('금액 칸이 비면 확인이 빈 칸 글자이고 받는 금액은 금액만 비운다. 값이 있으면 확인이 쓰는 말이고 받는 금액이 선다', () => {
    const empty = step(undefined)
    expect(empty).toContain('>닫기</span>')
    expect(empty).toContain('받는 금액')
    expect(empty).not.toContain('-ml-[5px]')

    const filled = step(3_000_000_000)
    expect(filled).toContain('>완료</span>')
    expect(filled).toContain('-ml-[5px] text-xs text-text-muted">메소')
  })
})
