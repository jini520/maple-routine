import { COVER_CROP } from '../../image-crop'
import { bossPortraitArt, bossPortraitIconArt, bossPortraitTileArt, dailyQuestRegionArt, dailyQuestRegionTileArt } from '../asset-lookup'
import { assetFilesTable, tileImagesReady } from '../asset-files'
import { imageCropsTable } from '../image-crops'
import type { ImageCropRow } from '../../../types/game-data'

const sha = (seed: string) => seed.repeat(64)
const file = (id: string, seed: string, width = 1000, height = 500) => ({
  id,
  file: `${sha(seed)}.webp`,
  sha256: sha(seed),
  sizeBytes: 10,
  width,
  height,
})
const crop = (type: ImageCropRow['type'], assetId: string, widthPercent: number, x: number, y: number): ImageCropRow => ({
  type,
  assetId,
  widthPercent,
  positionXPercent: x,
  positionYPercent: y,
})

const fixtureFiles = assetFilesTable.get()
const fixtureCrops = imageCropsTable.get()

afterEach(() => {
  assetFilesTable.set(fixtureFiles)
  imageCropsTable.set(fixtureCrops)
  tileImagesReady.set(true)
})

describe('잘라 쓰는 그림의 조회', () => {
  // 자른 그림은 폭 280 상자에서 보이던 모습이다. 상자를 덮고 크롭 줄의 세로 자리에 놓아야 넓은 카드에서도 원본을 크롭대로 그린 것과
  // 같은 곳이 보인다. 가로는 자른 그림이 카드 폭에 맞아 자리가 상관없고, 280 보다 좁은 칸에서는 가운데가 보인다.
  it('서버가 자른 그림이 있으면 그 그림을 덮어 그리고, 세로 자리는 크롭 줄의 값이다', () => {
    assetFilesTable.set({
      updatedAt: 't',
      files: [file('lucid', 'a'), file('cut:boss_portrait:lucid', 'b', 1120, 224), file('cut:boss_portrait_icon:lucid', 'c', 144, 144)],
    })
    imageCropsTable.set({
      updatedAt: 't',
      imageCrops: [crop('boss_portrait', 'lucid', 150, 100, 30), crop('boss_portrait_icon', 'lucid', 300, 40, 15)],
    })

    expect(bossPortraitArt('lucid')).toEqual({
      image: { uri: `${sha('b')}.webp`, width: 1120, height: 224 },
      crop: { kind: 'cover', positionXPercent: 50, positionYPercent: 30 },
    })
    expect(bossPortraitIconArt('lucid')).toEqual({
      image: { uri: `${sha('c')}.webp`, width: 144, height: 144 },
      crop: { kind: 'cover', positionXPercent: 50, positionYPercent: 15 },
    })
  })

  // 크롭 줄이 없는 짝은 서버가 가운데를 잘랐다. 지금 컨텐츠 배경 초상의 원형 아이콘이 그렇다.
  it('크롭 줄이 없이 자른 그림은 가운데에 놓는다', () => {
    assetFilesTable.set({ updatedAt: 't', files: [file('cut:boss_portrait_icon:arkarium', 'c', 144, 144)] })
    imageCropsTable.set({ updatedAt: 't', imageCrops: [] })

    expect(bossPortraitIconArt('arkarium')?.crop).toEqual(COVER_CROP)
  })

  // 서버가 자르지 못하면 원본을 싣는다. 자른 그림이 없는 옛 사본도 원본만 든다.
  it('자른 그림이 없으면 원본을 크롭 줄대로 그리고, 줄이 없으면 상자를 덮는다', () => {
    assetFilesTable.set({ updatedAt: 't', files: [file('lucid', 'a'), file('map', 'd')] })
    imageCropsTable.set({ updatedAt: 't', imageCrops: [crop('boss_portrait', 'lucid', 150, 100, 30)] })

    expect(bossPortraitArt('lucid')).toEqual({
      image: { uri: `${sha('a')}.webp`, width: 1000, height: 500 },
      crop: { kind: 'sized', widthPercent: 150, positionXPercent: 100, positionYPercent: 30 },
    })
    expect(dailyQuestRegionArt('map')).toEqual({ image: { uri: `${sha('d')}.webp`, width: 1000, height: 500 }, crop: COVER_CROP })
  })

  // 같은 원본이라도 크롭 종류마다 자른 그림이 다르다. 카드를 원형 아이콘 그림으로 그리면 얼굴만 늘어난다.
  it('다른 크롭 종류로 자른 그림은 쓰지 않는다', () => {
    assetFilesTable.set({ updatedAt: 't', files: [file('cut:boss_portrait:map', 'b', 1120, 224)] })

    expect(dailyQuestRegionArt('map').image).toBeNull()
  })

  // 타일 그림은 서버가 타일과 같은 비율로 잘라 따로 목록에 싣는다. 크롭 숫자 없이 덮어 가운데에 놓으면 관리 화면에서 맞춘 모습이다.
  it('타일은 서버가 타일 모양으로 자른 그림을 덮어 가운데에 놓고, 그 그림이 없으면 카드 그림을 그린다', () => {
    assetFilesTable.set({
      updatedAt: 't',
      files: [file('cut:boss_portrait:lucid', 'b', 1120, 224), file('cut:daily_quest_region:map', 'e', 455, 91)],
      webFiles: [file('cut:boss_portrait_tile:lucid', 'f', 408, 222)],
    })
    imageCropsTable.set({ updatedAt: 't', imageCrops: [crop('boss_portrait', 'lucid', 150, 100, 30)] })

    expect(bossPortraitTileArt('lucid')).toEqual({ image: { uri: `${sha('f')}.webp`, width: 408, height: 222 }, crop: COVER_CROP })
    expect(dailyQuestRegionTileArt('map')).toEqual(dailyQuestRegionArt('map'))
    expect(bossPortraitTileArt(null)).toEqual({ image: null, crop: COVER_CROP })
  })

  // 앱은 타일 그림을 화면을 연 뒤에 받는다. 한 장씩 바꾸면 한 화면에 두 가지 그림이 섞인다.
  it('타일 그림을 모두 받기 전에는 카드 그림을 그린다', () => {
    assetFilesTable.set({
      updatedAt: 't',
      files: [file('cut:boss_portrait:lucid', 'b', 1120, 224)],
      webFiles: [file('cut:boss_portrait_tile:lucid', 'f', 408, 222)],
    })
    tileImagesReady.set(false)

    expect(bossPortraitTileArt('lucid')).toEqual(bossPortraitArt('lucid'))
  })

  it.each([
    ['그림 칸이 비면', null],
    ['그림 목록에 없는 id 면', '없는 그림 id'],
  ])('%s 그림이 없고 상자를 덮는다', (_label, assetId) => {
    expect(bossPortraitArt(assetId)).toEqual({ image: null, crop: COVER_CROP })
    expect(bossPortraitIconArt(assetId)).toEqual({ image: null, crop: COVER_CROP })
    expect(dailyQuestRegionArt(assetId)).toEqual({ image: null, crop: COVER_CROP })
  })
})
