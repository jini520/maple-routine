/** 튜토리얼이 가리킬 곳의 등록과, 등록한 곳의 위치를 재고 굴려 보이게 하는 함수. */
import { createContext, type RefObject } from 'react'
import type { ScrollView, View } from 'react-native'

import type { AnchorRect } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialAnchor as AnchorName } from '@maple-routine/core/features/tutorial/steps'
import type { TutorialRect } from '@maple-routine/core/features/tutorial/use-tutorial-target'

/** RN 의 타입에 빠져 있는, 스크롤 내용 상자를 주는 메서드 */
type Scroller = ScrollView & { getInnerViewRef?: () => View | null }
export type ScrollerRef = RefObject<Scroller | null>

/** 안에 든 가리키는 곳을 굴릴 스크롤 뷰. 페이지 스크롤과 시트가 자기 참조를 준다. */
export const TutorialScroller = createContext<ScrollerRef | null>(null)

/** 안에 든 가리키는 곳을 담은 창. 태블릿에서는 말풍선이 창 전체를 비켜 놓인다. */
export const TutorialFrame = createContext<RefObject<View | null> | null>(null)

interface Registered {
  node: View
  scroller: ScrollerRef | null
  frame: RefObject<View | null> | null
  /** 스크롤 뷰의 아래쪽을 덮은 줄의 높이. 그 뒤에 든 부분은 밝히지 않는다 */
  coveredBottom: number
}

const registered = new Map<AnchorName, Registered>()

/** @returns 등록을 푸는 함수 */
export function registerTutorialAnchor(name: AnchorName, entry: Registered): () => void {
  registered.set(name, entry)
  return () => {
    if (registered.get(name) === entry) registered.delete(name)
  }
}

function measure(node: Pick<View, 'measureInWindow'>): Promise<AnchorRect> {
  return new Promise((resolve) => {
    node.measureInWindow((left, top, width, height) => resolve({ left, top, width, height }))
  })
}

/** 가리키는 곳의 창 기준 위치. 데모 화면이 그 옆에 메뉴를 띄울 때 쓴다. 등록되지 않았으면 `null` 이다 */
export async function windowRectOfTutorialAnchor(name: AnchorName): Promise<AnchorRect | null> {
  const entry = registered.get(name)
  return entry === undefined ? null : measure(entry.node)
}

export interface AppTutorialRect extends TutorialRect {
  /** 가리키는 곳을 담은 창의 위치 */
  frame?: AnchorRect
}

/**
 * 가리키는 곳의 `root` 기준 위치. 등록되지 않았거나 크기가 없으면 `null` 이다.
 *
 * @param root 튜토리얼 층. 창 좌표의 시작점이 창마다 달라서 같은 창의 이 상자를 빼서 맞춘다
 */
export async function measureTutorialAnchor(name: AnchorName, root: View): Promise<AppTutorialRect | null> {
  const entry = registered.get(name)
  if (entry === undefined) return null
  const scroller = entry.scroller?.current?.getNativeScrollRef?.() ?? null
  const frameNode = entry.frame?.current ?? null
  const [origin, rect, view, frame] = await Promise.all([
    measure(root),
    measure(entry.node),
    scroller === null ? null : measure(scroller),
    frameNode === null ? null : measure(frameNode),
  ])
  if (!(rect.width > 0 && rect.height > 0)) return null
  const clip = view !== null && view.height > 0 ? { top: view.top - origin.top, bottom: view.top + view.height - entry.coveredBottom - origin.top } : undefined
  const fromRoot = (each: AnchorRect): AnchorRect => ({ ...each, left: each.left - origin.left, top: each.top - origin.top })
  return { ...fromRoot(rect), clip, frame: frame === null ? undefined : fromRoot(frame) }
}

/**
 * 가리키는 곳이 스크롤 뷰 위에서 `gap` 만큼 내려온 데 오도록 굴린다.
 *
 * @returns 굴렸으면 참. 스크롤 뷰 안에 있지 않으면 거짓이다
 */
export function scrollToTutorialAnchor(name: AnchorName, gap: number): boolean {
  const entry = registered.get(name)
  const scroller = entry?.scroller?.current ?? null
  const content = scroller?.getInnerViewRef?.() ?? null
  if (entry === undefined || scroller === null || content === null) return false
  entry.node.measureLayout(content, (_left, top) => scroller.scrollTo({ y: Math.max(0, top - gap), animated: false }))
  return true
}
