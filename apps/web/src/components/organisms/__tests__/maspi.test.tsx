// 웹 MASPI 페이지. 목록의 상태(장비 · 소비 · 월드 · 줄 차례)는 앱과 같은 core `useMarketBoard` 가 내고(그쪽 시험은 core
// `features/market`), 여기서는 웹이 정한 것을 본다. 오른쪽 상세가 어느 줄의 것인지, 고른 줄의 판, 월드 고르개가 서는 때, 받는 동안과
// 빈 목록에서 두 열이 무엇을 그리는지다.
import type { MarketBoard } from '@maple-routine/core/features/market/use-market-board'
import { openWorlds } from '@maple-routine/core/features/market/catalog'
import type { MarketEntry, MarketItemResponse } from '@maple-routine/core/server/market'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { MaspiBody, shownItemKey } from '../../templates/MaspiBody'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)
const 억 = 100_000_000

function 시세(itemKey: string, price: number): MarketEntry {
  return { itemKey, price, changePct: 0, low: price, high: price + 4_000_000, grade: 'normal', spark: [price, price] }
}

const 장비 = [시세('restraint_ring_lv4', 32 * 억), 시세('magic_eyepatch', 26 * 억)]

function board(patch: Partial<MarketBoard> = {}): MarketBoard {
  return {
    kind: '장비',
    selectKind: noop,
    worlds: openWorlds('2026-11-26'),
    world: 'scania',
    selectWorld: noop,
    entries: 장비,
    scope: 'general',
    date: '2026-11-26',
    ...patch,
  }
}

const 상세: MarketItemResponse = {
  date: '2026-11-26',
  itemKey: 'restraint_ring_lv4',
  price: 32 * 억,
  changePct: 0,
  low: 31.74 * 억,
  high: 32.41 * 억,
  grade: 'normal',
  series: [
    { date: '2026-11-25', price: 32 * 억, low: 31 * 억, high: 33 * 억 },
    { date: '2026-11-26', price: 32 * 억, low: 31.74 * 억, high: 32.41 * 억 },
  ],
}

function page(patch: Partial<Parameters<typeof MaspiBody>[0]> = {}) {
  return html(
    <MaspiBody
      faq={null}
      maspi={undefined}
      board={board()}
      selectedKey="restraint_ring_lv4"
      onSelect={noop}
      detail={상세}
      period="30일"
      onPeriod={noop}
      {...patch}
    />,
  )
}

describe('shownItemKey', () => {
  // 앱은 줄을 눌러야 상세가 열리지만, 웹은 오른쪽 열이 늘 서 있어 빈 채로 열리면 무엇을 눌러야 하는지 한 번 더 알아내야 한다.
  it('고른 아이템이 목록에 있으면 그것이고, 고르기 전이거나 목록이 바뀌어 없으면 목록의 첫 줄이다', () => {
    expect(shownItemKey(장비, null)).toBe('restraint_ring_lv4')
    expect(shownItemKey(장비, 'magic_eyepatch')).toBe('magic_eyepatch')
    expect(shownItemKey(장비, 'life_whetstone')).toBe('restraint_ring_lv4')
    expect(shownItemKey([], null)).toBeNull()
    expect(shownItemKey(undefined, 'magic_eyepatch')).toBeNull()
  })
})

describe('MaspiBody', () => {
  it('고른 줄만 `accent-soft` 판이고, 오른쪽 상세는 그 아이템이다', () => {
    const body = page()
    const rows = [...body.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*class="([^"]*)"/g)]

    expect(rows.map(([, pressed]) => pressed)).toEqual(['true', 'false'])
    expect(rows[0][2]).toContain('bg-accent-soft')
    expect(rows[1][2]).not.toContain('bg-accent-soft')
    expect(body).toContain('전일 대비 0.0%')
    expect(body).toContain('>보통<')
  })

  it('월드 고르개는 소비일 때만 선다', () => {
    expect(page()).not.toContain('aria-label="월드"')
    expect(page({ board: board({ kind: '소비', scope: 'scania' }) })).toMatch(/<button[^>]*aria-label="월드"/)
  })

  // 시안의 불러오는 중 화면이다. 목록을 받기 전에는 고른 줄이 없어 상세도 기다린다.
  it('목록을 받는 동안은 목록 자리와 상세 자리 둘에 불러오는 카드가 선다', () => {
    const body = page({ board: board({ entries: undefined }), selectedKey: null, detail: undefined })

    expect(body.match(/불러오고 있어요/g)).toHaveLength(2)
  })

  // 시안의 에오스 화면이다. 보여 줄 아이템이 없는데 상세 자리에 안내를 또 두면 같은 말을 두 번 한다.
  it('목록이 비면 목록 자리에 빈 상태 카드가 서고 상세 열은 비운다', () => {
    const body = page({ board: board({ kind: '소비', world: 'eos', scope: 'eos', entries: [] }), selectedKey: null, detail: undefined })

    expect(body).toContain('신뢰 범위의 데이터가 수집되지 않았습니다')
    expect(body).not.toContain('불러오고 있어요')
    expect(body).not.toContain('전일 대비')
  })

  it('상세 시세만 받는 동안은 아이템 이름 아래에 불러오는 카드가 서고, 시세가 없어지면 그 자리가 빈 상태다', () => {
    const loading = page({ detail: undefined })
    const missing = page({ detail: null })

    expect(loading).toContain('리스트레인트 링 4레벨</')
    expect(loading.match(/불러오고 있어요/g)).toHaveLength(1)
    expect(missing).toContain('신뢰 범위의 데이터가 수집되지 않았습니다')
  })
})
