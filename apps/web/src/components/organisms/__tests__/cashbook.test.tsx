// 웹 가계부. 앱과 같은 값(core `day-rows` · `lib/calendar`)을 전체 폭 달력과 고른 날의 수입 | 지출 두 열에 펼칠 때 웹에서 정한 것을 본다.
// 달력의 앞뒤 달 칸, 줄을 누르면 일어나는 일과 화살촉, 펼친 판, 빈 열, 기간 스테퍼의 연도와 겹친 이름이다.
import { dayColumnsOf } from '@maple-routine/core/features/cashbook/day-rows'
import type { DayRecord } from '@maple-routine/core/features/cashbook/records'
import { buildCalendarMonth } from '@maple-routine/core/lib/calendar'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { LedgerRow } from '../../molecules/LedgerRow'
import { PeriodStepper } from '../../molecules/PeriodStepper'
import { CalendarGrid } from '../CalendarGrid'
import { LedgerDayColumns } from '../LedgerDayColumns'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

/** 달력 칸 하나의 마크업 */
function cell(markup: string, dateKey: string): string {
  const start = markup.indexOf(`data-calendar-day="${dateKey}"`)
  return markup.slice(start, markup.indexOf('</button>', start))
}

const 결정석 = (keyLostMapleId?: string): DayRecord => ({
  kind: 'bossCrystal',
  ocid: 'ocid-adel',
  characterName: '아델',
  payoutMeso: 2_000_000_000,
  count: 2,
  bosses: [
    { bossKey: 'lotus', bossName: '스우', difficulty: 'hard', payoutMeso: 1_000_000_000 },
    { bossKey: 'damien', bossName: '데미안', difficulty: 'hard', payoutMeso: 1_000_000_000 },
  ],
  ...(keyLostMapleId === undefined ? {} : { keyLostMapleId }),
})

function spend(id: string, over: Partial<SpendRecord> = {}): DayRecord {
  return {
    kind: 'spend',
    characterName: '아델',
    record: {
      id,
      recordedAt: `2026-11-26T0${id.length}:00:00Z`,
      ocid: 'ocid-adel',
      spentOn: '2026-11-26',
      category: 'etc',
      item: null,
      itemKey: null,
      formItemKeys: null,
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 100_000_000,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: null,
      ...over,
    },
  }
}

describe('달력', () => {
  // 앞뒤 달 칸의 돈은 기간 합계에도 열지도 기준에도 안 든다. 칸에만 남으면 11월 아래 10월 숫자가 선다.
  it('앞뒤 달로 채운 칸은 금액 · 열지도 없이 흐린 날짜만 서고, 고른 날은 눌린 칸이다', () => {
    const markup = html(
      <CalendarGrid
        weeks={buildCalendarMonth('2026-11')}
        selectedDateKey="2026-11-26"
        todayDateKey="2026-11-26"
        amounts={{ '2026-12-01': { incomeMeso: 500_000_000, expenseMeso: 0 }, '2026-11-26': { incomeMeso: 300_000_000, expenseMeso: 0 } }}
        incomeMax={300_000_000}
        onSelectDate={noop}
      />,
    )
    expect(markup).toMatch(/aria-label="11월 26일 \(목\) 오늘" aria-pressed="true"/)
    // 받은 돈이 가장 많은 날이 가장 진하고, 다음 달 칸은 그보다 큰 돈이 있어도 칠하지도 적지도 않는다.
    expect(cell(markup, '2026-11-26')).toContain('data-heat="0.42"')
    expect(cell(markup, '2026-11-26')).toContain('+3억')
    expect(cell(markup, '2026-12-01')).toContain('data-heat="0"')
    expect(cell(markup, '2026-12-01')).not.toContain('+5억')
    expect(cell(markup, '2026-12-01')).toContain('text-text-subtle')
  })
})

describe('하루 목록 줄', () => {
  it('결정석 줄은 그 자리에서 펴는 버튼이고, 펴면 잡은 보스가 난이도 배지와 함께 선다', () => {
    const closed = html(<LedgerRow row={결정석()} expanded={false} onToggle={noop} onKeyLost={noop} />)
    expect(closed).toContain('aria-label="아델 · 보스 결정석 2마리 펼치기" aria-expanded="false"')
    const open = html(<LedgerRow row={결정석()} expanded onToggle={noop} onKeyLost={noop} />)
    expect(open).toContain('aria-expanded="true"')
    expect(open).toContain('aria-label="하드 스우"')
    expect(open).toContain('하드')
  })

  // 키 없는 계정의 줄은 펴지도 고치지도 않고 키 없는 기록 창을 연다. 합계에서 빠지므로 흐리게 선다.
  it('키 없는 계정의 줄은 흐리고, 펼친 값을 받아도 펴지 않는다', () => {
    const markup = html(<LedgerRow row={결정석('메이플ID-1')} expanded onToggle={noop} onKeyLost={noop} />)
    expect(markup).toContain('opacity-40')
    expect(markup).toContain('키가 없는 계정의 기록"')
    expect(markup).not.toContain('aria-expanded')
    expect(markup).not.toContain('aria-label="하드 스우"')
  })

  // 눌러도 아무 일이 없는 줄이 화살촉을 달면 고장으로 읽힌다.
  it('손으로 적은 줄은 고치는 창이 있을 때만 누를 수 있다', () => {
    expect(html(<LedgerRow row={spend('etc-1')} expanded={false} onToggle={noop} onKeyLost={noop} />)).not.toContain('<button')
    expect(html(<LedgerRow row={spend('etc-1')} expanded={false} onToggle={noop} onKeyLost={noop} onOpenRecord={noop} />)).toContain(' 고치기"')
    // 웹에 아직 폼이 없는 분류의 줄도 같다.
    expect(
      html(<LedgerRow row={spend('etc-1')} expanded={false} onToggle={noop} onKeyLost={noop} onOpenRecord={noop} canOpenRecord={() => false} />),
    ).not.toContain('<button')
  })

  it('캐시로 낸 지출은 메소가 아니라 원으로 적는다', () => {
    expect(html(<LedgerRow row={spend('cash-1', { cashAmount: 33_000 })} expanded={false} onToggle={noop} onKeyLost={noop} />)).toContain('−33,000원')
  })
})

describe('수입 | 지출 두 열', () => {
  // 한쪽이 비어도 열은 그대로다. 머리는 색 없는 `0` · `0건` 이고 그 아래 빈 안내가 선다.
  it('줄이 없는 열은 0 과 0건, 빈 안내를 보이고 다른 열은 그날 합계와 센 줄 수다', () => {
    const records = [결정석(), 결정석('메이플ID-1')]
    const markup = html(
      <LedgerDayColumns
        label="11월 26일 (목)"
        columns={dayColumnsOf(records)}
        totals={{ incomeMeso: 2_000_000_000, expenseMeso: 0 }}
        expandedKey={null}
        emptyHint="안내"
        onToggle={noop}
        onKeyLost={noop}
      />,
    )
    expect(markup).toContain('이 날 지출 기록이 없어요')
    expect(markup).not.toContain('이 날 수입 기록이 없어요')
    expect(markup).toContain('1건')
    expect(markup).toContain('0건')
    expect(markup).toContain('text-text-muted">0<')
    expect(markup).toContain('+20억')
  })
})

describe('기간 스테퍼', () => {
  // 월간의 지난 달은 이름이 곧 날짜라 두 번 적지 않는다. 주간은 이름에 연도가 없어 지난해면 연도가 앞에 선다.
  it('이름과 둘째 글자가 같으면 하나만 적고, 연도가 있으면 이름 앞에 선다', () => {
    const step = { label: '이전', onClick: noop }
    const monthly = html(<PeriodStepper primary="2026년 9월" secondary="2026년 9월" prev={step} next={step} jumpForward={step} />)
    expect(monthly.match(/2026년 9월/g)).toHaveLength(1)
    const weekly = html(<PeriodStepper primary="8월 1주차" secondary="8월 6일 ~ 8월 12일" year="2025" prev={step} next={step} jumpForward={step} />)
    expect(weekly.indexOf('2025')).toBeLessThan(weekly.indexOf('8월 1주차'))
  })
})
