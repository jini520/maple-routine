/**
 * 하단 탭 순서 페이지의 브라우저 판. 행마다 제목 · 바 미리보기 · 끌어서 옮기는 칸 목록이고, 바닥에 `적용` 이 선다.
 *
 * 순서는 장면 값이고 바꾸지 않은 상태라 `적용` 이 꺼져 있다. 끌기는 없고 칸은 그 순서대로 멈춰 선다. today 와 더보기는 옮길 수 없어 그룹 행의
 * 목록에서 빠지고 미리보기에만 선다
 */
import { useState } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { BAR_GROUPS, type BarOrder, type GroupId } from '@maple-routine/core/navigation/bar-groups'
import type { TabRouteName } from '@maple-routine/core/navigation/route-names'

import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { BAR_MAX_WIDTH } from '../../../src/lib/bottom-bar-metrics'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { BarIcon, BarPreview } from '../../parts/organisms/BottomBar'
import { DragHandle } from '../../parts/organisms/CharacterRow'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { useThemeAppearance } from '../../theme'
import { SectionTitle } from './SectionTitle'
import { SettingsActionBar } from './SettingsActionBar'

/** 하단 탭 순서 페이지 장면 하나의 값. 앱의 바 순서 스토어가 드는 것이다 */
export interface SettingsBarOrderScene {
  /** 저장된 바 순서 */
  readonly order: BarOrder
}

type BarKey = GroupId | TabRouteName

const LABELS = new Map<BarKey, string>(
  BAR_GROUPS.flatMap((group) => [
    [group.id, group.label],
    ...group.subs.map((sub): [BarKey, string] => [sub.page, sub.label]),
  ]),
)

const SUB_GROUPS = BAR_GROUPS.filter((group) => group.subs.length > 0)

/** 페이지 `px-4` · 카드 `p-1.5` · 미리보기 칸 `p-1.5` 의 좌우 합. 셋 중 하나를 바꾸면 미리보기가 카드를 넘거나 모자란다 */
const PREVIEW_GUTTER_PX = (16 + 6 + 6) * 2

/** 바와 같은 상한이다. 넓은 화면에서 미리보기만 길어지면 칸이 바보다 벌어진다 */
const PREVIEW_WIDTH_PX = Math.min(DESIGN_SCREEN_LAYOUT.contentWidthPx - PREVIEW_GUTTER_PX, BAR_MAX_WIDTH)

function noop(): void {}

interface OrderCardProps {
  title: string
  /** 미리보기에 그리는 행 전체. 그룹 행이면 양 끝의 today 와 더보기도 든다 */
  previewKeys: readonly BarKey[]
  hasBack: boolean
  previewTestID: string
  /** 끌어서 옮기는 칸 */
  keys: readonly BarKey[]
}

/** 행 하나의 제목 · 미리보기 · 칸 목록 */
function OrderCard(props: OrderCardProps): React.JSX.Element {
  const { definition } = useThemeAppearance()

  return (
    <View className="gap-2">
      <SectionTitle>{props.title}</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS}>
        <View className="items-center p-1.5">
          <BarPreview
            testID={props.previewTestID}
            items={props.previewKeys.map((key) => ({ id: key, label: LABELS.get(key) ?? key }))}
            hasBack={props.hasBack}
            lengthPx={PREVIEW_WIDTH_PX}
          />
        </View>
        {/* 칸 사이 간격은 카드의 칸 사이 간격(`SETTINGS_CARD_CLASS` 의 `gap-1`)과 같다 */}
        <View style={{ rowGap: 4 }}>
          {props.keys.map((item) => (
            <View key={item} className="h-12 flex-row items-center gap-2.5 rounded-[10px] bg-card-inset pl-2.5 pr-3.5">
              <DragHandle />
              <BarIcon id={item} className="h-5 w-5" color={definition.textMuted} strokeWidth={1.8} />
              <Text className="text-sm font-semibold text-text">{LABELS.get(item) ?? item}</Text>
            </View>
          ))}
        </View>
      </Card>
    </View>
  )
}

/**
 * 하단 탭 순서 페이지
 * @example <SettingsBarOrderScreen scene={{ order: DEFAULT_BAR_ORDER }} />
 */
export function SettingsBarOrderScreen(props: { readonly scene: SettingsBarOrderScene }): React.JSX.Element {
  const faq = useFaqSheet('settings-bar-order')
  const draft = props.scene.order
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">하단 탭 순서</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="gap-4 px-4 pb-4" testID="screen-SettingsBarOrder" style={{ paddingBottom: actionBarHeightPx }}>
          <OrderCard
            title="하단 탭"
            previewKeys={draft.groups}
            hasBack={false}
            previewTestID="bar-order-preview-groups"
            keys={draft.groups.slice(1, -1)}
          />
          {SUB_GROUPS.map((group) => (
            <OrderCard
              key={group.id}
              title={group.label}
              previewKeys={draft.subs[group.id] ?? []}
              hasBack
              previewTestID={`bar-order-preview-${group.id}`}
              keys={draft.subs[group.id] ?? []}
            />
          ))}
        </View>
      </ScreenScroll>

      <SettingsActionBar testID="bar-order-action-bar" onHeight={setActionBarHeightPx}>
        {/* 끌어서 바꾼 것이 없어 꺼진 버튼이다 */}
        <Button variant="primary" disabled onPress={noop} className="w-full items-center opacity-50">
          적용
        </Button>
      </SettingsActionBar>
    </View>
  )
}
