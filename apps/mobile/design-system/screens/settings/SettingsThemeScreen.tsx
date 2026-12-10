/**
 * 테마 페이지의 브라우저 판. 머리의 라이트 · 다크 필터, 오버 프레임 스위치, 분류별 테마 칸, 바닥의 `적용` 이다.
 *
 * 앱처럼 페이지를 고른 테마로 덮어 그린다. 고른 테마와 오버 프레임은 장면 값이고 바꾸지 않은 상태라 `적용` 이 꺼져 있다. 필터는 페이지 안에서만
 * 바뀐다
 */
import { useState, type CSSProperties } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'

import { SETTINGS_CARD_CLASS, SETTINGS_SWITCH_ROW_CLASS } from '../../../src/app/settings/row-class'
import { getThemeDefinition } from '../../../src/lib/theme/theme-registry'
import { buildThemeVariables } from '../../../src/theme/theme-vars'
import type { ThemeName } from '../../../src/types/theme'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Switch } from '../../parts/atoms/Switch'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { ThemeBackdrop } from '../../parts/templates/ThemeBackdrop'
import { ThemeScopeContext } from '../../theme'
import { SettingsActionBar } from './SettingsActionBar'
import { ThemeSelector } from './ThemeSelector'

/** 테마 페이지 장면 하나의 값. 앱의 테마 스토어와 오버 프레임 스토어가 드는 것이다 */
export interface SettingsThemeScene {
  /** 지금 적용된 테마. 페이지가 이 테마로 그려지고 그 칸에 고른 표시가 선다 */
  readonly theme: ThemeName
  /** 오버 프레임을 켰나 */
  readonly overFrame: boolean
}

const MODE_FILTERS = ['전체', '라이트', '다크'] as const
type ModeFilter = (typeof MODE_FILTERS)[number]

const FILTERED_MODE: Record<ModeFilter, 'light' | 'dark' | null> = {
  전체: null,
  라이트: 'light',
  다크: 'dark',
}

function noop(): void {}

/**
 * 테마 페이지
 * @example <SettingsThemeScreen scene={{ theme: '머쉬맘', overFrame: false }} />
 */
export function SettingsThemeScreen(props: { readonly scene: SettingsThemeScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('settings-theme')
  const draft = scene.theme
  const overFrameDraft = scene.overFrame
  const [filter, setFilter] = useState<ModeFilter>('전체')
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  const definition = getThemeDefinition(draft)

  return (
    <ThemeScopeContext.Provider value={draft}>
      <View className="flex-1" style={{ backgroundColor: definition.bg, ...buildThemeVariables(definition) } as CSSProperties}>
        <ThemeBackdrop />
        <ScreenScroll
          hasTabBar={false}
          header={
            <PageHeader>
              <PageHeaderTitleRow
                className="gap-2"
                trailing={<Segment size="lg" options={MODE_FILTERS} selected={filter} onSelect={setFilter} />}
              >
                <BackButton onPress={noop} />
                <View className="flex-row items-center">
                  <Text className="text-lg font-bold text-text">테마</Text>
                  <FaqButton sheet={faq} />
                </View>
              </PageHeaderTitleRow>
            </PageHeader>
          }
        >
          <View className="gap-3 px-4 pb-4" testID="screen-SettingsTheme" style={{ paddingBottom: actionBarHeightPx }}>
            <Card className={SETTINGS_CARD_CLASS}>
              <View className={SETTINGS_SWITCH_ROW_CLASS}>
                <Text className="shrink text-sm font-semibold text-text">오버 프레임</Text>
                <Switch on={overFrameDraft} label="오버 프레임" className="ml-auto" onToggle={noop} />
              </View>
            </Card>
            <ThemeSelector theme={draft} mode={FILTERED_MODE[filter]} onSelect={noop} />
          </View>
        </ScreenScroll>

        <SettingsActionBar testID="theme-action-bar" onHeight={setActionBarHeightPx}>
          {/* 고른 것이 적용된 것과 같아 꺼진 버튼이다 */}
          <Button variant="primary" disabled onPress={noop} className="w-full items-center opacity-50">
            적용
          </Button>
        </SettingsActionBar>
      </View>
    </ThemeScopeContext.Provider>
  )
}
