/**
 * 글자 크기 페이지의 브라우저 판. 미리보기 카드와 네 칸 슬라이더, 바닥의 `적용` 이다.
 *
 * 고른 단계는 장면 값이고 바꾸지 않은 상태라 `적용` 이 꺼져 있다. 미리보기 숫자는 앱처럼 그 단계의 배수에 그리는 기기 폭의 상한을 건 값이다. 브라우저
 * 판의 글자는 배수를 곱하지 않아서 글자 모양은 `기본` 크기로 선다
 */
import { useState } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { capTextScale, TEXT_SIZE_SCALE } from '@maple-routine/core/lib/text-size'
import type { TextSize } from '@maple-routine/core/types/text-size'

import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SectionTitle } from './SectionTitle'
import { SettingsActionBar } from './SettingsActionBar'
import { TextSizeSlider } from './TextSizeSlider'

/** 글자 크기 페이지 장면 하나의 값. 앱의 글자 크기 스토어가 드는 것이다 */
export interface SettingsTextSizeScene {
  /** 지금 적용된 단계 */
  readonly size: TextSize
}

/** 미리보기 줄. 앱이 쓰는 글자 역할 넷과 그 기본 크기 */
const PREVIEW_LINES = [
  { label: '화면 제목', basePx: 18, className: 'text-lg font-bold' },
  { label: '행 이름 · 본문', basePx: 14, className: 'text-sm font-semibold' },
  { label: '배지 · 보조 글자', basePx: 12, className: 'text-xs' },
  { label: '위젯 제목', basePx: 11, className: 'text-11 font-bold' },
] as const

function noop(): void {}

/** 미리보기 칸. 숫자는 `scale` 을 곱한 글자 크기 */
function TextSizePreview(props: { scale: number }): React.JSX.Element {
  return (
    <View className="gap-3 rounded-[10px] bg-card-inset p-3.5">
      {PREVIEW_LINES.map((line) => (
        <View key={line.label} className="flex-row items-baseline justify-between gap-3">
          <Text className={`shrink text-text ${line.className}`}>{line.label}</Text>
          <Text className="text-xs text-text-muted">{String(Math.round(line.basePx * props.scale * 10) / 10)}</Text>
        </View>
      ))}
    </View>
  )
}

/**
 * 글자 크기 페이지
 * @example <SettingsTextSizeScreen scene={{ size: 'default' }} />
 */
export function SettingsTextSizeScreen(props: { readonly scene: SettingsTextSizeScene }): React.JSX.Element {
  const faq = useFaqSheet('settings-text-size')
  const draft = props.scene.size
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  const scale = capTextScale(TEXT_SIZE_SCALE[draft], DESIGN_SCREEN_LAYOUT.contentWidthPx)

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">글자 크기</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="gap-3 px-4 pb-4" testID="screen-SettingsTextSize" style={{ paddingBottom: actionBarHeightPx }}>
          <View className="gap-2">
            <SectionTitle>미리보기</SectionTitle>
            <Card className={SETTINGS_CARD_CLASS}>
              <TextSizePreview scale={scale} />
            </Card>
          </View>
          <Card className={SETTINGS_CARD_CLASS}>
            <View className="rounded-[10px] bg-card-inset px-3.5 pb-3 pt-4">
              <TextSizeSlider value={draft} onChange={noop} />
            </View>
          </Card>
        </View>
      </ScreenScroll>

      <SettingsActionBar testID="text-size-action-bar" onHeight={setActionBarHeightPx}>
        {/* 고른 단계가 적용된 단계와 같아 꺼진 버튼이다 */}
        <Button variant="primary" disabled onPress={noop} className="w-full items-center opacity-50">
          적용
        </Button>
      </SettingsActionBar>
    </View>
  )
}
