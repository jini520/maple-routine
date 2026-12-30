/**
 * 테마 페이지의 분류별 카드 목록 브라우저 판. 분류마다 제목과 카드 하나이고, 카드 안은 2열(넓은 폭은 3열) `card-inset` 칸이다. 테마 목록 · 분류 · 모드 · 색은 앱처럼
 * `job-themes.json` 의 레지스트리에서 읽는다
 */
import type { ThemeSelectorProps } from '../../../src/app/settings/ThemeSelector'
import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { getThemeDefinition, groupThemesByCategory, THEME_NAMES } from '../../../src/lib/theme/theme-registry'
import { resolveCardInset } from '../../../src/theme/theme-vars'
import type { ThemeName } from '../../../src/types/theme'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { CheckIcon, ImageIcon, MoonIcon, SunIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { SectionTitle } from './SectionTitle'

/**
 * 테마 분류별 카드 목록
 * @example <ThemeSelector theme="머쉬맘" mode={null} onSelect={noop} />
 */
export function ThemeSelector(props: ThemeSelectorProps): React.JSX.Element {
  const widthClass = useDesignLayout().kind === 'wide' ? 'w-1/3' : 'w-1/2'
  const visible = THEME_NAMES.filter((name) => props.mode === null || getThemeDefinition(name).mode === props.mode)

  return (
    <View className="gap-3">
      {groupThemesByCategory(visible).map((group) => (
        <View key={group.category} className="gap-2">
          <SectionTitle testID="theme-category-heading">{group.category}</SectionTitle>
          <Card className={SETTINGS_CARD_CLASS}>
            <View className="-m-0.5 flex-row flex-wrap">
              {group.themes.map((name) => (
                <View key={name} className={`${widthClass} p-0.5`}>
                  <ThemeTile name={name} isSelected={props.theme === name} onSelect={props.onSelect} />
                </View>
              ))}
            </View>
          </Card>
        </View>
      ))}
    </View>
  )
}

interface ThemeTileProps {
  name: ThemeName
  isSelected: boolean
  onSelect: (theme: ThemeName) => void
}

/**
 * 그 테마의 화면을 축소해 보여주는 작은 화면. 색은 페이지 테마가 아니라 레지스트리의 그 테마 값이고, 폭은 놓인 칸을 채운다
 * @example <ThemePreview name="혼테일" />
 */
export function ThemePreview(props: { name: ThemeName }): React.JSX.Element {
  const tokens = getThemeDefinition(props.name)
  const inset = resolveCardInset(tokens)
  return (
    <View testID="theme-tile-preview" style={{ backgroundColor: tokens.bg }} className="h-[60px] rounded-lg p-[7px]">
      <View style={{ backgroundColor: tokens.surface }} className="gap-[3px] rounded-md p-[5px]">
        <View style={{ backgroundColor: inset }} className="h-[11px] flex-row items-center gap-1 rounded px-[3px]">
          <View style={{ backgroundColor: tokens.surface2 }} className="h-[3px] flex-1 rounded-full" />
          <View style={{ backgroundColor: tokens.primary }} className="h-[7px] w-[18px] rounded-full" />
        </View>
        <View style={{ backgroundColor: inset }} className="h-[11px] rounded" />
      </View>
    </View>
  )
}

/**
 * 테마 칸 하나. 작은 화면 아래에 이름 · 모드 아이콘 · 배경 그림 표시 · 고른 표시를 둔다. 목록에서는 한 줄에 둘이나 셋을 세우는 칸에 든다
 * @example <ThemeTile name="머쉬맘" isSelected onSelect={noop} />
 */
export function ThemeTile(props: ThemeTileProps): React.JSX.Element {
  const tokens = getThemeDefinition(props.name)
  const ModeIcon = tokens.mode === 'dark' ? MoonIcon : SunIcon

  return (
    <Pressable
      role="button"
      aria-label={props.name}
      aria-selected={props.isSelected}
      onPress={() => props.onSelect(props.name)}
      className="w-full gap-2 rounded-[10px] bg-card-inset p-2"
    >
      <ThemePreview name={props.name} />

      <View className="min-h-5 flex-row items-center gap-1 px-0.5">
        <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
          {props.name}
        </Text>
        <ModeIcon aria-hidden className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={2} />
        {tokens.background !== undefined && (
          <View testID="theme-tile-backdrop-mark" aria-hidden className="shrink-0">
            <ImageIcon className="h-3 w-3 text-text-muted" strokeWidth={2} />
          </View>
        )}
        {props.isSelected && (
          <View aria-hidden className="ml-auto h-[18px] w-[18px] items-center justify-center rounded-full bg-primary">
            <CheckIcon className="h-[11px] w-[11px] text-on-primary" strokeWidth={3} />
          </View>
        )}
      </View>
    </Pressable>
  )
}
