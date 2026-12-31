/**
 * 웹 페이지 장면의 틀. 웹 레이아웃(`src/app/layout.tsx`)처럼 `PageFrame` 에 상단 바 · 공지 줄 · 바닥글을 달고, 가방 배선(`inventory-host.tsx`)
 * 처럼 넓은 폭의 오른쪽 아래에 인벤토리 가방을 띄운다. 배선이 스토어 · 쿼리에서 읽는 값은 데모 값으로 넣는다. 광고는 광고 단위 ID 가 없는 빌드처럼
 * 자리째 두지 않는다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { pickBannerNotice } from '@maple-routine/core/features/notice/pick-banner-notice'
import type { FaqSheetKey } from '@maple-routine/core/lib/faq/faqs'
import type { MaspiResponse } from '@maple-routine/core/server/market'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { InventoryButton } from '../../src/components/atoms/InventoryButton'
import { CharacterFace } from '../../src/components/molecules/CharacterFace'
import { FaqModal } from '../../src/components/organisms/FaqModal'
import { WebFooter } from '../../src/components/organisms/WebFooter'
import { WebNoticeBar } from '../../src/components/organisms/WebNoticeBar'
import { WebTopBar } from '../../src/components/organisms/WebTopBar'
import { PageFrame } from '../../src/components/templates/PageFrame'
import { useFrame } from '../../src/frame/use-frame'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE } from '../demo'
import { DEMO_NOTICES } from '../notices'
import { SceneClockContext } from './clock'
import type { Scene } from './layout'

/** 장면의 지금. 목요일 18:30 이라 일일 초기화까지 5시간 30분, 주간 초기화까지 6일 5시간 30분이 남는다 */
export const SCENE_NOW = Date.parse('2026-11-26T18:30:00+09:00')

/** 공지 줄의 MASPI. Figma 곡선의 여덟 점을 종가 9,119.00 · 전일 대비 +36.70 에 맞춘 값이다 */
export const MASPI: MaspiResponse = {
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

/** 끝나지 않는 저장. 누른 단추가 서버 답을 기다리는 그림으로 남는다 */
export const pending = (): Promise<void> => new Promise(() => undefined)

/**
 * 장면의 시각 상자. 안의 남은 시간 · D-day 가 장면의 지금으로 선다
 * @example <AtNow><TodayGreeting … /></AtNow>
 */
export function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={SCENE_NOW}>{children}</SceneClockContext.Provider>
}

/**
 * 웹 페이지 한 장. 테마는 칸 상자가 고르고, 상단 바의 다크 모드 단추가 그 반대를 그리도록 `theme` 을 함께 받는다. `canvas-page` 상자가
 * 창 높이에서 센 본문 최소 높이를 걷고, 떠 있는 단추가 있으면 문서 끝의 여백을 대신 든다(`design-canvas.mjs`). 비로그인 장면은 웹 셸처럼
 * 가방을 띄우지 않는다. 가계부의 떠 있는 ＋ 가 선 넓은 폭의 장면은 가방 배선처럼 가방이 그 위로 비킨다(`bagRaised`)
 * @example <WebPage pathname="/today" theme="dark"><TodayBody … /></WebPage>
 */
export function WebPage({
  pathname,
  theme,
  signedIn = true,
  bagRaised = false,
  bagOpen = false,
  children,
}: {
  readonly pathname: string
  readonly theme: WebTheme
  readonly signedIn?: boolean
  readonly bagRaised?: boolean
  /** 인벤토리 창이 떠 있는 장면의 열린 가방 단추 */
  readonly bagOpen?: boolean
  readonly children: ReactNode
}): React.JSX.Element {
  const wide = useFrame() === 'wide'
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
      {signedIn && wide ? (
        <div data-inventory-toggle className={`fixed right-7 z-30 ${bagRaised ? 'bottom-[92px]' : 'bottom-7'}`}>
          <InventoryButton open={bagOpen} onPress={noop} />
        </div>
      ) : null}
    </AtNow>
  )
}

/** 이름이 `name` 인 단추. 접근 이름(`aria-label`)이 있으면 그것을, 없으면 글을 본다 */
function buttonsNamed(root: HTMLElement, name: string): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter((button) => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name)
}

/** 단추 가운데 칸 상자 안에 보이는 첫 단추. 칸 상자 밖에서 그리면(테스트) 첫 단추다 */
function shownIn(root: HTMLElement, buttons: readonly HTMLButtonElement[]): HTMLButtonElement | undefined {
  const cell = root.closest('.canvas-theme')?.getBoundingClientRect()
  return cell === undefined ? buttons[0] : buttons.find((button) => overlaps(button.getBoundingClientRect(), cell))
}

/** 두 상자가 겹치는가 */
function overlaps(inner: DOMRect, outer: DOMRect): boolean {
  return inner.bottom > outer.top && inner.top < outer.bottom && inner.right > outer.left && inner.left < outer.right
}

/**
 * 단추의 React 누르기 처리를 부르는 함수. 캔버스 편집기가 문서에서 `click` 을 가로채 단추를 고르기만 하고 부품에 넘기지 않아서
 * `button.click()` 으로는 창 단계가 열리지 않는다. 처리가 읽는 `currentTarget` · `stopPropagation` 을 든 사건을 넘긴다. React 처리를
 * 찾지 못하면(테스트의 정적 HTML) `click()` 이다
 * @example pressButton(button)
 */
export function pressButton(button: HTMLButtonElement): void {
  const key = Object.keys(button).find((name) => name.startsWith('__reactProps$'))
  const props = key === undefined ? undefined : (button as unknown as Record<string, { onClick?: (event: unknown) => void } | undefined>)[key]
  if (props?.onClick === undefined) {
    button.click()
    return
  }
  const ignore = () => {}
  props.onClick({
    type: 'click',
    currentTarget: button,
    target: button,
    nativeEvent: new MouseEvent('click', { bubbles: true }),
    button: 0,
    preventDefault: ignore,
    stopPropagation: ignore,
    isDefaultPrevented: () => false,
    isPropagationStopped: () => false,
    persist: ignore,
  })
}

/** 다음 그림 한 장. 누른 단추가 연 창 · 팝오버가 자리를 잡은 뒤 다음 단추를 누른다 */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

/** 칸 안에 보이는 단추를 기다리는 그림 장수. 떠 있는 ＋ 는 머리 줄이 화면 밖으로 나간 것을 관찰자가 알린 뒤에 선다 */
const WAIT_FRAMES = 20

/** 칸에 넣는 글자. 칸이 쥔 값 대신 입력의 값을 바꿔 `input` 을 내야 React 가 친 글자로 받는다 */
function typeInto(field: HTMLInputElement, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text)
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

/** 초점 신호를 보낼 칸과 그 칸에 칠 글자 */
export interface FocusStep {
  /** 칸의 접근 이름(`aria-label`) */
  readonly label: string
  readonly text?: string
}

/**
 * 장면을 그린 뒤 단추를 차례로 누르는 상자. 창의 단계와 팝오버를 코드가 여는 그대로 연다. 글꼴을 다 실은 뒤 누른다. 팝오버는 누를 때 잰
 * 단추 자리에 서기 때문이다. 단추를 찾지 못하면 칸 위에 빨간 글로 그 이름을 적는다. 정적 HTML 에 누를 이름과 초점을 줄 칸을 적어 두어
 * 테스트가 본다. 캔버스는 칸을 눌러도 부품에 누르기를 넘기지 않아서 연 팝오버가 닫히지 않는다.
 *
 * 칸에 들어가야 뜨는 판은 다 누른 뒤 `focus` 칸에 초점 신호(`focusin`)를 보내고 글자를 넣어 연다. 진짜 초점을 주면 같은 캔버스 화면의
 * 다른 칸이 초점을 가져가 먼저 연 판이 닫힌다
 * @example <Pressed names={['수정']}>{scene}</Pressed>
 * @example <Pressed focus={{ label: '판매 아이템', text: '익셉셔널' }}>{scene}</Pressed>
 */
export function Pressed({
  names = [],
  before,
  focus,
  after,
  children,
}: {
  readonly names?: readonly string[]
  /** 누르기 전에 장면에 하는 일. 떠 있는 ＋ 가 서게 페이지를 미는 것처럼 단추를 세우는 일 */
  readonly before?: (root: HTMLElement) => void
  readonly focus?: FocusStep
  /** 다 누른 뒤 장면에 하는 일. 보드를 끝까지 넘기는 것처럼 단추가 없는 일 */
  readonly after?: (root: HTMLElement) => void
  readonly children: ReactNode
}): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const [missing, setMissing] = useState<string | null>(null)
  // 장면은 한 번 그리고 바뀌지 않는다. 누르기도 처음 그린 뒤 한 번이라, 처음 받은 이름과 할 일을 든다.
  const plan = useRef({ names, before, focus, after })
  useEffect(() => {
    let stopped = false
    /**
     * 이름이 `name` 인 단추. 칸 안에 보이는 단추가 아직 없으면 몇 장 기다리고, 끝내 없으면 칸 밖의 단추다. 칸 밖으로 밀려난 머리 줄의
     * `기록 추가` 보다 늦게 서는 떠 있는 ＋ 를 누르려는 것이다
     */
    async function waitButton(name: string): Promise<HTMLButtonElement | undefined> {
      for (let frame = 0; frame <= WAIT_FRAMES; frame += 1) {
        await nextFrame()
        if (stopped || root.current === null) return undefined
        const shown = shownIn(root.current, buttonsNamed(root.current, name))
        if (shown !== undefined) return shown
      }
      return root.current === null ? undefined : buttonsNamed(root.current, name)[0]
    }
    void (async () => {
      await document.fonts.ready
      if (stopped || root.current === null) return
      plan.current.before?.(root.current)
      for (const name of plan.current.names) {
        const button = await waitButton(name)
        if (stopped) return
        if (button === undefined) {
          setMissing(name)
          return
        }
        pressButton(button)
      }
      await nextFrame()
      if (stopped || root.current === null) return
      const step = plan.current.focus
      if (step !== undefined) {
        const field = root.current.querySelector<HTMLInputElement>(`input[aria-label="${step.label}"]`)
        if (field === null) {
          setMissing(step.label)
          return
        }
        field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        if (step.text !== undefined) {
          await nextFrame()
          typeInto(field, step.text)
        }
        await nextFrame()
      }
      if (!stopped && root.current !== null) plan.current.after?.(root.current)
    })()
    return () => {
      stopped = true
    }
  }, [])
  return (
    <div
      ref={root}
      data-canvas-press={JSON.stringify(names)}
      data-canvas-focus={focus === undefined ? undefined : JSON.stringify(focus)}
      style={{ display: 'contents' }}
    >
      {children}
      {missing === null ? null : (
        <p style={{ position: 'fixed', top: 8, left: 8, zIndex: 100, margin: 0, color: '#dc2626', font: '700 16px sans-serif' }}>누를 단추가 없다: {missing}</p>
      )}
    </div>
  )
}

/**
 * 창만 그린 칸. 창 폭에 둘레 40 씩이다
 * @param width 창의 폭
 * @param height 창의 높이에 둘레 40 씩을 더한 높이
 */
export function windowScene(name: string, width: number, height: number, render: (theme: WebTheme) => ReactNode): Scene {
  return { name, width: width + 80, height, render: (theme) => <AtNow>{render(theme)}</AtNow> }
}

/** 제목 옆 물음표가 여는 그 자리의 자주 묻는 질문 창. 게임 데이터에 그 자리의 질문이 없으면 그리지 않는다 */
export function FaqWindow({ sheet }: { readonly sheet: FaqSheetKey }): React.JSX.Element | null {
  const faq = useFaqSheet(sheet)
  return faq === null ? null : <FaqModal faq={faq} onClose={noop} />
}
