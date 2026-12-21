/**
 * `Web/없는 주소` 페이지의 캔버스 화면. 없는 주소의 페이지를 그대로 그린다. 캔버스는 본문 최소 높이를 걷으므로, 판이 채울 높이를
 * 광고 자리가 없는 넓은 틀의 본문 최소 높이(화면 높이에서 본문 위끝 196 · footer 위 여백 48 · 단풍잎 칸 위끝 228 을 뺀 값)로 준다
 */
import NotFound from '../../src/app/not-found'
import { WebPage } from './frame'
import { PAGE_WIDTH, VIEWPORT_HEIGHT, type CanvasPage } from './layout'

const BODY_MIN_HEIGHT = VIEWPORT_HEIGHT - 472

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
            render: (theme) => (
              <WebPage pathname="/없는-주소" theme={theme} signedIn={false}>
                <div className="flex flex-col" style={{ minHeight: BODY_MIN_HEIGHT }}>
                  <NotFound />
                </div>
              </WebPage>
            ),
          },
        ],
      },
    ],
  ],
}
