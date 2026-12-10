/**
 * 웹 페이지 장면의 틀. 웹 레이아웃(`src/app/layout.tsx`)처럼 `PageFrame` 에 상단 바 · 공지 줄 · 바닥글을 달고, 가방 배선(`inventory-host.tsx`)
 * 처럼 오른쪽 아래에 인벤토리 가방을 띄운다. 배선이 스토어 · 쿼리에서 읽는 값은 데모 값으로 넣는다. 광고는 광고 단위 ID 가 없는 빌드처럼
 * 자리째 두지 않는다
 */
import { pickBannerNotice } from '@maple-routine/core/features/notice/pick-banner-notice'
import type { MaspiResponse } from '@maple-routine/core/server/market'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { InventoryButton } from '../../src/components/atoms/InventoryButton'
import { CharacterFace } from '../../src/components/molecules/CharacterFace'
import { WebFooter } from '../../src/components/organisms/WebFooter'
import { WebNoticeBar } from '../../src/components/organisms/WebNoticeBar'
import { WebTopBar } from '../../src/components/organisms/WebTopBar'
import { PageFrame } from '../../src/components/templates/PageFrame'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE } from '../demo'
import { DEMO_NOTICES } from '../notices'
import { SceneClockContext } from './clock'

/** 장면의 지금. 목요일 18:30 이라 일일 초기화까지 5시간 30분, 주간 초기화까지 6일 5시간 30분이 남는다 */
export const SCENE_NOW = Date.parse('2026-11-26T18:30:00+09:00')

/** 공지 줄의 MASPI. Figma 곡선의 여덟 점을 종가 9,119.00 · 전일 대비 +36.70 에 맞춘 값이다 */
const MASPI: MaspiResponse = {
  date: '2026-11-26',
  close: 9119,
  change: 36.7,
  series: [9021.13, 9045.6, 9033.37, 9070.07, 9057.83, 9094.53, 9082.3, 9119].map((value, index) => ({
    date: `2026-11-${String(19 + index).padStart(2, '0')}`,
    value,
  })),
}

/** 공지 줄의 공지. 공지 줄 배선처럼 앱 공지에서 가장 최근 것을 고른다 */
const NOTICE = pickBannerNotice(DEMO_NOTICES.app, [])

/** 상단 바 오른쪽 끝의 대표 캐릭터 얼굴. 계정 단추 배선(`account-actions.tsx`)과 같은 크기다 */
const FACE_PX = 36

export const noop = (): void => undefined

/**
 * 장면의 시각 상자. 안의 남은 시간 · D-day 가 장면의 지금으로 선다
 * @example <AtNow><TodayGreeting … /></AtNow>
 */
export function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={SCENE_NOW}>{children}</SceneClockContext.Provider>
}

/**
 * 웹 페이지 한 장. 테마는 칸 상자가 고르고, 상단 바의 다크 모드 단추가 그 반대를 그리도록 `theme` 을 함께 받는다. `canvas-page` 상자가
 * 창 높이에서 센 본문 최소 높이를 걷는다. 비로그인 장면은 웹 셸처럼 가방을 띄우지 않는다
 * @example <WebPage pathname="/today" theme="dark"><TodayBody … /></WebPage>
 */
export function WebPage({
  pathname,
  theme,
  signedIn = true,
  children,
}: {
  readonly pathname: string
  readonly theme: WebTheme
  readonly signedIn?: boolean
  readonly children: ReactNode
}): React.JSX.Element {
  return (
    <AtNow>
      <div className="canvas-page">
        <PageFrame
          topBar={
            <WebTopBar
              pathname={pathname}
              signedIn={signedIn}
              theme={theme}
              onToggleTheme={noop}
              onSignInPress={noop}
              accountActions={
                <span className="block size-9 shrink-0 rounded-full">
                  <CharacterFace imageUrl={ADELE.imageUrl} name={ADELE.name} size={FACE_PX} overFrame />
                </span>
              }
            />
          }
          noticeBar={<WebNoticeBar maspi={MASPI} notice={NOTICE} onNoticePress={noop} />}
          footer={<WebFooter onOpenReleaseNotes={noop} />}
        >
          {children}
        </PageFrame>
      </div>
      {signedIn ? (
        <div className="fixed right-7 bottom-7 z-30">
          <InventoryButton open={false} onPress={noop} />
        </div>
      ) : null}
    </AtNow>
  )
}

/** 이름이 `name` 인 단추. 접근 이름(`aria-label`)이 있으면 그것을, 없으면 글을 본다 */
function buttonNamed(root: HTMLElement, name: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name)
}

/** 다음 그림 한 장. 누른 단추가 연 창 · 팝오버가 자리를 잡은 뒤 다음 단추를 누른다 */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

/**
 * 장면을 그린 뒤 단추를 차례로 누르는 상자. 창의 단계와 팝오버를 코드가 여는 그대로 연다. 글꼴을 다 실은 뒤 누른다. 팝오버는 누를 때 잰
 * 단추 자리에 서기 때문이다. 단추를 찾지 못하면 칸 위에 빨간 글로 그 이름을 적는다. 정적 HTML 에 누를 이름을 적어 두어 테스트가 첫 단추를
 * 본다. 캔버스는 칸을 눌러도 부품에 누르기를 넘기지 않아서 연 팝오버가 닫히지 않는다
 * @param after 다 누른 뒤 장면에 하는 일. 보드를 끝까지 넘기는 것처럼 단추가 없는 일이다
 * @example <Pressed names={['수정']}>{scene}</Pressed>
 */
export function Pressed({
  names = [],
  after,
  children,
}: {
  readonly names?: readonly string[]
  readonly after?: (root: HTMLElement) => void
  readonly children: ReactNode
}): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const [missing, setMissing] = useState<string | null>(null)
  // 장면은 한 번 그리고 바뀌지 않는다. 누르기도 처음 그린 뒤 한 번이라, 처음 받은 이름과 할 일을 든다.
  const plan = useRef({ names, after })
  useEffect(() => {
    let stopped = false
    void (async () => {
      await document.fonts.ready
      for (const name of plan.current.names) {
        await nextFrame()
        if (stopped || root.current === null) return
        const button = buttonNamed(root.current, name)
        if (button === undefined) {
          setMissing(name)
          return
        }
        button.click()
      }
      await nextFrame()
      if (!stopped && root.current !== null) plan.current.after?.(root.current)
    })()
    return () => {
      stopped = true
    }
  }, [])
  return (
    <div ref={root} data-canvas-press={JSON.stringify(names)} style={{ display: 'contents' }}>
      {children}
      {missing === null ? null : (
        <p style={{ position: 'fixed', top: 8, left: 8, zIndex: 100, margin: 0, color: '#dc2626', font: '700 16px sans-serif' }}>누를 단추가 없다: {missing}</p>
      )}
    </div>
  )
}
