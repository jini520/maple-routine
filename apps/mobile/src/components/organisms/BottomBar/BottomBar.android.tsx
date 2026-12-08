/**
 * 안드로이드의 떠 있는 하단바. iOS 바(`BottomBar.ios.tsx`)와 코드를 나눈 뷰.
 *
 * 누른 결과는 제스처 워크릿(UI 스레드)이 그 자리에서 그린다. 행 · 바 길이 · ← 원 · 선택 색을 JS 가 다시 그린 뒤에 바꾸면 새
 * 페이지를 그리는 JS 일 뒤로 밀린다. 행이 바뀔 때는 움직이지 않고 한 프레임에 바뀐다. 새 페이지의 첫 그리기가 UI 스레드를
 * 35~185ms 멈추게 해서, 그 사이에 도는 움직임은 멈췄다가 튄다. 끌기는 없다.
 *
 * 지키는 것 셋.
 *
 * ① 움직이는 뷰는 transform · opacity 만 바꾼다. 배치 값을 바꾸면 프레임마다 Fabric 커밋과 다시 그리기가 돈다.
 * ② 애니메이션 스타일과 고정 스타일을 한 뷰에 섞지 않는다. 자리는 바깥 뷰, 움직임은 가운데 뷰, 모양은 안쪽 뷰가 진다.
 *    섞으면 고정 쪽이 빠져 알약이 안 그려졌다.
 * ③ 행은 모두 미리 마운트해 두고 보이는 행만 바꾼다. 행이 바뀔 때 칸(SVG 아이콘 · 글자)을 새로 만들지 않는다.
 */

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS,
  runOnUI,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated'

import { useBarOrderStore } from '@maple-routine/core/features/bar-order/store'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { tapFeedback } from '@maple-routine/core/native/haptics'
import {
  BAR_GROUPS,
  barLayer,
  groupById,
  groupOfPage,
  layerOfPage,
  pressGroup,
  pressSub,
  rememberSub,
  visibleSubs,
  type BarIntent,
  type BarOrder,
  type GroupId,
  type LastSub,
} from '@maple-routine/core/navigation/bar-groups'
import { useBarBottomEdge } from '../../../hooks/useBarBottomEdge'
import { useKeyboardShown } from '../../../hooks/useKeyboardShown'
import {
  BACK_CIRCLE,
  BACK_GAP,
  BAR_HEIGHT,
  BAR_PADDING,
  resolveBarRowLayout,
  resolveBottomBarMetrics,
  resolveRailBarMetrics,
} from '../../../lib/bottom-bar-metrics'
import { useBottomSafeAreaPx } from '../../../lib/safe-area'
import { useScreenLayout } from '../../../lib/screen-layout'
import { FLOATING_CIRCLE_PRESS_GROW, FLOATING_PLATE_SHADOW } from '../../../lib/theme/floating-plate'
import { scrollPageToTop } from '../../../navigation/scroll-to-top'
import type { TabRouteName } from '../../../navigation/routes'
import { useThemeAppearance } from '../../../theme/context'
import { BarBackGlyph, BarGlyph } from './BarGlyph'
import { resolveBarColors } from './bar-colors'
import { LIFT_SPRING, RELEASE_SPRING, TRAVEL_SPRING, slotAt, slotCenter, type Slots } from './bar-motion'
import { PLATE_SHADOW } from './bar-shape'
import { getLastSub, setLastSub } from './bar-store'
import type { BottomBarProps } from './bar-types'
import { isSecondTap, type TapRecord } from './double-tap'

export type { BarNavigation, BottomBarProps } from './bar-types'

/** 행 이름. 그룹 행은 `group`, 하위 행은 그 그룹의 id. */
type RowKey = 'group' | GroupId

interface RowItem {
  key: GroupId | TabRouteName
  label: string
}

interface Row {
  key: RowKey
  items: readonly RowItem[]
}

/** 한 행의 칸 자리. `offset` 은 바 상자 시작(그룹 행 바의 시작)에서 그 행 바의 시작까지. */
interface RowGeometry extends Slots {
  offset: number
}

/** 워크릿이 누른 자리를 칸으로 옮기는 데 쓰는 표. */
interface BarTables {
  geometry: Readonly<Record<string, RowGeometry>>
  /** 그룹 행 칸마다 누르면 보일 행. 하위가 없는 그룹이면 `group`. */
  opens: readonly string[]
  /** 하위 행에서 바 상자 시작부터 이 길이 안을 누르면 ← 다. */
  backEnd: number
}

/** 보이는 행과 그 행의 선택 칸. `seq` 는 그 값을 낸 JS 가 받아 본 워크릿 누름의 마지막 번호. */
interface Shown {
  row: string
  active: number
}

interface SyncTarget extends Shown {
  seq: number
}

/** 누르고 있지 않음. */
const IDLE = -1
/** ← 를 누르고 있음. */
const BACK = -2
/** 손가락을 대고 있어도 누름으로 받는 가장 긴 시간(ms). */
const HOLD_LIMIT_MS = 10000
/** 커밋을 넘기는 데만 쓰는 빈 뷰의 상자. 크기가 없어 그려지지도 눌리지도 않는다. */
const NUDGE_STYLE: ViewStyle = { position: 'absolute', width: 0, height: 0 }

function rowsOf(order: BarOrder): readonly Row[] {
  return [
    { key: 'group', items: order.groups.map(groupById).map((group) => ({ key: group.id, label: group.label })) },
    ...BAR_GROUPS.filter((group) => group.subs.length > 0).map((group) => ({
      key: group.id,
      items: visibleSubs({ page: group.subs[0].page, lastSub: {}, order }).map((sub) => ({ key: sub.page, label: sub.label })),
    })),
  ]
}

/** 그 페이지를 보여 줄 행과 칸. */
function shownOf(page: TabRouteName, rows: readonly Row[], order: BarOrder): Shown {
  const group = groupOfPage(page)
  const row: RowKey = barLayer({ page, lastSub: {}, order }) === 'group' ? 'group' : group.id
  const key = row === 'group' ? group.id : page
  const items = rows.find((candidate) => candidate.key === row)?.items ?? []
  return { row, active: Math.max(0, items.findIndex((item) => item.key === key)) }
}

/** 하위 행마다 그룹을 누르면 들어갈 칸. 기억된 하위가 없으면 맨 왼쪽이다(`pressGroup` 과 같은 규칙). */
function entriesOf(rows: readonly Row[], lastSub: LastSub): Record<string, number> {
  const entries: Record<string, number> = {}
  for (const row of rows) {
    if (row.key === 'group') continue
    const last = lastSub[row.key]
    entries[row.key] = Math.max(0, row.items.findIndex((item) => item.key === last))
  }
  return entries
}

/** 칸이 가리키는 페이지. 그룹 행에서 하위가 있는 그룹은 페이지가 없어 null. */
function pageOfItem(row: string, key: RowItem['key']): TabRouteName | null {
  return row === 'group' ? groupById(key as GroupId).page : (key as TabRouteName)
}

function tablesOf(rows: readonly Row[], fullLength: number): BarTables {
  return {
    geometry: Object.fromEntries(
      rows.map((row) => {
        const layout = resolveBarRowLayout({
          fullLengthPx: fullLength,
          groupSlots: BAR_GROUPS.length,
          sub: row.key !== 'group',
          paddingPx: BAR_PADDING,
        })
        return [row.key, { offset: layout.offsetPx, first: layout.firstCenterPx, spacing: layout.spacingPx, count: row.items.length }]
      }),
    ),
    opens: rows[0].items.map((item) => (groupById(item.key as GroupId).subs.length > 0 ? item.key : 'group')),
    backEnd: BACK_CIRCLE + BACK_GAP / 2,
  }
}

/** 그 행 그 칸 가운데의 자리(바 상자 시작부터). */
function centerIn(tables: BarTables, row: string, index: number): number {
  'worklet'
  const geometry = tables.geometry[row]
  return geometry.offset + slotCenter(index, geometry)
}

export function BottomBar({ page, pageBelow, navigation }: BottomBarProps): React.JSX.Element {
  const bottomSafeAreaPx = useBottomSafeAreaPx()
  const { definition } = useThemeAppearance()
  const order = useBarOrderStore((state) => state.order)
  const isKeyboardShown = useKeyboardShown()
  const screenLayout = useScreenLayout()
  const barEdge = useBarBottomEdge()
  const colors = resolveBarColors(definition)

  const rows = useMemo(() => rowsOf(order), [order])
  const shown = shownOf(page, rows, order)
  const below = pageBelow === null ? null : shownOf(pageBelow, rows, order)

  // 값은 칸이 늘어선 방향(main)과 가로지르는 방향(cross)으로 적는다. 오른쪽 레일 화면은 바를 세로 막대로 세우고 main 이 세로다.
  const vertical = screenLayout.kind === 'side-rail'
  const metrics = resolveBottomBarMetrics(screenLayout.contentWidthPx, barEdge)
  const rail = resolveRailBarMetrics({ layout: screenLayout, bottomSafeAreaPx, itemCount: BAR_GROUPS.length })
  const thickness = vertical ? rail.widthPx : BAR_HEIGHT
  const pillThickness = thickness - BAR_PADDING * 2
  const fullLength = vertical ? rail.heightPx : metrics.widthPx
  const groupStart = vertical ? rail.topPx : metrics.sideMarginPx
  const groupRow = resolveBarRowLayout({ fullLengthPx: fullLength, groupSlots: BAR_GROUPS.length, sub: false, paddingPx: BAR_PADDING })
  const subRow = resolveBarRowLayout({ fullLengthPx: fullLength, groupSlots: BAR_GROUPS.length, sub: true, paddingPx: BAR_PADDING })
  const pillLength = groupRow.pillLengthPx

  const tables = tablesOf(rows, fullLength)
  /** 표가 바뀌었는지 가르는 값. 표는 렌더마다 새로 만들어지므로 내용으로 가른다. */
  const tablesKey = JSON.stringify(tables)

  // UI 스레드가 드는 바의 지금 모습. 바를 누르면 워크릿이 바꾸고, 바 밖에서 페이지가 바뀌면 JS 가 `syncSV` 로 알린다.
  const rowSV = useSharedValue(shown.row)
  const activeSV = useSharedValue(shown.active)
  const tablesSV = useSharedValue(tables)
  const firstCenter = centerIn(tables, shown.row, shown.active)
  const pillSV = useSharedValue(firstCenter)
  /** 알약이 가는 중인 자리. 같은 자리로 스프링을 다시 걸면 속도가 0 에서 다시 시작한다. */
  const pillTargetSV = useSharedValue(firstCenter)
  const belowSV = useSharedValue<Shown | null>(below)
  const entrySV = useSharedValue(entriesOf(rows, getLastSub()))
  const pressSV = useSharedValue(IDLE)
  const pressRowSV = useSharedValue(shown.row)
  const backPress = useSharedValue(0)
  /** 워크릿이 바꾼 횟수. 이보다 앞선 번호를 단 JS 의 알림은 이미 지나간 모습이라 버린다. */
  const uiSeqSV = useSharedValue(0)
  const syncSV = useSharedValue<SyncTarget>({ ...shown, seq: 0 })

  const rowsRef = useRef(rows)
  const orderRef = useRef(order)
  const pageBelowRef = useRef(pageBelow)
  useEffect(() => {
    rowsRef.current = rows
    orderRef.current = order
    pageBelowRef.current = pageBelow
  })
  /** 바가 내비게이션에 보낸 페이지 가운데 아직 `page` 로 돌아오지 않은 것. 그 사이 페이지로는 바를 되돌리지 않는다. */
  const pending = useRef<TabRouteName[]>([])
  /** JS 가 받아 본 워크릿 누름의 마지막 번호. */
  const seenSeq = useRef(0)
  const lastTap = useRef<TapRecord | null>(null)

  const go = useCallback(
    (intent: BarIntent) => {
      switch (intent.kind) {
        case 'openSubs':
          setLastSub(rememberSub(getLastSub(), intent.page))
          pending.current.push(intent.page)
          navigation.openLayer(intent.layer, intent.page)
          return
        case 'switchSub':
          setLastSub(rememberSub(getLastSub(), intent.page))
          pending.current.push(intent.page)
          navigation.openLayer(layerOfPage(intent.page), intent.page)
          return
        case 'switchGroupPage':
          pending.current.push(intent.page)
          navigation.openLayer('Groups', intent.page)
          return
        case 'back':
        case 'none':
          return
      }
    },
    [navigation],
  )

  /** 손을 뗀 칸을 이동으로 옮긴다. 바의 그림은 워크릿이 이미 바꿨다. 선택 칸이면 두 번 두드리기를 본다. */
  const commit = useCallback(
    (row: string, index: number, active: number, seq: number) => {
      seenSeq.current = Math.max(seenSeq.current, seq)
      const items = rowsRef.current.find((candidate) => candidate.key === row)?.items
      const item = items?.[index]
      const current = items?.[active]
      if (item === undefined || current === undefined) return
      const currentPage = pageOfItem(row, current.key)
      if (currentPage === null) return
      if (index === active) {
        const now = Date.now()
        if (isSecondTap(lastTap.current, item.key, now)) {
          lastTap.current = null
          scrollPageToTop(currentPage)
          return
        }
        lastTap.current = { key: item.key, at: now }
        return
      }
      lastTap.current = null
      tapFeedback()
      const state = { page: currentPage, lastSub: getLastSub(), order: orderRef.current }
      go(row === 'group' ? pressGroup(state, item.key as GroupId) : pressSub(state, item.key as TabRouteName))
    },
    [go],
  )

  const goBack = useCallback(
    (seq: number) => {
      seenSeq.current = Math.max(seenSeq.current, seq)
      lastTap.current = null
      tapFeedback()
      if (pageBelowRef.current !== null) pending.current.push(pageBelowRef.current)
      navigation.goBack()
    },
    [navigation],
  )

  // 워크릿은 처음 만든 함수를 계속 쥔다. 내비게이션은 층 스택이 바뀔 때마다 새것이라 ref 로 최신 것을 부른다.
  const latest = useRef({ commit, goBack })
  useEffect(() => {
    latest.current = { commit, goBack }
  })
  const onCommit = useCallback(
    (row: string, index: number, active: number, seq: number) => latest.current.commit(row, index, active, seq),
    [],
  )
  const onGoBack = useCallback((seq: number) => latest.current.goBack(seq), [])

  /** 알약을 그 자리로 보내는 워크릿. 이미 그리로 가는 중이면 그대로 둔다. */
  const movePill = (target: number) => {
    'worklet'
    if (pillTargetSV.get() === target) return
    pillTargetSV.set(target)
    pillSV.set(withSpring(target, TRAVEL_SPRING))
  }

  /** 그 행 그 칸을 보이는 워크릿. 행이 바뀌면 움직이지 않고 이 프레임에 바뀐다. 같은 행이면 알약만 미끄러진다. */
  const show = (row: string, active: number) => {
    'worklet'
    const target = centerIn(tablesSV.get(), row, active)
    if (row !== rowSV.get()) {
      rowSV.set(row)
      activeSV.set(active)
      pillTargetSV.set(target)
      pillSV.set(target)
      return
    }
    activeSV.set(active)
    movePill(target)
  }

  /** 그 행 그 칸을 누른 결과를 그리고 JS 에 이동을 넘기는 워크릿. 손을 뗄 때와 접근성 동작이 함께 쓴다. */
  const commitPress = (row: string, index: number) => {
    'worklet'
    if (row !== rowSV.get()) return
    const active = activeSV.get()
    if (index !== active) {
      const opens = tablesSV.get().opens[index]
      if (row === 'group' && opens !== 'group') {
        belowSV.set({ row, active })
        show(opens, entrySV.get()[opens] ?? 0)
      } else {
        if (row !== 'group') entrySV.set({ ...entrySV.get(), [row]: index })
        show(row, index)
      }
    }
    const seq = uiSeqSV.get() + 1
    uiSeqSV.set(seq)
    runOnJS(onCommit)(row, index, active, seq)
  }

  /** ← 를 누른 결과를 그리고 JS 에 이동을 넘기는 워크릿. */
  const commitBack = () => {
    'worklet'
    backPress.set(withSpring(0, RELEASE_SPRING))
    if (rowSV.get() === 'group') return
    const target = belowSV.get()
    if (target !== null) show(target.row, target.active)
    const seq = uiSeqSV.get() + 1
    uiSeqSV.set(seq)
    runOnJS(onGoBack)(seq)
  }

  /** 손이 닿은 순간. 같은 행 안의 칸이면 알약이 바로 출발한다. 하위 행으로 넘어갈 칸과 선택 칸은 손을 뗄 때까지 둔다. */
  const begin = (pos: number) => {
    'worklet'
    const row = rowSV.get()
    const current = tablesSV.get()
    pressRowSV.set(row)
    if (row !== 'group' && pos < current.backEnd) {
      pressSV.set(BACK)
      backPress.set(withSpring(1, LIFT_SPRING))
      return
    }
    const geometry = current.geometry[row]
    const index = slotAt(pos - geometry.offset, geometry)
    pressSV.set(index)
    if (index === activeSV.get() || (row === 'group' && current.opens[index] !== 'group')) return
    movePill(geometry.offset + slotCenter(index, geometry))
  }

  /** 손을 뗀 순간. 바 밖으로 나가 누름이 풀렸으면 알약을 선택 칸으로 되돌린다. */
  const end = (success: boolean) => {
    'worklet'
    const press = pressSV.get()
    pressSV.set(IDLE)
    const sameRow = pressRowSV.get() === rowSV.get()
    if (press === BACK) {
      if (success && sameRow) commitBack()
      else backPress.set(withSpring(0, RELEASE_SPRING))
      return
    }
    if (press < 0 || !sameRow) return
    if (success) commitPress(pressRowSV.get(), press)
    else movePill(centerIn(tablesSV.get(), rowSV.get(), activeSV.get()))
  }

  const gesture = useTapGesture(vertical, begin, end)

  // 페이지가 바뀐 커밋을 이 자리에서 화면에 붙인다. react-navigation 의 이동은 동기 갱신이라 새 페이지의 효과까지 한 JS
  // 작업으로 이어지고, RN 은 그 작업이 끝나야 커밋을 UI 스레드에 넘긴다. setNativeProps 커밋은 곧바로 넘기면서 앞의 커밋도 함께 넘긴다.
  const mountNudge = useRef<View>(null)
  useLayoutEffect(() => {
    mountNudge.current?.setNativeProps({ pointerEvents: 'none' })
  }, [page])

  // 바 밖에서 페이지가 바뀌면(뒤로 가기 버튼 · 화면 안 버튼 · 알림) 그 모습을 UI 스레드에 알린다. 바가 보낸 이동의 중간 페이지는
  // 건너뛴다. 빠르게 두 번 누르면 첫 이동의 페이지가 둘째 누름 뒤에 돌아와 바가 앞 모습으로 되돌아가기 때문이다.
  useEffect(() => {
    const at = pending.current.indexOf(page)
    if (at >= 0 && at < pending.current.length - 1) {
      pending.current = pending.current.slice(at + 1)
      return
    }
    pending.current = []
    syncSV.set({ ...shownOf(page, rows, order), seq: seenSeq.current })
  }, [page, rows, order, syncSV])

  const belowRow = below?.row ?? null
  const belowActive = below?.active ?? 0
  useEffect(() => {
    if (belowRow !== null) belowSV.set({ row: belowRow, active: belowActive })
  }, [belowRow, belowActive, belowSV])

  useEffect(() => {
    tablesSV.set(JSON.parse(tablesKey) as BarTables)
  }, [tablesKey, tablesSV])
  useEffect(() => {
    entrySV.set(entriesOf(rows, getLastSub()))
  }, [rows, entrySV])

  useAnimatedReaction(
    () => syncSV.get(),
    (next, previous) => {
      if (previous === null || next === previous || next.seq < uiSeqSV.get()) return
      show(next.row, next.active)
    },
  )

  // 창 크기 · 순서가 바뀌면 알약을 새 칸 자리에 바로 놓는다.
  useAnimatedReaction(
    () => tablesSV.get(),
    (next, previous) => {
      if (previous === null || next === previous) return
      const target = centerIn(next, rowSV.get(), activeSV.get())
      pillTargetSV.set(target)
      pillSV.set(target)
    },
  )

  // 접근성 동작도 손가락과 같은 워크릿을 지난다. 그래야 바의 모습을 UI 스레드 하나가 든다. 워크릿은 공유값과
  // 바뀌지 않는 함수만 쥐므로 처음 것을 그대로 쓴다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onActivate = useCallback((row: string, index: number) => runOnUI(commitPress)(row, index), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onBack = useCallback(() => runOnUI(commitBack)(), [])

  const backStyle = useAnimatedStyle(() => ({
    opacity: rowSV.get() === 'group' ? 0 : 1,
    transform: [{ scale: 1 + FLOATING_CIRCLE_PRESS_GROW * backPress.get() }],
  }))
  const backFillStyle = useAnimatedStyle(() => ({ opacity: backPress.get() }))
  const groupPlateStyle = useAnimatedStyle(() => ({ opacity: rowSV.get() === 'group' ? 1 : 0 }))
  const subPlateStyle = useAnimatedStyle(() => ({ opacity: rowSV.get() === 'group' ? 0 : 1 }))
  const pillStyle = useAnimatedStyle(() => {
    const main = pillSV.get() - pillLength / 2
    return { transform: [vertical ? { translateY: main } : { translateX: main }] }
  })

  const bottom = bottomSafeAreaPx + metrics.liftPx
  // 바 전체 상자. 가로 바는 화면 아래 줄, 세로 막대는 레일 자리의 세로 줄(창 위 끝부터)이다.
  const outerStyle: ViewStyle = vertical
    ? { position: 'absolute', top: 0, left: rail.leftPx, width: thickness, height: screenLayout.windowHeightPx }
    : { position: 'absolute', left: 0, right: 0, bottom, height: BAR_HEIGHT }
  /** 바 상자 안에서 main 방향 시작 · 길이와 cross 방향 시작 · 길이로 놓은 상자. */
  const place = (mainStart: number, mainLength: number, crossStart: number, crossLength: number): ViewStyle =>
    vertical
      ? { position: 'absolute', top: mainStart, height: mainLength, left: crossStart, width: crossLength }
      : { position: 'absolute', left: mainStart, width: mainLength, top: crossStart, height: crossLength }
  const size = (mainLength: number, crossLength: number): ViewStyle =>
    vertical ? { width: crossLength, height: mainLength } : { width: mainLength, height: crossLength }
  /** 바 판과 ← 판. 페이지와는 그림자로 가른다. */
  const opaquePlate: ViewStyle = {
    borderRadius: 999,
    backgroundColor: colors.bar,
    boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW),
  }
  const restPill: ViewStyle = {
    borderRadius: 999,
    backgroundColor: colors.pill,
    boxShadow: boxShadowOf(definition.shadowColor, PLATE_SHADOW),
  }
  const hiddenFromAccessibility = (hidden: boolean) =>
    hidden ? { importantForAccessibility: 'no-hide-descendants' as const, accessibilityElementsHidden: true } : {}

  return (
    <View
      testID="bottom-bar"
      pointerEvents={isKeyboardShown ? 'none' : 'box-none'}
      style={[outerStyle, isKeyboardShown ? { opacity: 0 } : null]}
      {...hiddenFromAccessibility(isKeyboardShown)}
    >
      <GestureDetector gesture={gesture}>
        <View testID="bar-content" style={place(groupStart, fullLength, 0, thickness)}>
          {/* ← 원. 두 하위 행이 함께 쓰고 그룹 행에서는 투명하다. */}
          <View
            testID="bar-back"
            accessible
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={onBack}
            pointerEvents="none"
            style={place(0, BACK_CIRCLE, (thickness - BACK_CIRCLE) / 2, BACK_CIRCLE)}
            {...hiddenFromAccessibility(shown.row === 'group')}
          >
            <Animated.View testID="bar-back-circle" style={backStyle}>
              <View testID="bar-back-plate" style={[{ width: BACK_CIRCLE, height: BACK_CIRCLE }, opaquePlate]} />
              <View style={StyleSheet.absoluteFill}>
                <Animated.View style={backFillStyle}>
                  <View style={{ width: BACK_CIRCLE, height: BACK_CIRCLE, borderRadius: 999, backgroundColor: colors.pressFill }} />
                </Animated.View>
              </View>
              <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                <BarBackGlyph color={colors.muted} />
              </View>
            </Animated.View>
          </View>

          <View pointerEvents="none" style={place(0, fullLength, 0, thickness)}>
            <Animated.View style={groupPlateStyle}>
              <View testID="bar-plate" style={[size(fullLength, thickness), opaquePlate]} />
            </Animated.View>
          </View>
          <View pointerEvents="none" style={place(subRow.offsetPx, subRow.lengthPx, 0, thickness)}>
            <Animated.View style={subPlateStyle}>
              <View testID="bar-sub-plate" style={[size(subRow.lengthPx, thickness), opaquePlate]} />
            </Animated.View>
          </View>

          <View pointerEvents="none" style={vertical ? { position: 'absolute', top: 0, left: BAR_PADDING } : { position: 'absolute', left: 0, top: BAR_PADDING }}>
            <Animated.View testID="bar-pill" style={pillStyle}>
              <View testID="bar-pill-plate" style={[size(pillLength, pillThickness), restPill]} />
            </Animated.View>
          </View>

          {rows.map((row) => {
            const layout = row.key === 'group' ? groupRow : subRow
            return (
              <BarRow
                key={row.key}
                row={row}
                rowSV={rowSV}
                activeSV={activeSV}
                activeIndex={row.key === shown.row ? shown.active : -1}
                offset={layout.offsetPx}
                length={layout.lengthPx}
                thickness={thickness}
                firstCenter={layout.firstCenterPx}
                spacing={layout.spacingPx}
                pillLength={pillLength}
                pillThickness={pillThickness}
                vertical={vertical}
                accent={colors.accent}
                muted={colors.muted}
                onActivate={onActivate}
              />
            )
          })}
        </View>
      </GestureDetector>
      <View ref={mountNudge} testID="bar-commit-nudge" pointerEvents="none" style={NUDGE_STYLE} />
    </View>
  )
}

/**
 * 바 전체에 거는 누르기 제스처. 손이 닿는 순간과 뗀 순간을 받는다. 바 밖으로 나가면 누름이 풀린다.
 *
 * @param vertical 세로 막대인가(칸 방향이 세로)
 */
function useTapGesture(
  vertical: boolean,
  onBegin: (pos: number) => void,
  onEnd: (success: boolean) => void,
): ReturnType<typeof Gesture.Tap> {
  return Gesture.Tap()
    .withTestId('bar-tap')
    .maxDuration(HOLD_LIMIT_MS)
    .onBegin((event) => {
      onBegin(vertical ? event.y : event.x)
    })
    .onFinalize((_event, success) => {
      onEnd(success)
    })
}

/**
 * 한 행의 항목 줄. 늘 마운트돼 있고 보이는 행일 때만 불투명하다. 페이지가 바뀌어 바가 다시 그려져도 선택이 바뀐 행과
 * 칸만 다시 그리도록 값은 숫자로 받는다. 새 객체를 받으면 열두 칸이 모두 다시 그려져 새 페이지를 그리는 JS 일이 길어진다.
 */
const BarRow = memo(function BarRow(props: {
  row: Row
  rowSV: SharedValue<string>
  activeSV: SharedValue<number>
  /** JS 가 아는 선택 칸. 보이지 않는 행이면 −1. 접근성 상태에만 쓴다. */
  activeIndex: number
  /** 바 상자 시작에서 이 행 바의 시작까지. */
  offset: number
  length: number
  thickness: number
  firstCenter: number
  spacing: number
  pillLength: number
  pillThickness: number
  vertical: boolean
  accent: string
  muted: string
  onActivate: (row: string, index: number) => void
}): React.JSX.Element {
  const { row, rowSV, activeSV, activeIndex, vertical } = props
  const key = row.key
  const style = useAnimatedStyle(() => ({ opacity: rowSV.get() === key ? 1 : 0 }))
  const hidden = activeIndex < 0
  const place: ViewStyle = vertical
    ? { position: 'absolute', top: props.offset, height: props.length, left: 0, width: props.thickness }
    : { position: 'absolute', left: props.offset, width: props.length, top: 0, height: props.thickness }
  const size: ViewStyle = vertical ? { width: props.thickness, height: props.length } : { width: props.length, height: props.thickness }
  return (
    <View
      pointerEvents="none"
      style={place}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={hidden}
    >
      <Animated.View testID={`bar-row-${key}`} style={style}>
        <View style={size}>
          {row.items.map((item, index) => (
            <BarItem
              key={item.key}
              rowKey={key}
              index={index}
              item={item}
              center={props.firstCenter + index * props.spacing}
              pillLength={props.pillLength}
              pillThickness={props.pillThickness}
              vertical={vertical}
              selected={index === activeIndex}
              activeSV={activeSV}
              accent={props.accent}
              muted={props.muted}
              onActivate={props.onActivate}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  )
})

/**
 * 항목 하나. 비활성 그림과 활성 그림을 겹쳐 두고 선택 칸이 바뀌면 불투명도만 바꾼다. 누르기는 바 전체의 제스처가 받고,
 * 이 칸은 접근성 동작(`activate`)만 받는다.
 */
const BarItem = memo(function BarItem(props: {
  rowKey: RowKey
  index: number
  item: RowItem
  /** 바 시작에서 이 칸 가운데까지. */
  center: number
  pillLength: number
  pillThickness: number
  vertical: boolean
  selected: boolean
  activeSV: SharedValue<number>
  accent: string
  muted: string
  onActivate: (row: string, index: number) => void
}): React.JSX.Element {
  const { rowKey, index, item, center, pillLength, pillThickness, activeSV, onActivate } = props
  const box: ViewStyle = props.vertical
    ? { position: 'absolute', top: center - pillLength / 2, left: BAR_PADDING, height: pillLength, width: pillThickness }
    : { position: 'absolute', left: center - pillLength / 2, top: BAR_PADDING, width: pillLength, height: pillThickness }
  const restStyle = useAnimatedStyle(() => ({ opacity: activeSV.get() === index ? 0 : 1 }))
  const activeStyle = useAnimatedStyle(() => ({ opacity: activeSV.get() === index ? 1 : 0 }))
  const testID = `bar-${rowKey === 'group' ? 'group' : 'sub'}-${item.key}`
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="tab"
      accessibilityState={{ selected: props.selected }}
      accessibilityLabel={item.label}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => onActivate(rowKey, index)}
      style={[box, { alignItems: 'center', justifyContent: 'center' }]}
    >
      <Animated.View style={restStyle}>
        <BarGlyph id={item.key} label={item.label} active={false} accent={props.accent} muted={props.muted} />
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.View testID={`${testID}-on`} style={activeStyle}>
          <BarGlyph id={item.key} label={item.label} active accent={props.accent} muted={props.muted} />
        </Animated.View>
      </View>
    </View>
  )
})
