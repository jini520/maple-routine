// 컨텐츠 줄 앞의 작은 그림. 웹 공유 컨텐츠 위젯 · 남은 스케줄과 카드 이름 앞 아이콘이 같은 표 칸을 읽는다.
import { bossPortraitArt, bossPortraitIconArt, bossPortraitTileArt, getDailyQuestRegionIconUrl } from '../../../lib/assets/asset-lookup'
import { COVER_CROP } from '../../../lib/image-crop'
import { findContent } from '../../../lib/scheduler/contents'
import { contentArtOf, contentIconOf, contentTileArtOf } from '../content-art'

const EPIC_DUNGEONS = [
  'epic_dungeon_high_mountain',
  'epic_dungeon_angler_company',
  'epic_dungeon_nightmare_paradise',
  'epic_dungeon_aurum_regis',
] as const

function backgroundOf(key: string) {
  const background = findContent(key)?.background
  if (background === undefined) throw new Error(`표에 배경이 없다: ${key}`)
  return background
}

describe('contentIconOf', () => {
  // 에픽 던전은 배경이 보스 초상이지만 줄 앞에는 지역 아이콘이 선다(사용자 지정 2026-12-08).
  it.each(EPIC_DUNGEONS)('%s 는 배경이 초상이어도 지역 아이콘이다', (key) => {
    const { portrait, regionIcon } = backgroundOf(key)
    const icon = contentIconOf(key)

    expect(regionIcon).toBeDefined()
    expect(icon.image).not.toBeNull()
    expect(icon).toEqual({ image: getDailyQuestRegionIconUrl(regionIcon ?? null), crop: COVER_CROP })
    expect(icon).not.toEqual(bossPortraitIconArt(portrait))
  })

  it('지역 아이콘이 없는 초상 배경 줄은 초상의 원형 아이콘이다', () => {
    const { portrait, regionIcon } = backgroundOf('maple_union_weekly_dragon')

    expect(regionIcon).toBeUndefined()
    expect(contentIconOf('maple_union_weekly_dragon')).toEqual(bossPortraitIconArt(portrait))
  })

  it('표에 없는 컨텐츠는 그림이 없다', () => {
    expect(contentIconOf(null).image).toBeNull()
    expect(contentIconOf('made_up_content').image).toBeNull()
  })
})

describe('contentArtOf', () => {
  // 카드 배경은 초상 그대로이고, 이름 앞에 같은 지역 아이콘을 세운다.
  it.each(EPIC_DUNGEONS)('%s 카드는 초상 배경에 지역 아이콘이다', (key) => {
    const { portrait, regionIcon } = backgroundOf(key)
    const art = contentArtOf(key)
    const background = bossPortraitArt(portrait)

    expect(art.source).toEqual(background.image)
    expect(art.crop).toEqual(background.crop)
    expect(art.iconUrl).toEqual(getDailyQuestRegionIconUrl(regionIcon ?? null))
    expect(art.iconUrl).not.toBeNull()
  })
})

describe('contentTileArtOf', () => {
  // 웹 타일은 카드 줄과 모양이 달라 서버가 타일 모양으로 따로 자른 그림을 깐다. 이름 앞 지역 아이콘은 카드와 같다.
  it.each(EPIC_DUNGEONS)('%s 타일은 초상의 타일 그림에 카드와 같은 지역 아이콘이다', (key) => {
    const { portrait } = backgroundOf(key)
    const tile = contentTileArtOf(key)
    const art = bossPortraitTileArt(portrait)

    expect(tile.source).toEqual(art.image)
    expect(tile.crop).toEqual(art.crop)
    expect(tile.iconUrl).toEqual(contentArtOf(key).iconUrl)
  })
})
