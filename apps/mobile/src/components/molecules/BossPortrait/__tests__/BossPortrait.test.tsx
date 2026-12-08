// 보스 초상. 2줄 규칙과 그림 분기, 그리고 그림을 상자에 놓는 두 길을 본다.
//
// 서버가 크롭대로 자른 원형 아이콘이 있으면 `expo-image` 로 상자를 덮는다. 자른 그림이 없으면 원본을 크롭 줄대로 RN `<Image>` 에
// 놓는다. 퍼센트 배치가 맞게 나오는지는 `lib/__tests__/image-crop-layout.test.ts` 의 순수 함수 케이스가 든다.
import { flattenStyle, renderAtom, 기본테마 } from '../../../__tests__/render-atom'
import { assetIdOfPath } from '../../../../assets/__tests__/asset-uri'
import { assetFilesTable } from '@maple-routine/core/lib/assets/asset-files'
import { BossPortrait } from '../BossPortrait'

const 루시드 = assetIdOfPath('bosses/lucid.webp') ?? null

const fixtureFiles = assetFilesTable.get()
afterEach(() => assetFilesTable.set(fixtureFiles))

/** 서버가 자른 루시드의 원형 아이콘을 그림 목록에 더한다. fixture 는 자르기 전의 응답이라 원본만 든다. */
function addCutIcon(): string {
  const sha = 'e'.repeat(64)
  const cut = { id: `cut:boss_portrait_icon:${루시드}`, file: `${sha}.webp`, sha256: sha, sizeBytes: 10, width: 144, height: 144 }
  assetFilesTable.set({ ...fixtureFiles, files: [...fixtureFiles.files, cut] })
  return cut.file
}

describe('BossPortrait', () => {
  it('그림이 있는 초상은 원형으로 잘린 이미지다', async () => {
    const { getByTestId, queryByText } = await renderAtom(
      <BossPortrait portraitAssetId={루시드} label="루시드" />,
    )

    const portrait = getByTestId('boss-portrait')
    expect(portrait.props.accessibilityLabel).toBe('루시드')
    // 웹 `role="img"` 의 짝. 플레이스홀더에는 없다(그쪽은 이름만 읽힌다).
    expect(portrait.props.role).toBe('img')
    expect(queryByText('?')).toBeNull()

// 원형 클리핑은 **우리가 명시해야 한다**. 배경이 아니라 `Image` 라 둥근 모서리가
    // 저절로 잘랐지만 RN 의 `<Image>` 는 자식이라 부모가 자르지 않으면 네모로 삐져나온다.
    expect(flattenStyle(portrait.props.style)).toMatchObject({
      borderRadius: 9999,
      overflow: 'hidden',
    })

    // 그림이 **그림 목록에 있는 파일**이라는 것이 계약이다. id 가 안 풀리면 조용히 플레이스홀더로
    // 떨어지므로, 소스가 실재하는지까지 본다.
    expect(getByTestId('boss-portrait-image').props.source).toBeDefined()
  })

  it('label 을 접근성 이름으로 갖는 원형 플레이스홀더를 그린다', async () => {
    const { getByTestId, getByText } = await renderAtom(
      <BossPortrait portraitAssetId={null} label="벨로나" />,
    )

    const portrait = getByTestId('boss-portrait')
    expect(portrait.props.accessibilityLabel).toBe('벨로나')
    expect(getByText('?')).toBeTruthy()
    expect(flattenStyle(portrait.props.style)).toMatchObject({
      borderRadius: 9999,
      backgroundColor: 기본테마.surface2,
    })
  })

  // 격자로 서는 자리(가계부의 처치 타일)를 위한 둘째 모양. 원이 격자로 서면
  // 네 귀가 비어 사이가 성겨 보인다.
  it('네모를 지정하면 귀만 둥근 상자다. 기본은 원형 그대로다', async () => {
    const 네모 = await renderAtom(
      <BossPortrait portraitAssetId={루시드} label="루시드" shape="square" />,
    )
    expect(flattenStyle(네모.getByTestId('boss-portrait').props.style)).toMatchObject({
      borderRadius: 8,
      overflow: 'hidden',
    })

    // 호출부 둘(보스 수익 행·보스 관리)이 안 바뀐다는 것이 계약이다.
    const 지정없음 = await renderAtom(<BossPortrait portraitAssetId={루시드} label="루시드" />)
    const 원형지정 = await renderAtom(
      <BossPortrait portraitAssetId={루시드} label="루시드" shape="circle" />,
    )
    expect(지정없음.toJSON()).toEqual(원형지정.toJSON())
  })

  it('플레이스홀더도 같은 모양을 따른다. 그림 유무로 귀가 달라지면 안 된다', async () => {
    const { getByTestId } = await renderAtom(
      <BossPortrait portraitAssetId={null} label="벨로나" shape="square" />,
    )

    expect(flattenStyle(getByTestId('boss-portrait').props.style).borderRadius).toBe(8)
  })

  it.each([
    ['그림 id 가 없을 때', null],
    ['그림 목록에 없는 id 일 때', '없는 그림 id'],
  ])('%s 는 플레이스홀더다. 그림이 없다는 사실을 화면이 인정한다', async (_label, slug) => {
    const { getByTestId, getByText } = await renderAtom(
      <BossPortrait portraitAssetId={slug} label="알 수 없는 보스" />,
    )

    expect(getByTestId('boss-portrait').props.accessibilityLabel).toBe('알 수 없는 보스')
    expect(getByText('?')).toBeTruthy()
  })

  // RN `<Image>` 의 `cover` 는 늘 가운데에 놓아 세로 자리를 줄 수 없어서, 자른 그림은 `expo-image` 가 덮는다.
  it('서버가 자른 원형 아이콘이 있으면 그 그림으로 상자를 덮는다', async () => {
    const file = addCutIcon()
    const { getByTestId } = await renderAtom(<BossPortrait portraitAssetId={루시드} label="루시드" />)

    const image = getByTestId('boss-portrait-image')
    expect(JSON.stringify(image.props.source)).toContain(file)
    expect(image.props.contentFit).toBe('cover')
    expect(image.props.contentPosition).toEqual({ left: '50%', top: '45%' })
  })

  // 서버가 자르지 못한 짝과 자른 그림이 없는 옛 사본이 이 길이다. fixture 의 루시드 아이콘 크롭은 폭 230 · 35% · 45% 다.
  it('자른 그림이 없으면 원본을 크롭 줄대로 놓는다', async () => {
    const { getByTestId } = await renderAtom(<BossPortrait portraitAssetId={루시드} label="루시드" />)

    const image = getByTestId('boss-portrait-image')
    expect(image.props.resizeMode).toBe('stretch')
    expect(flattenStyle(image.props.style)).toMatchObject({ width: '230%', left: '35%', top: '45%' })
  })
})
