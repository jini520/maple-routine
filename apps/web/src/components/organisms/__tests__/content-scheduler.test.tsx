// 웹 컨텐츠 스케줄러. 앱과 같은 목록 계산(core `content-lists` · `content-status`)을 카드 격자에 펼칠 때 웹에서 새로 정한 것을 본다. 카드가
// 두 열을 차지하는 때와 그때 줄을 두 열로 세우는 차례, 카드의 안내, 수동 추적에서만 서는 `컨텐츠 관리`, 그림 카드 줄의 배지 · 바, 관리
// 창의 추적 수 · 길드 잠금 · 저장, 관리 창이 스토어 · 쿼리 없이 배선이 넘긴 값으로 그리는 것이다.
import type { ContentGroup, ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import type { DailyContent } from '@maple-routine/core/types'
import { COVER_CROP } from '@maple-routine/core/lib/image-crop'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ContentRow } from '../../molecules/ContentRow'
import { ContentSchedulerBody, type ContentCardView, type ContentSchedulerState } from '../../templates/ContentSchedulerBody'
import { ContentManageModal, ContentManageWindow, type ContentManageGroupView, type ContentManageSource } from '../ContentManageModal'
import { ContentGroups, contentCardSpan } from '../ContentScheduleCard'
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
const ARCANE = ['소멸의 여로', '츄츄 아일랜드', '레헬른']

const ADELE: ContentCardView = {
  key: 'a',
  head: { kind: 'character', name: '아델', level: 298, imageUrl: null, worldKey: null, unavailable: false },
  body: { kind: 'list', list: listOf('그란디스', GRANDIS) },
}

function body(state: ContentSchedulerState, onManage?: (key: string) => void): string {
  return html(<ContentSchedulerBody faq={null} caption="12:34:56 기준" tab="daily" onSelectTab={noop} state={state} onManage={onManage} />)
}

/** 줄 이름이 나오는 차례 */
function namesIn(markup: string, names: readonly string[]): string[] {
  return [...names].sort((a, b) => markup.indexOf(a) - markup.indexOf(b))
}

describe('카드의 열', () => {
  it('묶음에 줄이 여섯 이상이면 카드가 두 열을 차지한다. 다섯까지는 한 열이다', () => {
    expect(contentCardSpan(listOf('아케인 리버', ARCANE))).toBe(1)
    expect(contentCardSpan(listOf('아케인 리버', [...ARCANE, '아르카나', '모라스']))).toBe(1)
    expect(contentCardSpan(listOf('아케인 리버', [...ARCANE, '아르카나', '모라스', '에스페라']))).toBe(2)
    expect(contentCardSpan(null)).toBe(1)
  })

  it('두 열 카드는 위에서 아래로 읽고 다음 열로 넘어간다. 홀수면 첫 열이 하나 길다', () => {
    const markup = html(<ContentGroups list={listOf('그란디스', GRANDIS.slice(0, 7))} columns={2} />)
    const columns = markup.split('min-w-0 flex-1 flex-col gap-1.5').slice(1)
    expect(columns).toHaveLength(2)
    expect(namesIn(columns[0], GRANDIS.slice(0, 7)).filter((name) => columns[0].includes(name))).toEqual(GRANDIS.slice(0, 4))
    expect(GRANDIS.slice(4, 7).every((name) => columns[1].includes(name))).toBe(true)
  })
})

describe('본문', () => {
  it('제목 아래에 받은 시각이 서고, 카드가 있으면 일일 · 주간 · 공유 탭이 선다', () => {
    const markup = body({ kind: 'cards', cards: [ADELE] })
    expect(markup).toContain('12:34:56 기준')
    expect(markup).toContain('role="radiogroup"')
    expect(markup).toContain('공유')
  })

  it('추적 캐릭터가 없으면 탭 없이 캐릭터를 고르러 가는 안내다', () => {
    const markup = body({ kind: 'no-characters' })
    expect(markup).toContain('표시할 캐릭터가 없습니다')
    expect(markup).toContain('href="/settings/app#characters"')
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

describe('그림 카드 줄', () => {
  it('완료는 today 와 같은 초록, 횟수는 third 배지와 바를 단다', () => {
    const done = html(<ContentRow name="소멸의 여로" art={null} badge={{ label: '완료', tone: 'done' }} />)
    expect(done).toContain('bg-media-done')
    const count = html(<ContentRow name="몬스터파크" art={null} badge={{ label: '7/14', tone: 'count' }} progress={{ now: 7, max: 14 }} />)
    expect(count).toContain('bg-third-tint')
    expect(count).toContain('width:50%')
    expect(count).toContain('aria-valuenow="7"')
  })

  it('최대가 0 인 횟수는 바를 그리지 않는다. 0/0 을 다 채운 바로 읽으면 끝낸 것처럼 보인다', () => {
    expect(html(<ContentRow name="새 컨텐츠" art={null} progress={{ now: 0, max: 0 }} />)).not.toContain('progressbar')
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
