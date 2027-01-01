// 웹 컨텐츠 스케줄러. 앱과 같은 목록 계산(core `content-lists` · `content-status` · `content-completion`)을 캐릭터마다의 판에
// 펼칠 때 웹에서 새로 정한 것을 본다. 판 목록의 차례와 자리, 판의 머리 자리와 묶음 타일의 열 수 · 폭, 타일의 완료 `CLEAR` · 흐림과 오른쪽 위
// 큰 숫자, 지역 / 내용 이름, 판의 안내, 수동 추적에서만 서는 `컨텐츠 관리`, 관리 창의 추적 수 · 길드 잠금 · 저장, 관리 창이 스토어 · 쿼리
// 없이 배선이 넘긴 값으로 그리는 것이다.
import type { ContentGroup, ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import {
  FAITHFUL_INVESTIGATION_KEY,
  GUILD_FLAG_RACE_KEY,
  GUILD_UNDERGROUND_WATERWAY_KEY,
  MONSTER_PARK_EXTREME_KEY,
  MU_LUNG_DOJO_KEY,
} from '@maple-routine/core/lib/scheduler/content-kinds'
import type { DailyContent, WeeklyContent } from '@maple-routine/core/types'
import { COVER_CROP } from '@maple-routine/core/lib/image-crop'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ContentSchedulerBody, type ContentCardView, type ContentSchedulerState } from '../../templates/ContentSchedulerBody'
import { ContentManageModal, ContentManageWindow, type ContentManageGroupView, type ContentManageSource } from '../ContentManageModal'
import { ContentGroups } from '../ContentScheduleCard'
import { boardLayoutOf, columnsOf } from '../ScheduleCard'
import { NoticeModal } from '../NoticeModal'
import { PageTitleRow } from '../PageTitleRow'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

function quest(name: string, questState: 0 | 1 | 2): ScheduledContent {
  const content: DailyContent = { contentKey: null, apiName: name, kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState }
  return { section: 'daily', content }
}

function listOf(label: string, names: readonly string[]): ContentList {
  const group: ContentGroup = { category: null, label, items: names.map((name) => quest(name, 2)), count: { completed: names.length, total: names.length } }
  return { groups: [group], characterLevel: 300, closedKeys: new Set(), itemCount: names.length }
}

const GRANDIS = ['세르니움', '호텔 아르크스', '오디움', '도원경', '아르테리아', '카르시온', '탈라하트', '기어드락']

const ADELE: ContentCardView = {
  key: 'a',
  head: { kind: 'character', name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false },
  body: { kind: 'list', list: listOf('그란디스', GRANDIS) },
}

function body(state: ContentSchedulerState, onManage?: (key: string) => void): string {
  return html(<ContentSchedulerBody faq={null} caption="12:34:56 기준" tab="daily" onSelectTab={noop} state={state} onManage={onManage} />)
}

function daily(overrides: Partial<DailyContent>): ScheduledContent {
  return { section: 'daily', content: { contentKey: null, apiName: '항목', kind: 'contents', isRegistered: true, nowCount: 0, maxCount: 0, questState: null, ...overrides } }
}

function weekly(overrides: Partial<WeeklyContent>): ScheduledContent {
  return { section: 'weekly', content: { contentKey: null, apiName: '항목', kind: 'contents', isRegistered: true, nowCount: 0, maxCount: 0, questState: null, ...overrides } }
}

/** 묶음 하나에 넣어 그린 타일들 */
function tiles(items: readonly ScheduledContent[], { level = 300, closedKeys = [] }: { level?: number; closedKeys?: readonly string[] } = {}): string {
  const group: ContentGroup = { category: null, label: '묶음', items: [...items], count: null }
  return html(<ContentGroups list={{ groups: [group], characterLevel: level, closedKeys: new Set(closedKeys), itemCount: items.length }} />)
}

const GEARDRAK = 'daily_quest_geardrak'
const MONSTER_PARK = 'monster_park'

/** 타일마다 깐 그림의 class. 그림이 없는 타일은 빠진다 */
const artClasses = (markup: string) => [...markup.matchAll(/<span aria-hidden="true" class="([^"]*)" style="background-image/g)].map((match) => match[1])
/** 그림 위 오른쪽 위 모서리의 그늘 수 */
const cornerShades = (markup: string) => markup.match(/style="background:radial-gradient\(ellipse 90px 46px at 100% 0%/g)?.length ?? 0

describe('묶음', () => {
  it.each([
    [1, 1],
    [3, 3],
    [4, 4],
    [6, 4],
    [14, 4],
  ])('넓은 폭에서 타일 %i 개는 %i 열이다. 넷까지는 한 줄이고, 넘치면 왼쪽부터 넷씩 채운다', (count, columns) => {
    const markup = tiles(Array.from({ length: count }, (_, index) => daily({ apiName: `항목 ${index}`, kind: 'quest', questState: 0 })))
    expect(markup).toContain(`grid-template-columns:repeat(${columns}, 134px)`)
  })
})

// 중간 폭의 본문은 창 폭에서 양옆 24 를 뺀 값이고 판이 다 쓴다. 묶음 자리는 판 안쪽 여백 16 둘과, 머리가 왼쪽이면 머리 136 과 사이 16 을 뺀 폭이다.
describe('판의 짜임', () => {
  it.each([
    [820, 772, 'side', 4],
    [800, 752, 'side', 4],
    ['800, 소수점으로 잰', 751.98, 'side', 4],
    [799, 751, 'top', 5],
    [600, 552, 'top', 3],
  ] as const)('중간 폭 %s(판 폭 %d): 머리가 %s 이고 한 줄에 폭 136 타일 %i 개가 든다', (_, width, head, tilesPerRow) => {
    expect(boardLayoutOf(width)).toEqual({ head, tilesPerRow, tileWidth: 136 })
  })

  it.each([
    [4, 4, 4],
    [5, 4, 3],
    [9, 4, 3],
    [3, 3, 3],
    [4, 3, 2],
  ])('중간 폭: 타일 %i 개를 한 줄에 %i 개 드는 자리에 놓으면 %i 열이다. 넘치면 고르게 나누고 앞 줄이 길다', (count, tilesPerRow, columns) => {
    expect(columnsOf(count, tilesPerRow, 'mid')).toBe(columns)
  })
})

describe('타일 상태', () => {
  it.each([
    ['완료한 퀘스트', daily({ contentKey: GEARDRAK, kind: 'quest', questState: 2 })],
    ['다 찬 횟수', daily({ contentKey: MONSTER_PARK, nowCount: 14, maxCount: 14 })],
    ['플래그 레이스', weekly({ contentKey: GUILD_FLAG_RACE_KEY, nowCount: 1000 })],
  ])('%s: core 완료 판정대로 왼쪽 위에 Kalam `CLEAR` 를 두고 그림과 글자를 흐린다. `CLEAR` 는 `완료` 로 읽힌다', (_, item) => {
    const markup = tiles([item])
    expect(markup).toMatch(/<span role="img" aria-label="완료" class="[^"]*font-clear[^"]*text-media-clear[^"]*">CLEAR<\/span>/)
    expect(markup).toContain('opacity-45')
  })

  it('완료 타일의 그림은 14% 로 흐린다', () => {
    expect(artClasses(tiles([daily({ contentKey: GEARDRAK, kind: 'quest', questState: 2 })]))).toEqual([expect.stringContaining('opacity-[.14]')])
  })

  it('진행 중 · 시작 안함 · 덜 찬 횟수는 표시가 없고 그림을 흐리지 않는다. 상태를 글자로 쓰지 않는다', () => {
    const markup = tiles([
      daily({ contentKey: GEARDRAK, kind: 'quest', questState: 1 }),
      daily({ contentKey: GEARDRAK, kind: 'quest', questState: 0 }),
      daily({ contentKey: MONSTER_PARK, nowCount: 7, maxCount: 14 }),
    ])
    expect(markup).not.toContain('CLEAR')
    expect(markup).not.toContain('aria-label="완료"')
    expect(markup).not.toContain('진행 중')
    expect(markup).not.toContain('시작 안함')
    expect(markup).not.toContain('opacity-45')
    const arts = artClasses(markup)
    expect(arts).toHaveLength(3)
    for (const art of arts) expect(art).not.toContain('opacity')
  })

  // 그림을 흐리지 않아서 밝은 그림 위의 흰 횟수 글자가 읽히지 않는다. 오른쪽 위 글자 뒤만 어둡게 한다
  it('그림이 있는 타일은 오른쪽 위 모서리에 그늘을 깔고, 그림이 없는 타일에는 깔지 않는다', () => {
    expect(cornerShades(tiles([daily({ contentKey: MONSTER_PARK, nowCount: 7, maxCount: 14 }), daily({ contentKey: GEARDRAK, kind: 'quest', questState: 2 })]))).toBe(2)
    expect(cornerShades(tiles([daily({ apiName: '그림 없는 항목', kind: 'quest', questState: 0 })]))).toBe(0)
  })

  it('진행 불가 · 마감은 `CLEAR` 없는 흐린 글자다', () => {
    const blocked = tiles([daily({ contentKey: MONSTER_PARK, nowCount: 3, maxCount: 14 })], { level: 104 })
    const closed = tiles([weekly({ contentKey: 'epic_dungeon_aurum_regis', kind: 'quest', questState: 0 })], { closedKeys: ['epic_dungeon_aurum_regis'] })
    expect(blocked).toContain('진행 불가')
    expect(closed).toContain('마감')
    for (const markup of [blocked, closed]) {
      expect(markup).toContain('text-media-ink-muted')
      expect(markup).not.toContain('CLEAR')
    }
  })
})

describe('타일 글자', () => {
  it.each([
    ['횟수', daily({ contentKey: MONSTER_PARK, nowCount: 7, maxCount: 14 }), '7', '/14'],
    ['점수', weekly({ contentKey: GUILD_UNDERGROUND_WATERWAY_KEY, nowCount: 2400 }), '2400', '점'],
    ['층', weekly({ contentKey: MU_LUNG_DOJO_KEY, kind: 'quest', nowCount: 61, questState: 1 }), '61', '층'],
    ['조사 횟수', weekly({ contentKey: FAITHFUL_INVESTIGATION_KEY, kind: 'quest', nowCount: 2, questState: 1 }), '2', '회 완료'],
  ])('%s: 숫자를 위젯 큰 값으로, 뒤의 단위를 작은 흐린 글자로 쓴다', (_, item, value, unit) => {
    const markup = tiles([item])
    expect(markup).toMatch(new RegExp(`class="[^"]*text-base font-bold[^"]*">${value}</span><span class="[^"]*text-11[^"]*">${unit}</span>`))
  })

  it('진행률 바는 없다. 진행 정도는 횟수 글자로 읽는다', () => {
    expect(tiles([daily({ contentKey: MONSTER_PARK, nowCount: 7, maxCount: 14 })])).not.toContain('progressbar')
  })

  it('지역이 있는 이름은 지역과 내용 두 줄이고, 단어 중간에서 끊기는 긴 이름은 shortName 한 줄이다', () => {
    const region = tiles([daily({ contentKey: GEARDRAK, apiName: '기어드락 크로노스의 잔재 수집', kind: 'quest', questState: 0 })])
    expect(region).toContain('>기어드락</span>')
    expect(region).toContain('>크로노스의 잔재 수집</span>')
    const short = tiles([weekly({ contentKey: MONSTER_PARK_EXTREME_KEY, kind: 'quest', questState: 0 })])
    expect(short).toContain('>익스트림 몬스터파커</span>')
    expect(short).not.toContain('도전해보겠나')
  })

  it('이름은 넘치면 말줄임표로 한 줄에 줄인다', () => {
    expect(tiles([daily({ contentKey: GEARDRAK, kind: 'quest', questState: 0 })])).toContain('truncate')
  })
})

describe('본문', () => {
  it('제목 아래에 받은 시각이 서고, 카드가 있으면 일일 · 주간 · 공유 탭이 선다', () => {
    const markup = body({ kind: 'cards', cards: [ADELE] })
    expect(markup).toContain('12:34:56 기준')
    expect(markup).toContain('role="radiogroup"')
    expect(markup).toContain('공유')
  })

  // 재기 전의 본문 폭 1200 으로 그린 것이다. 셋이 서는 줄의 타일은 129, 하나뿐인 줄의 타일은 139 다
  it('넓은 폭은 판을 받은 차례대로 놓고, 타일 수에 맞춘 폭과 그 줄의 타일 폭을 판에 넘긴다', () => {
    const card = (name: string, count: number): ContentCardView => ({
      key: name,
      head: { kind: 'character', name, level: 285, imageUrl: null, worldKey: null, unavailable: false },
      body: { kind: 'list', list: listOf('그란디스', GRANDIS.slice(0, count)) },
    })
    const markup = body({ kind: 'cards', cards: [card('첫째', 2), card('둘째', 4), card('셋째', 1), card('넷째', 8)] })

    expect([...markup.matchAll(/>(첫째|둘째|셋째|넷째)<\/span>/g)].map((match) => match[1])).toEqual(['첫째', '둘째', '셋째', '넷째'])
    expect([...markup.matchAll(/grid-template-columns:repeat\((\d+), ([\d.]+)px\)/g)].map((match) => [Number(match[1]), Number(match[2])])).toEqual([
      [2, 129],
      [4, 129],
      [1, 129],
      [8, 139],
    ])
    expect([...markup.matchAll(/grid-row:(\d+) \/ span (\d+)/g)].map((match) => [Number(match[1]), Number(match[2])])).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
      [2, 1],
    ])
  })

  it('큰 판 옆에는 타일이 적은 다음 판들을 위아래로 쌓고, 큰 판은 그 줄 수만큼 내려온다', () => {
    const card = (key: string, count: number): ContentCardView => ({
      ...ADELE,
      key,
      body: { kind: 'list', list: listOf('그란디스', Array.from({ length: count }, (_, index) => `${key} ${index}`)) },
    })
    const markup = body({ kind: 'cards', cards: [card('큰 판', 18), card('작은 판', 2), card('더 작은 판', 1)] })
    expect([...markup.matchAll(/grid-row:(\d+) \/ span (\d+)/g)].map((match) => [Number(match[1]), Number(match[2])])).toEqual([
      [1, 2],
      [1, 1],
      [2, 1],
    ])
  })

  it('추적 캐릭터가 없으면 탭 없이 캐릭터를 고르러 가는 안내다', () => {
    const markup = body({ kind: 'no-characters' })
    expect(markup).toContain('표시할 캐릭터가 없습니다')
    expect(markup).toContain('캐릭터 선택하기</button>')
    expect(markup).not.toContain('role="radiogroup"')
  })

  it('불러오는 동안에는 빈 안내로 그리지 않는다', () => {
    const markup = body({ kind: 'loading' })
    expect(markup).toContain('불러오고 있어요')
    expect(markup).not.toContain('없습니다')
  })

  it('`컨텐츠 관리` 는 관리 함수를 줄 때(수동 추적)만 선다', () => {
    expect(body({ kind: 'cards', cards: [ADELE] }, noop)).toContain('컨텐츠 관리')
    expect(body({ kind: 'cards', cards: [ADELE] })).not.toContain('컨텐츠 관리')
  })

  it('빈 목록 · 조회할 수 없는 캐릭터 · 메이플 ID 카드의 안내와 머리', () => {
    const markup = body({
      kind: 'cards',
      cards: [
        { ...ADELE, body: { kind: 'empty', title: '추적할 일일 컨텐츠가 없습니다', description: '컨텐츠 관리에서 매일 챙길 항목을 골라주세요' } },
        { ...ADELE, key: 'x', body: { kind: 'unavailable' } },
        { key: 'm', head: { kind: 'mapleId', name: '본계정', members: ['아델', '강은호'] }, body: { kind: 'pending' } },
      ],
    })
    expect(markup).toContain('추적할 일일 컨텐츠가 없습니다')
    expect(markup).toContain('이 캐릭터는 조회할 수 없습니다')
    expect(markup).toContain('캐릭터 2명 · 아델, 강은호')
  })
})

describe('컨텐츠 관리 창', () => {
  const groups: ContentManageGroupView[] = [
    {
      key: 'guild',
      label: '길드',
      rows: [
        { key: 'mission', name: '주간 미션 포인트', art: { source: null, crop: COVER_CROP, iconUrl: null }, checked: true, locked: false },
        { key: 'flag', name: '플래그 레이스', art: { source: null, crop: COVER_CROP, iconUrl: null }, checked: false, locked: true },
      ],
    },
  ]
  const window = (canSave: boolean) =>
    html(
      <ContentManageWindow
        head={{ kind: 'character', name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false }}
        tab="weekly"
        tabs={['daily', 'weekly', 'shared']}
        onSelectTab={noop}
        groups={groups}
        onToggle={noop}
        canSave={canSave}
        saving={false}
        onSave={noop}
        onClose={noop}
      />,
    )

  it('묶음 제목은 켠 줄의 수이고, 길드에 가입하지 않은 캐릭터의 꺼진 길드 줄은 누를 수 없다', () => {
    const markup = window(true)
    expect(markup).toContain('추적 1/2')
    expect(markup).toContain('길드 가입 시 진행 가능')
    expect(markup).toMatch(/aria-checked="false" disabled=""/)
  })

  it('바꾼 것이 없으면 저장을 누를 수 없다', () => {
    expect(window(false)).toMatch(/<button type="button" disabled="" aria-busy="false"[^>]*>(<span>)?저장/)
  })

  it('저장 확인 창은 아이콘 없이 묻는다', () => {
    const markup = html(
      <NoticeModal title="저장하지 않은 변경이 있어요" description="바꾼 내용을 저장할까요?" action={{ label: '저장', onClick: noop }} onClose={noop} />,
    )
    expect(markup).not.toContain('rounded-full bg-accent-soft')
    expect(markup).toContain('저장하지 않은 변경이 있어요')
  })
})

describe('컨텐츠 관리 창의 값', () => {
  const adele: ContentCharacterView = {
    ocid: 'adele',
    characterName: '아델',
    level: 298,
    dailyContents: [],
    weeklyContents: [],
    isStale: false,
    syncedAt: null,
    error: null,
  }
  const source: ContentManageSource = {
    characters: [adele],
    mapleIds: { ofOcid: { adele: 'main' }, order: ['main'] },
    manualTrackedByOcid: { adele: [{ contentKey: 'daily_quest_cernium', kind: 'daily' }] },
    saveManualContentDraft: async () => {},
    saveManualSharedDraft: async () => {},
  }

  // 캔버스에는 저장소가 없어서 창이 읽는 값을 배선이 넘긴다. 창이 스토어 · 쿼리를 다시 읽으면 캔버스에서 빈 창이 된다
  it('쿼리 없이 배선이 넘긴 캐릭터와 추적 목록으로 그린다', () => {
    const markup = html(<ContentManageModal ocid="adele" mapleId="main" initialTab="daily" source={source} onClose={noop} />)
    expect(markup).toContain('아델')
    expect(markup).toMatch(/추적 1\/\d+/)
    expect(markup).toContain('>공유<')
  })

  it('메이플 ID 소속을 모르면 공유 탭을 두지 않는다', () => {
    const markup = html(<ContentManageModal ocid="adele" mapleId={null} initialTab="shared" source={{ ...source, mapleIds: null }} onClose={noop} />)
    expect(markup).not.toContain('>공유<')
    expect(markup).toMatch(/추적 1\/\d+/)
  })
})

describe('제목 줄', () => {
  it('받은 시각이 없으면 아래 줄을 두지 않는다', () => {
    expect(html(<PageTitleRow title="컨텐츠 스케줄러" faq={null} caption="" />)).not.toContain('text-text-subtle')
  })
})
