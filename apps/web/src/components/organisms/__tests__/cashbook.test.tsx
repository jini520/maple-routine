// 웹 가계부. 앱과 같은 값(core `day-rows` · `lib/calendar`)을 전체 폭 달력과 고른 날의 수입 | 지출 두 열에 펼칠 때 웹에서 정한 것을 본다.
// 달력의 앞뒤 달 칸, 줄을 누르면 일어나는 일과 화살촉, 펼친 판, 빈 열, 기간 스테퍼의 연도와 겹친 이름이다.
import { dayColumnsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { mergeDayRows } from '@maple-routine/core/features/cashbook/merged-rows'
import type { DayRecord } from '@maple-routine/core/features/cashbook/records'
import { buildCalendarMonth } from '@maple-routine/core/lib/calendar'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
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

function hunt(id: string, recordedAt: string, over: Partial<IncomeRecord> = {}): DayRecord {
  return {
    kind: 'income',
    characterName: '아델',
    record: {
      id,
      recordedAt,
      ocid: 'ocid-adel',
      earnedOn: '2026-11-26',
      category: 'hunting',
      item: null,
      itemKey: 'tallahart_road_of_night_3',
      mesoAmount: 100_000_000,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      quantity: null,
      itemKind: null,
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      hunt: { mode: 'manual', typedMeso: 100_000_000, sojae: 1, fragments: 0, fragmentPrice: null },
      ...over,
    },
  }
}

/** 열 하나의 마크업. 수입 열과 지출 열이 한 마크업에 이어 서서 열마다 잘라 본다 */
function section(markup: string, label: '수입' | '지출'): string {
  const start = markup.indexOf(`<section aria-label="${label}"`)
  return markup.slice(start, markup.indexOf('</section>', start))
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

  // 대리강화로 낸 금액을 장비마다 적는다. 칸 하나가 창 하나라 합친 줄의 기록 칸과 같은 모양이다.
  it('펼친 강화 줄은 장비마다 고치는 버튼이고, 보정한 장비는 금액 아래에 앱이 매긴 금액을 취소선으로 둔다', () => {
    const 강화 = (corrected: boolean): DayRecord => ({
      kind: 'enhancement',
      category: 'starforce',
      ocid: 'ocid-adel',
      characterName: '아델',
      payoutMeso: corrected ? 5_100_000_000 : 8_200_000_000,
      count: 87,
      items: [
        {
          totalId: 'total-cape',
          itemKey: 'eternel_thief_cape',
          targetItem: '에테르넬 시프케이프',
          count: 87,
          costMeso: corrected ? 5_100_000_000 : 8_200_000_000,
          apiCostMeso: 8_200_000_000,
          corrected,
          fromStar: 17,
          toStar: 22,
        },
      ],
    })
    const plain = html(<LedgerRow row={강화(false)} expanded onToggle={noop} onKeyLost={noop} onOpenEnhancedItem={noop} />)
    expect(plain).toContain('aria-label="에테르넬 시프케이프 17성 → 22성 87회 고치기"')
    expect(plain).not.toContain('line-through')

    const corrected = html(<LedgerRow row={강화(true)} expanded onToggle={noop} onKeyLost={noop} onOpenEnhancedItem={noop} />)
    expect(corrected).toContain('>−51억<')
    expect(corrected).toMatch(/line-through[^>]*>−82억</)
  })

  it('캐시로 낸 지출은 메소가 아니라 원으로 적는다', () => {
    expect(html(<LedgerRow row={spend('cash-1', { cashAmount: 33_000 })} expanded={false} onToggle={noop} onKeyLost={noop} />)).toContain('−33,000원')
  })
  // 번 돈을 합친 줄이 `−` 지출 색으로 서면 나간 돈으로 읽힌다. 펼친 칸도 그 기록의 종류를 따른다.
  it('수입을 합친 줄은 `+` 수입 색이고, 펼친 칸의 금액도 `+` 수입 색이다', () => {
    const [row] = mergeDayRows([hunt('hunt-1', '2026-11-26T01:00:00Z'), hunt('hunt-2', '2026-11-26T02:00:00Z')])
    const markup = html(<LedgerRow row={row} expanded onToggle={noop} onKeyLost={noop} onOpenRecord={noop} />)

    expect(markup).toContain('aria-label="아델 · 사냥 2건 접기"')
    expect(markup).toContain('text-rise">+2억<')
    expect(markup).toContain('aria-label="밤의 길 3 1소재 고치기"')
    expect(markup).toContain('text-rise">+1억<')
    expect(markup).not.toContain('text-fall')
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
  // 열 머리의 `n건` 은 그 옆 금액과 같은 기록을 센다. 합친 줄을 한 줄로 세면 머리 `1건` 아래 `3건` 줄이 서서 두 수가 어긋난다.
  it('수입을 합친 줄은 수입 열에 서고, 열 머리의 건수는 합친 줄이 묶은 기록까지 센 기록 수다', () => {
    const records = [
      hunt('hunt-1', '2026-11-26T01:00:00Z'),
      spend('etc-1'),
      hunt('hunt-2', '2026-11-26T02:00:00Z'),
      spend('etc-22'),
      spend('etc-333'),
    ]
    const markup = html(
      <LedgerDayColumns
        label="11월 26일 (목)"
        columns={dayColumnsOf(records)}
        totals={{ incomeMeso: 200_000_000, expenseMeso: 300_000_000 }}
        expandedKey={null}
        emptyHint="안내"
        onToggle={noop}
        onKeyLost={noop}
      />,
    )

    expect(section(markup, '수입')).toContain('data-ledger-row="merged:income:hunting:ocid-adel"')
    expect(section(markup, '수입')).toContain('class="text-11 text-text-muted tabular-nums">2건<')
    expect(section(markup, '지출')).toContain('data-ledger-row="merged:spend:etc:ocid-adel"')
    expect(section(markup, '지출')).toContain('class="text-11 text-text-muted tabular-nums">3건<')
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
