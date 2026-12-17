/**
 * Figma `Web/비로그인` 페이지의 캔버스 화면. 페이지 섹션 하나이고, 소식은 웹 데모 소식 묶음이다. Figma 의 `비로그인 · 부품` 섹션은 두
 * 변형 모두 페이지 섹션의 본문과 같은 그림이라 옮기지 않는다. 일러스트 원본과 올린 그림은 그림 재료라 옮기지 않는다
 */
import { LandingBody } from '../../src/components/templates/LandingBody'
import { DEMO_NOTICE_FEED } from '../notices'
import { noop, WebPage } from './frame'
import { PAGE_WIDTH, type CanvasPage } from './layout'

export const page: CanvasPage = {
  name: 'Web/비로그인',
  rows: [
    [
      {
        id: 'web-landing-page',
        title: '비로그인 · 페이지',
        themes: ['light', 'dark'],
        items: [
          {
            name: '비로그인 홈',
            width: PAGE_WIDTH,
            height: 2315,
            render: (theme) => (
              <WebPage pathname="/" theme={theme} signedIn={false}>
                <LandingBody feed={DEMO_NOTICE_FEED} onOpenDetail={noop} onOpenList={noop} onSignInPress={noop} />
              </WebPage>
            ),
          },
        ],
      },
    ],
  ],
}
