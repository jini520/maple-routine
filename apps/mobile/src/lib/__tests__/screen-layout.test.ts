// 화면 크기 구간. 콘텐츠 폭 · 세로 막대 · 위아래 여백이 모두 이 판정 하나를 따르므로, 판정이 갈리면 화면마다 다른 배치가 선다.

import { resolveScreenLayout } from '../screen-layout'

/** iOS 27.1 시뮬레이터에서 잰 값(2026-11-10). */
const 듀오_외부 = { platform: 'ios', windowWidthPx: 466, windowHeightPx: 678, insetRightPx: 84 }

describe('오른쪽 안전영역이 있으면 화면 크기와 상관없이 오른쪽 레일 화면이다', () => {
  it('아이폰 듀오 외부 화면은 side-rail 이고 콘텐츠 폭은 오른쪽 안전영역을 뺀 382 다', () => {
    const layout = resolveScreenLayout(듀오_외부)

    expect(layout.kind).toBe('side-rail')
    expect(layout.contentWidthPx).toBe(382)
    expect(layout.railWidthPx).toBe(84)
  })

  // 안쪽 화면은 짧은 변이 600 을 넘지만 외부 화면과 같은 레일이 있다. 레일을 무시하면 오른쪽 위가 OS 의 시계에 가린다.
  it('아이폰 듀오 안쪽 화면(가로 951×669, 오른쪽 84)도 side-rail 이고 콘텐츠 폭은 867 이다', () => {
    const layout = resolveScreenLayout({ platform: 'ios', windowWidthPx: 951, windowHeightPx: 669, insetRightPx: 84 })

    expect(layout.kind).toBe('side-rail')
    expect(layout.contentWidthPx).toBe(867)
  })
})

describe('오른쪽 레일이 없으면 콘텐츠 폭이 구간을 고른다', () => {
  // 구간이 어긋나면 같은 폭에서 앱과 웹이 다른 배치를 쓴다. 600 · 1024 는 웹의 폭 구간과 같은 값이다.
  it.each([
    ['바형 폰', 390, 844, 'phone'],
    ['폴드8 외부 화면', 447, 706, 'phone'],
    ['폭이 600 보다 좁은 아이패드 분할 화면', 507, 1024, 'phone'],
    ['폴드8 안쪽 화면 세로', 702, 930, 'mid'],
    ['아이패드 세로', 820, 1180, 'mid'],
    ['폴드8 안쪽 화면 가로', 930, 702, 'mid'],
    ['아이패드 프로 13 세로', 1032, 1376, 'wide'],
    ['아이패드 가로', 1180, 820, 'wide'],
  ])('%s(%i × %i)는 %s 다', (_이름, windowWidthPx, windowHeightPx, kind) => {
    const layout = resolveScreenLayout({ platform: 'ios', windowWidthPx, windowHeightPx, insetRightPx: 0 })

    expect(layout.kind).toBe(kind)
    expect(layout.contentWidthPx).toBe(windowWidthPx)
    expect(layout.railWidthPx).toBe(0)
  })
})

describe('본문 폭', () => {
  const 본문 = (windowWidthPx: number) => {
    const { bodyInsetPx, bodyWidthPx } = resolveScreenLayout({ platform: 'ios', windowWidthPx, windowHeightPx: 1000, insetRightPx: 0 })
    return { bodyInsetPx, bodyWidthPx }
  }

  it('태블릿은 양옆 24 를 띄우고 1040 에서 멈춘다. 화면이 주는 16 을 뺀 나머지가 bodyInsetPx 다', () => {
    expect(본문(820)).toEqual({ bodyInsetPx: 8, bodyWidthPx: 772 })
    expect(본문(1088)).toEqual({ bodyInsetPx: 8, bodyWidthPx: 1040 })
    expect(본문(1180)).toEqual({ bodyInsetPx: 54, bodyWidthPx: 1040 })
  })

  // 폰과 오른쪽 레일 화면의 배치는 바꾸지 않는다.
  it('바형 폰과 오른쪽 레일 화면은 더 비우지 않는다', () => {
    expect(본문(390)).toEqual({ bodyInsetPx: 0, bodyWidthPx: 358 })
    expect(resolveScreenLayout(듀오_외부)).toMatchObject({ bodyInsetPx: 0, bodyWidthPx: 350 })
  })
})

// 안드로이드의 옆 안전영역은 화면 구멍(카메라 컷아웃) 자리다. 폭 64 인 세로 막대가 들어가지 않아 레일 배치를 켜면 막대가 콘텐츠와 겹친다.
describe('안드로이드는 오른쪽 안전영역을 판정에 쓰지 않는다', () => {
  it('폴드8 안쪽 화면을 세로로 돌려 오른쪽 안전영역 52 가 와도 레일 화면이 아니고 콘텐츠 폭은 창 폭이다', () => {
    const layout = resolveScreenLayout({ platform: 'android', windowWidthPx: 733, windowHeightPx: 972, insetRightPx: 52 })

    expect(layout.kind).toBe('mid')
    expect(layout.contentWidthPx).toBe(733)
    expect(layout.railWidthPx).toBe(0)
    expect(layout.edgeGapPx).toBe(0)
  })
})

describe('위아래 여백', () => {
  it('side-rail 에서만 24 이고 phone 은 0 이다', () => {
    expect(resolveScreenLayout(듀오_외부).edgeGapPx).toBe(24)
    expect(resolveScreenLayout({ ...듀오_외부, insetRightPx: 0 }).edgeGapPx).toBe(0)
  })
})
