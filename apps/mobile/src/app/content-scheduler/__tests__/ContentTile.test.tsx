// 컨텐츠 타일. 상태마다 무엇을 그리는가만 본다. 상태를 고르는 규칙은 core 의 `content-tile.spec.ts` 가 본다.
//
// 그림은 서버 경로로 본다. `assetUri` 가 받은 그림의 파일 이름을 그림 목록에서 경로로 되짚는다.
import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { assetFilesTable, tileImagesReady } from '@maple-routine/core/lib/assets/asset-files'
import type { ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import { findContent } from '@maple-routine/core/lib/scheduler/contents'
import type { DailyContent, WeeklyContent } from '@maple-routine/core/types'
import { act } from '@testing-library/react-native'

import { assetUri } from '../../../assets/__tests__/asset-uri'
import { flattenStyle, renderAtom } from '../../../components/__tests__/render-atom'
import { ContentTile } from '../ContentTile'

const HIDDEN = { includeHiddenElements: true } as const
const BASE = { contentKey: null, apiName: '항목', kind: 'contents' as const, isRegistered: true, nowCount: 0, maxCount: 0, questState: null }
const daily = (overrides: Partial<DailyContent>): ScheduledContent => ({ section: 'daily', content: { ...BASE, ...overrides } })
const weekly = (overrides: Partial<WeeklyContent>): ScheduledContent => ({ section: 'weekly', content: { ...BASE, ...overrides } })

const LIST = { characterLevel: 300, closedKeys: new Set<string>() }

type View = Awaited<ReturnType<typeof renderAtom>>
const renderTile = (item: ScheduledContent, list: Partial<typeof LIST> = {}): Promise<View> => renderAtom(<ContentTile item={item} list={{ ...LIST, ...list }} />)
const artUri = (view: View): string => assetUri(view.queryByTestId('schedule-tile-image', HIDDEN)?.props.source)
const opacityOf = (view: View, testID: string): unknown => flattenStyle(view.getByTestId(testID, HIDDEN).props.style).opacity

const PARK = { contentKey: 'monster_park', apiName: '몬스터파크' }
const LACHELN = { contentKey: 'daily_quest_lacheln', apiName: '[일일 퀘스트] 레헬른의 평온한 밤', kind: 'quest' as const }

describe('ContentTile', () => {
  it('횟수는 숫자와 단위로 나눠 그리고 지역 그림을 깐다', async () => {
    const view = await renderTile(daily({ ...PARK, nowCount: 7, maxCount: 14 }))

    expect(view.getByText('몬스터파크')).toBeTruthy()
    expect(view.getByText('7')).toBeTruthy()
    expect(view.getByText('/14')).toBeTruthy()
    expect(view.queryByLabelText('완료')).toBeNull()
    expect(artUri(view)).toContain('monsterPark')
  })

  it('지역이 있는 이름은 지역 줄과 내용 줄로 나눈다', async () => {
    const view = await renderTile(daily({ ...LACHELN, questState: 1 }))

    expect(view.getByText('레헬른')).toBeTruthy()
    expect(view.getByText('평온한 밤')).toBeTruthy()
    expect(artUri(view)).toContain('lacheln')
  })

  // 남은 일은 흐리지 않은 타일로 읽는다.
  it.each([0, 1] as const)('끝나지 않은 퀘스트(상태 %i)는 상태 글자 없이 또렷하게 그린다', async (questState) => {
    const view = await renderTile(daily({ ...LACHELN, questState }))

    expect(view.queryByText(/시작 안함|진행 중/)).toBeNull()
    expect(view.queryByLabelText('완료')).toBeNull()
    expect(opacityOf(view, 'schedule-tile-art')).toBe(1)
    expect(opacityOf(view, 'schedule-tile-text')).toBe(1)
  })

  it('끝난 타일은 그림과 글자를 흐리고 `완료` 로 읽히는 표시를 단다', async () => {
    const view = await renderTile(daily({ ...LACHELN, questState: 2 }))

    expect(view.getByLabelText('완료')).toBeTruthy()
    expect(opacityOf(view, 'schedule-tile-art')).toBe(0.14)
    expect(opacityOf(view, 'schedule-tile-text')).toBe(0.45)
  })

  // 점수와 층수는 상한이 없어 다 했다는 뜻의 표시가 맞지 않고, 끝난 뒤에도 읽을 값이다.
  it.each([
    ['지하 수로', { contentKey: 'guild_underground_waterway', apiName: '[길드] 지하 수로', nowCount: 1200 }, '1200'],
    ['무릉도장', { contentKey: 'mu_lung_dojo', apiName: '무릉도장', nowCount: 61 }, '61'],
  ])('%s은(는) 끝나도 흐리지 않고 완료 표시도 없다', async (_, content, value) => {
    const view = await renderTile(weekly(content))

    expect(view.getByText(value)).toBeTruthy()
    expect(view.queryByLabelText('완료')).toBeNull()
    expect(opacityOf(view, 'schedule-tile-art')).toBe(1)
    expect(opacityOf(view, 'schedule-tile-text')).toBe(1)
  })

  it('요구 레벨에 못 미치면 `진행 불가`, 주간 한도가 찼으면 `마감` 이다. 숫자와 완료 표시는 없다', async () => {
    const blocked = await renderTile(daily({ ...PARK, nowCount: 14, maxCount: 14 }), { characterLevel: 104 })
    expect(blocked.getByText('진행 불가')).toBeTruthy()
    expect(blocked.queryByText('14')).toBeNull()
    expect(blocked.queryByLabelText('완료')).toBeNull()

    const key = 'epic_dungeon_aurum_regis'
    const closed = await renderTile(weekly({ contentKey: key, apiName: '에픽 던전 : 아우룸 레기스', maxCount: 5 }), { closedKeys: new Set([key]) })
    expect(closed.getByText('마감')).toBeTruthy()
    expect(closed.queryByLabelText('완료')).toBeNull()
  })

  it('표에 없는 컨텐츠는 그림 없이 API 이름을 그린다', async () => {
    const view = await renderTile(weekly({ apiName: '에픽 던전 : 새 던전', nowCount: 1, maxCount: 5 }))

    expect(view.getByText('에픽 던전 : 새 던전')).toBeTruthy()
    expect(view.getByText('/5')).toBeTruthy()
    expect(artUri(view)).toBe('')
  })
})

// 타일 그림은 화면을 연 뒤에 받는다. 판이 `memo` 라 타일이 스스로 다시 그려야 한다.
describe('타일 그림을 받는 동안', () => {
  const fixture = assetFilesTable.get()

  afterEach(() => {
    assetFilesTable.set(fixture)
    tileImagesReady.set(true)
  })

  it('카드 그림을 깔고 있다가 모두 받으면 타일 그림으로 바꾼다', async () => {
    const key = 'epic_dungeon_angler_company'
    const portrait = findContent(key)?.background?.portrait ?? null
    const sha256 = 'f'.repeat(64)
    const tile = { id: `cut:boss_portrait_tile:${portrait}`, file: `${sha256}.webp`, sha256, sizeBytes: 1, width: 408, height: 222 }
    assetFilesTable.set({ ...fixture, webFiles: [tile] })
    tileImagesReady.set(false)

    const view = await renderTile(weekly({ contentKey: key, apiName: '에픽 던전 : 앵글러 컴퍼니', maxCount: 5 }))
    expect(view.getByTestId('schedule-tile-image', HIDDEN).props.source).toEqual(bossPortraitArt(portrait).image)

    await act(async () => tileImagesReady.set(true))
    expect(view.getByTestId('schedule-tile-image', HIDDEN).props.source).toEqual([expect.objectContaining({ uri: expect.stringContaining(tile.file) })])
  })
})
