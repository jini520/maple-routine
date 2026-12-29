/**
 * `Web/없는 주소` 페이지의 캔버스 화면. 없는 주소의 페이지를 그대로 그린다. 캔버스는 본문 최소 높이를 걷으므로, 판이 채울 높이를
 * 광고 자리가 없는 넓은 틀의 본문 최소 높이(화면 높이에서 본문 위끝 196 · footer 위 여백 48 · 단풍잎 칸 위끝 228 을 뺀 값)로 준다.
 * 좁음 · 중간 폭은 `PageFrame` 이 화면 높이에서 빼는 값(좁음 478 · 중간 300)을 뺀다
 */
import NotFound from '../../src/app/not-found'
import type { WebTheme } from '../../src/theme/theme-boot'
import { WebPage } from './frame'
import { FRAME_SCREENS, narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type CanvasPage } from './layout'

/** 없는 주소의 페이지. `minHeight` 는 본문 판이 채우는 높이다 */
function MissingPage({ theme, minHeight }: { readonly theme: WebTheme; readonly minHeight: number }): React.JSX.Element {
  return (
    <WebPage pathname="/없는-주소" theme={theme} signedIn={false}>
      <div className="flex flex-col" style={{ minHeight }}>
        <NotFound />
      </div>
    </WebPage>
  )
}

export const page: CanvasPage = {
  name: 'Web/없는 주소',
  rows: [
    [
      {
        id: 'web-not-found-page',
        title: '없는 주소 · 페이지',
        themes: ['light', 'dark'],
        items: [
          {
            name: '없는 주소',
            width: PAGE_WIDTH,
            height: VIEWPORT_HEIGHT,
            render: (theme) => <MissingPage theme={theme} minHeight={VIEWPORT_HEIGHT - 472} />,
          },
        ],
      },
    ],
    [
      {
        id: 'web-not-found-narrow',
        title: '없는 주소 · 좁음 · 중간 폭',
        themes: ['light', 'dark'],
        items: [
          narrowScene('phone', '없는 주소 · 좁은 폭 390', (theme) => <MissingPage theme={theme} minHeight={FRAME_SCREENS.phone.height - 478} />, { height: 1038 }),
          narrowScene('mid', '없는 주소 · 중간 폭 820', (theme) => <MissingPage theme={theme} minHeight={FRAME_SCREENS.mid.height - 300} />, { height: 1526 }),
        ],
      },
    ],
  ],
}
