/**
 * 화면 머리 셸 template 의 브라우저 판. 위 안전영역은 그리는 기기의 값을 먹고, 같은 폴더의 제목 덩어리(`PageHeaderTitleRow`)도 함께 내보낸다
 */
import type { PageHeaderProps } from '../../../src/components/templates/PageHeader/PageHeader'
import type { PageHeaderTitleRowProps } from '../../../src/components/templates/PageHeader/PageHeaderTitleRow'
import { DESIGN_TOP_SAFE_AREA_PX } from '../../device'
import { View, joinClass } from '../../native'
import { DataFreshness } from '../molecules/DataFreshness'

export function PageHeader(props: PageHeaderProps): React.JSX.Element {
  return (
    <View testID="page-header" className="z-10 px-4" style={{ paddingTop: DESIGN_TOP_SAFE_AREA_PX }}>
      <View className="gap-4">{props.children}</View>
    </View>
  )
}

/** 제목 줄과 그 아래 갱신 시각 줄. 곁에 설 것(`trailing`)이 있으면 덩어리 오른쪽에 세운다 */
export function PageHeaderTitleRow({ children, className, fetchedAt, freshnessLabel, trailing }: PageHeaderTitleRowProps): React.JSX.Element {
  const stack = (
    <>
      <View testID="page-header-title-row" className={joinClass('min-h-8 flex-row items-center', className)}>
        {children}
      </View>
      <DataFreshness fetchedAt={fetchedAt ?? null} label={freshnessLabel} />
    </>
  )

  if (trailing === undefined) return <View testID="page-header-title-block">{stack}</View>

  return (
    <View testID="page-header-title-block" className="flex-row items-center gap-3">
      <View testID="page-header-title-column" className="min-w-0 flex-1">
        {stack}
      </View>
      <View testID="page-header-title-trailing" className="shrink-0">
        {trailing}
      </View>
    </View>
  )
}
