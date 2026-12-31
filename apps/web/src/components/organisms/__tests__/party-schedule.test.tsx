// 웹 파티 스케줄. 앱과 같은 값을 넓은 폭에 펼칠 때 웹에서 새로 정한 자리를 본다. 팝오버가 놓이는 자리, 보드를 여는 자리, 시간표의 접힘,
// 회차 카드의 끝남 · 남은 시간, 본문의 빈 상태 · 보드 열, 창의 첫 단계와 처음 값, 창의 보스 목록 · 고른 타일 · 선택 줄이다.
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import { agendaDays } from '@maple-routine/core/features/party-appointments/agenda'
import { weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointment, PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { DIFFICULTY_BADGE_COLORS } from '@maple-routine/tokens/difficulty-badge'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { placePopover } from '../../molecules/AnchoredPopover'
import { PartyScheduleBody, type PartyWeekStepper } from '../../templates/PartyScheduleBody'
import { AppointmentBoard, boardStartScroll, LANE_STEP } from '../AppointmentBoard'
import { AppointmentBossList } from '../AppointmentBossList'
import { AppointmentModal } from '../AppointmentModal'
import { BossPickerBody, BossPickerTray } from '../BossPicker'
import { OccurrenceCard } from '../OccurrenceCard'
import { ScheduleTimeline } from '../ScheduleTimeline'

const noop = () => {}
const WEEK = '2026-11-26'
const TODAY = '2026-11-28'
/** 토요일 15:00 KST. 토요일 11:30 회차는 끝났고 17:00 회차는 아직이다 */
const NOW_MS = Date.parse('2026-11-28T15:00:00+09:00')
const CHARACTERS = new Map([
  ['a', { name: '아델', imageUrl: null, worldKey: null }],
  ['b', { name: '세나', imageUrl: null, worldKey: null }],
])

function appointment(id: string, schedule: PartyAppointment['schedule'], timeKst: string, memo?: string): PartyAppointment {
  return {
    id,
    bosses: [{ ocid: 'a', bossKey: 'kaling', difficulty: 'extreme' }],
    timeKst,
    durationMinutes: 120,
    leadMinutes: 10,
    schedule,
    exceptions: {},
    ...(memo === undefined ? {} : { memo }),
  }
}

const APPOINTMENTS = [
  appointment('weekly', { type: 'weekly', weekday: 6, fromWeek: WEEK, untilWeek: null }, '11:30', '카링 끝나고 바로 벨로나'),
  appointment('once', { type: 'once', dateKey: TODAY }, '17:00'),
]
const OCCURRENCES = occurrencesInWeek(APPOINTMENTS, WEEK)
const TIMELINE = weekTimeline(OCCURRENCES, WEEK, NOW_MS, new Set())
const STEPPER: PartyWeekStepper = {
  primary: '이번 주',
  secondary: '11월 26일 ~ 12월 2일',
  jumpBack: { label: '이번 주로 이동', disabled: true, onClick: noop },
  prev: { label: '이전 주', onClick: noop },
  next: { label: '다음 주', onClick: noop },
  jumpForward: { label: '이번 주로 이동', disabled: true, onClick: noop },
}

function body(view: 'list' | 'board' | null, appointments: readonly PartyAppointment[] = APPOINTMENTS): string {
  const occurrences = occurrencesInWeek([...appointments], WEEK)
  return renderToStaticMarkup(
    <PartyScheduleBody
      faq={null}
      view={view}
      onSelectView={noop}
      stepper={STEPPER}
      timeline={weekTimeline(occurrences, WEEK, NOW_MS, new Set())}
      agenda={agendaDays(occurrences)}
      todayKey={TODAY}
      nowMs={NOW_MS}
      characters={CHARACTERS}
      onPressOccurrence={noop}
      onCreate={noop}
      partyTime={null}
    />,
  )
}

describe('팝오버 자리', () => {
  const viewport = { width: 1440, height: 900 }
  const anchor = { left: 1000, right: 1040, top: 100, bottom: 133 }

  // 꼬리가 앵커 가운데를 가리켜야 어느 단추에서 열렸는지 읽힌다.
  it('앵커 아래 12 에 놓고, 끝 맞춤이면 판의 오른쪽 끝이 앵커 오른쪽 끝이다', () => {
    const placed = placePopover(anchor, { width: 240, height: 120 }, 'end', viewport)
    expect(placed.top).toBe(133 + 12)
    expect(placed.left + 240).toBe(1040)
    expect(placed.left + placed.caretX).toBe(1020)
    expect(placed.above).toBe(false)
  })

  it('화면 아래로 넘치면 앵커 위로 올리고, 왼쪽 끝을 넘으면 8 안으로 민다', () => {
    const low = { left: 0, right: 40, top: 800, bottom: 833 }
    const placed = placePopover(low, { width: 240, height: 200 }, 'center', viewport)
    expect(placed.above).toBe(true)
    expect(placed.top + 200).toBe(800 - 12)
    expect(placed.left).toBe(8)
  })
})

describe('보드 넘기기', () => {
  // 1200 폭 판에 304 열 일곱과 사이 8 이 들면 넘길 수 있는 끝은 976 이다.
  const MAX = 7 * 304 + 6 * 8 - 1200

  it('이번 주는 오늘 열을 왼쪽 끝에 두고, 끝을 넘으면 끝에 멈춘다. 다른 주는 목요일부터다', () => {
    expect(boardStartScroll(TIMELINE, TODAY, MAX)).toBe(2 * LANE_STEP)
    expect(boardStartScroll(TIMELINE, '2026-12-01', MAX)).toBe(MAX)
    expect(boardStartScroll(TIMELINE, '2026-12-08', MAX)).toBe(0)
  })
})

describe('시간표', () => {
  it('오늘이 든 주는 오늘 한 줄로 접혀 열린다', () => {
    const html = renderToStaticMarkup(<ScheduleTimeline days={TIMELINE} todayKey={TODAY} onPressSegment={noop} />)
    expect(html).toContain('오늘 시간표')
    expect(html).toContain('aria-label="주간 시간표 펼치기"')
    expect(html.match(/스케줄로 이동/g)).toHaveLength(2)
  })

  // 접을 오늘 줄이 없는데 접으면 빈 판만 남는다.
  it('오늘이 없는 주는 펼친 채이고 접기 단추가 없다', () => {
    const html = renderToStaticMarkup(<ScheduleTimeline days={TIMELINE} todayKey="2026-12-08" onPressSegment={noop} />)
    expect(html).toContain('주간 시간표')
    expect(html).not.toContain('펼치기')
  })
})

describe('회차 카드', () => {
  const [ended, upcoming] = OCCURRENCES.filter((one) => one.dateKey === TODAY)

  it('끝난 회차는 흐리고 남은 시간이 없다. 오늘 아직인 회차는 남은 시간을 붙인다', () => {
    const endedHtml = renderToStaticMarkup(
      <OccurrenceCard occurrence={ended!} characters={CHARACTERS} nowMs={NOW_MS} todayKey={TODAY} variant="list" onClick={noop} />,
    )
    const upcomingHtml = renderToStaticMarkup(
      <OccurrenceCard occurrence={upcoming!} characters={CHARACTERS} nowMs={NOW_MS} todayKey={TODAY} variant="list" onClick={noop} />,
    )
    expect(endedHtml).toContain('opacity-50')
    expect(endedHtml).toContain('매주')
    expect(upcomingHtml).not.toContain('opacity-50')
    expect(upcomingHtml).toContain('2시간 뒤')
    expect(upcomingHtml).not.toContain('매주')
  })

  // 좁은 보드 열에서 메모 한 줄 자르기는 앞 몇 글자만 남긴다.
  it('보드 카드의 메모는 두 줄까지 보인다', () => {
    const html = renderToStaticMarkup(
      <OccurrenceCard occurrence={ended!} characters={CHARACTERS} nowMs={NOW_MS} todayKey={TODAY} variant="board" onClick={noop} />,
    )
    expect(html).toContain('line-clamp-2')
  })
})

describe('본문', () => {
  // 저장해 둔 보기를 읽기 전에 그리면 보드를 고른 사람에게 목록이 한 번 스친다.
  it('보기를 모르는 동안은 세그먼트와 보기 자리를 비운다', () => {
    const html = body(null)
    expect(html).not.toContain('role="radiogroup"')
    expect(html).not.toContain('시간표')
    expect(html).toContain('aria-label="스케줄 추가"')
  })

  it('그 주에 회차가 없으면 목록 · 보드 모두 빈 상태다', () => {
    expect(body('list', [])).toContain('이번 주 파티 스케줄이 없어요')
    expect(body('board', [])).toContain('이번 주 파티 스케줄이 없어요')
  })

  it('보드는 일곱 열이고 오늘 열에만 `오늘` 이 붙고, 회차가 없는 열은 `스케줄 없음` 이다', () => {
    const html = renderToStaticMarkup(
      <AppointmentBoard days={TIMELINE} todayKey={TODAY} nowMs={NOW_MS} characters={CHARACTERS} onPressOccurrence={noop} />,
    )
    expect(html.match(/요일"/g)).toHaveLength(7)
    expect(html.match(/>오늘</g)).toHaveLength(1)
    expect(html.match(/스케줄 없음/g)).toHaveLength(6)
    expect(html).toContain('>2개<')
  })

  it('보드 칸 머리는 카드 안 글자와 같은 세로줄에 선다. 칸 여백만으로는 둥근 칸 끝에 붙어 보이기 때문이다', () => {
    const html = renderToStaticMarkup(
      <AppointmentBoard days={TIMELINE} todayKey={TODAY} nowMs={NOW_MS} characters={CHARACTERS} onPressOccurrence={noop} />,
    )
    const saturday = html.slice(html.indexOf('aria-label="토요일"'))
    const headClass = /<div class="([^"]*)"/.exec(saturday)?.[1] ?? ''
    const cardClass = /<button[^>]*class="([^"]*)"/.exec(saturday)?.[1] ?? ''
    const inset = (className: string) => /(?:^|\s)(px-\S+)/.exec(className)?.[1]
    expect(inset(cardClass)).toBeDefined()
    expect(inset(headClass)).toBe(inset(cardClass))
  })
})

describe('스케줄 창', () => {
  const PARTY = { appointments: APPOINTMENTS, stored: APPOINTMENTS, hidden: () => false, parties: [], storedParties: [] }
  const PICKER: BossPickerSource = { characters: [], initialOcid: '', sectionsOf: () => ({ party: [], scheduler: [], all: [] }) }
  // 쿼리 상자 없이 그린다. 화면 캔버스에는 저장소가 없어서, 창은 배선이 넘긴 약속 목록 · 보스 고르기 원천만으로 그려야 한다.
  function modal(element: ReactElement): string {
    return renderToStaticMarkup(element)
  }
  const thisWeek = resetWeekStartOf(getCurrentKstDateKey(new Date()))
  const [weekly] = occurrencesInWeek(APPOINTMENTS, thisWeek)

  // 상세는 읽기 모드다. 바로 고칠 수 있게 두면 지난 회차를 실수로 바꾼다.
  it('회차를 누르면 상세로 열리고 아래가 `수정` · `삭제` 이며, 오른쪽 위에 닫기가 있다', () => {
    const html = modal(<AppointmentModal target={{ occurrence: weekly!, weekStart: thisWeek }} party={PARTY} pickerSource={PICKER} characters={CHARACTERS} onClose={noop} />)
    expect(html).toContain('>스케줄<')
    expect(html).toContain('>수정<')
    expect(html).toContain('>삭제<')
    expect(html).toContain('aria-label="닫기"')
    expect(html).toContain('매주 토요일')
  })

  it('지난 주 회차는 볼 수만 있다', () => {
    const pastWeek = resetWeekStartOf('2020-01-04')
    const [past] = occurrencesInWeek([appointment('old', { type: 'weekly', weekday: 6, fromWeek: pastWeek, untilWeek: null }, '11:30')], pastWeek)
    const html = modal(<AppointmentModal target={{ occurrence: past!, weekStart: pastWeek }} party={PARTY} pickerSource={PICKER} characters={CHARACTERS} onClose={noop} />)
    expect(html).toContain('지난 주 스케줄은 볼 수만 있어요')
    expect(html).not.toContain('>수정<')
  })

  it('매주 반복 추가는 요일을 고르는 칸으로 열린다', () => {
    const html = modal(<AppointmentModal repeats party={PARTY} pickerSource={PICKER} characters={CHARACTERS} onClose={noop} />)
    expect(html).toContain('반복 스케줄 추가')
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('>저장<')
  })

  // 화면 캔버스가 사용자가 적어 넣은 폼을 그릴 때 쓴다. 넘기지 않은 칸은 추가 폼의 기본 값 그대로다.
  it('처음 값을 넘기면 추가 폼의 기본 값 위에 덧씌워 연다', () => {
    const html = modal(
      <AppointmentModal
        repeats
        initialDraft={{ startMinutes: 23 * 60, endMinutes: 30, memo: '3채널 파티 방' }}
        party={PARTY}
        pickerSource={PICKER}
        characters={CHARACTERS}
        onClose={noop}
      />,
    )
    expect(html).toContain('반복 스케줄 추가')
    expect(html).toContain('>23:00<')
    expect(html).toContain('>00:30<')
    expect(html).toContain('3채널 파티 방')
  })
})

describe('스케줄 창의 보스', () => {
  const BOSSES: readonly PartyAppointmentBoss[] = [
    { ocid: 'a', bossKey: 'kaling', difficulty: 'extreme' },
    { ocid: 'b', bossKey: 'lotus', difficulty: 'hard' },
    { ocid: 'a', bossKey: 'bellona', difficulty: 'hard' },
  ]

  function list(readOnly: boolean): string {
    return renderToStaticMarkup(<AppointmentBossList bosses={BOSSES} characters={CHARACTERS} readOnly={readOnly} onChange={noop} onAdd={noop} />)
  }

  it('보스 목록은 캐릭터마다 카드 하나이고, 이름 대신 난이도 고리를 두른 초상이 늘어선다', () => {
    const cards = list(false).split('role="group"').slice(1)
    expect(cards).toHaveLength(2)
    expect(cards[0]).toContain('아델')
    expect([...cards[0].matchAll(/role="img" aria-label="([^"]+ [^"]+)"/g)].map(([, label]) => label)).toEqual(['익스트림 카링', '하드 벨로나'])
    expect(cards[1]).toContain('세나')
    expect([...cards[1].matchAll(/role="img" aria-label="([^"]+ [^"]+)"/g)].map(([, label]) => label)).toEqual(['하드 스우'])
    expect(list(false)).not.toMatch(/>(카링|벨로나|스우)</)
  })

  // 창과 페이지의 폭이 달라도 줄바꿈 상자가 알아서 놓는다. 카드는 반 폭보다 작아지지 않아 한 줄에 셋이 서지 않는다.
  it('카드는 고리를 한 줄에 놓을 폭을 바라고, 반 폭보다 작아지지 않는다', () => {
    const cards = list(false).split('role="group"').slice(1)
    expect(cards.map((card) => /flex:1 1 (\d+)px/.exec(card)?.[1])).toEqual(['179', '129'])
    for (const card of cards) expect(card).toContain('min-width:calc(50% - 3px)')
  })

  it('상세의 보스 목록은 같은 고리이고 `✕` · 끌기 · `보스 추가` 가 없다', () => {
    const html = list(true)
    expect(html.split('role="group"')).toHaveLength(3)
    expect(html).toContain('aria-label="하드 스우"')
    expect(html).not.toContain('draggable')
    expect(html).not.toContain('cursor-grab')
    expect(html).not.toContain(' 빼기"')
    expect(html).not.toContain('보스 추가')
  })

  function tiles(difficulty: BossDifficulty | null): string {
    return renderToStaticMarkup(
      <BossPickerBody
        character={null}
        groups={[{ key: 'party', label: '파티', tiles: [{ bossKey: 'lotus', difficulty: 'hard' }] }]}
        selectedDifficulty={() => difficulty}
        isRegistered={() => true}
        onPressTile={noop}
      />,
    )
  }

  // 선택 줄에서 난이도를 바꾸면 타일의 고리도 그 난이도를 따라야, 위와 아래가 다른 난이도로 보이지 않는다.
  it('고른 타일은 덮인 초상에 고른 난이도의 고리를 두르고, 고르지 않은 타일에는 고리가 없다', () => {
    expect(tiles(null)).toContain('aria-pressed="false"')
    expect(tiles(null)).not.toContain('<circle')
    for (const difficulty of ['normal', 'hard'] as const) {
      const html = tiles(difficulty)
      expect(html).toContain('aria-pressed="true"')
      expect(html).toContain('lucide-check')
      expect(html).toContain(`stroke="${DIFFICULTY_BADGE_COLORS[difficulty].border}"`)
    }
  })

  // 뒤에 그리면 고리와 덮개가 알약을 가린다.
  it('`등록됨` 은 고리보다 뒤에 그려 고리 위에 놓인다', () => {
    const html = tiles('hard')
    expect(html.indexOf('>등록됨<')).toBeGreaterThan(html.lastIndexOf('<circle'))
  })

  it('선택 줄의 난이도 배지는 고리를 두른 초상 안에 하나씩 걸친다', () => {
    const html = renderToStaticMarkup(<BossPickerTray picked={BOSSES} characters={CHARACTERS} onChange={noop} onConfirm={noop} />)
    const portraits = html.split('role="img"').slice(1).filter((part) => part.includes('<circle'))
    expect(portraits).toHaveLength(3)
    expect(html.match(/>(익스트림|하드)</g)).toHaveLength(3)
    // 배지가 고리 상자 안에서 겹치는 자리다. 고리 아래에 따로 두면 이 자리가 없다.
    for (const portrait of portraits) expect(portrait).toMatch(/absolute -inset-x-1/)
  })
})
