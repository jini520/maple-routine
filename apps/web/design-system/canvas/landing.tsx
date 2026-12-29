/**
 * Figma `Web/비로그인` 페이지의 캔버스 화면. 넓은 폭의 페이지 섹션과 좁음 · 중간 폭의 페이지이고, 소식은 웹 데모 소식 묶음이다. Figma 의
 * `비로그인 · 부품` 섹션은 두 변형 모두 페이지 섹션의 본문과 같은 그림이라 옮기지 않는다. 일러스트 원본과 올린 그림은 그림 재료라 옮기지
 * 않는다
 */
import { LandingBody } from '../../src/components/templates/LandingBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import { DEMO_NOTICE_FEED } from '../notices'
import { noop, WebPage } from './frame'
import { narrowScene, PAGE_WIDTH, type CanvasPage } from './layout'

function LandingPage({ theme }: { readonly theme: WebTheme }): React.JSX.Element {
  return (
    <WebPage pathname="/" theme={theme} signedIn={false}>
      <LandingBody feed={DEMO_NOTICE_FEED} onOpenDetail={noop} onOpenList={noop} onSignInPress={noop} />
    </WebPage>
  )
}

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
            render: (theme) => <LandingPage theme={theme} />,
          },
        ],
      },
    ],
    [
      {
        id: 'web-landing-narrow',
        title: '비로그인 · 좁음 · 중간 폭',
        themes: ['light', 'dark'],
        items: [
          narrowScene('phone', '비로그인 홈 · 좁은 폭 390', (theme) => <LandingPage theme={theme} />, { height: 3972 }),
          narrowScene('mid', '비로그인 홈 · 중간 폭 820', (theme) => <LandingPage theme={theme} />, { height: 3019 }),
        ],
      },
    ],
  ],
}
