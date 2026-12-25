/**
 * 통계 화면 섹션의 브라우저 판. 페이지 좌우 여백 안에 선 테두리 없는 카드이고 섹션 사이는 페이지 바탕색 틈이다. 태블릿은 놓인 칸을 채운다.
 *
 * 섹션 안 그래프는 앱이 `onLayout` 으로 재는 폭 · 높이를 `useBoxSize` 로 잰다
 */
import { useLayoutEffect, useState } from 'react'

import type { StatsSection as AppStatsSection } from '../../../src/app/stats/StatsSection'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'

type StatsSectionProps = Parameters<typeof AppStatsSection>[0]

/** 잰 상자의 크기(px) */
export interface BoxSize {
  readonly width: number
  readonly height: number
}

/**
 * 상자의 폭 · 높이. 앱의 `onLayout` 자리이고, 글꼴이 실려 크기가 바뀌면 다시 잰다. 재기 전에는 `null` 이다
 * @example const [chartRef, chart] = useBoxSize()
 * @returns 상자에 줄 ref 와 잰 크기
 */
export function useBoxSize(): readonly [(node: HTMLDivElement | null) => void, BoxSize | null] {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [size, setSize] = useState<BoxSize | null>(null)
  useLayoutEffect(() => {
    if (node === null) return undefined
    const measure = (): void => {
      const next = { width: node.offsetWidth, height: node.offsetHeight }
      setSize((before) => (before !== null && before.width === next.width && before.height === next.height ? before : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])
  return [setNode, size]
}

/**
 * 섹션 제목 줄. 왼쪽에 제목과 그 옆 작은 글자, 오른쪽 끝에 세그먼트가 선다
 * @example <StatsSectionHead title="추이" aside={average} trailing={segment} />
 */
export function StatsSectionHead(props: Omit<StatsSectionProps, 'children'>): React.JSX.Element {
  return (
    <View
      testID={props.testID === undefined ? undefined : `${props.testID}-head`}
      className="flex-row items-center justify-between gap-2"
    >
      <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
        <Text className="text-11 font-bold text-text-muted">{props.title}</Text>
        {props.aside}
      </View>
      {props.trailing}
    </View>
  )
}

export function StatsSection(props: StatsSectionProps): React.JSX.Element {
  const grow = isTabletLayout(useDesignLayout()) ? ' grow' : ''
  return (
    <View testID={props.testID} className={`gap-3 rounded-[14px] bg-stats-section px-4 py-[18px]${grow}`}>
      <StatsSectionHead title={props.title} aside={props.aside} trailing={props.trailing} testID={props.testID} />
      {props.children}
    </View>
  )
}
