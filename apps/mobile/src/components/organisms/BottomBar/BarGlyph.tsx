/**
 * 하단바 칸 하나의 그림(아이콘 · 라벨)과 ← 화살표. 바와 설정의 하단 탭 순서 미리보기가 같이 쓴다.
 *
 * 일곱 칸은 플랫폼 그림(`bar-symbol`)을 쓰고 나머지 칸은 앱의 아이콘이다. 누르기는 여기 없다. 바는 제스처 층 아래에
 * 이것을 그리고 미리보기는 그대로 그린다.
 */
import { View } from 'react-native'

import { ArrowLeftIcon, Text } from '../../atoms'
import { activeFill, ICON_STROKE, ICONS } from './bar-icons'
import { barSymbol } from './bar-symbol'
import type { GroupId } from '@maple-routine/core/navigation/bar-groups'
import type { TabRouteName } from '../../../navigation/routes'

export interface BarGlyphProps {
  id: GroupId | TabRouteName
  label: string
  active: boolean
  /** 활성일 때 아이콘·라벨이 **함께** 쓰는 색(`bar-colors.ts` 의 `accent`). */
  accent: string
  /** 비활성 색(`bar-colors.ts` 의 `muted`). */
  muted: string
}

export function BarGlyph({ id, label, active, accent, muted }: BarGlyphProps): React.JSX.Element {
  const Icon = ICONS[id]

  return (
    <View className="items-center gap-[3px]">
      {/* 아이콘과 라벨은 **같은 색**이다. 강조색을 그대로 쓰면 테마에 따라 대비가 1.89 까지
          내려가므로, **읽힐 때까지 민** 값을 `bar-colors.ts` 가 계산해 준다. */}
      {barSymbol(id, active ? accent : muted) ?? (
        <Icon
          className="h-[25px] w-[25px]"
          color={active ? accent : muted}
          fill={activeFill(Icon, active, accent)}
          strokeWidth={ICON_STROKE}
        />
      )}
      <Text
        numberOfLines={1}
        // `includeFontPadding` 은 안드로이드에서만 읽히는 값이고, 기본(참)일 때 글자 상자에
        // 폰트 메트릭 여백을 더해 iOS 보다 큰 상자를 만든다. 아이콘→라벨이 27 → 30px
        // 이 되고 블록이 5px 자라 아이콘이 3px 위로 밀린다. iOS 는 이 값을 무시한다.
        style={{ color: active ? accent : muted, includeFontPadding: false }}
        className="text-10 font-semibold tracking-[-0.01em]"
      >
        {label}
      </Text>
    </View>
  )
}

/** 하위 행 첫 칸의 ←. 항목 아이콘과 같은 굵기다 */
export function BarBackGlyph(props: { color: string }): React.JSX.Element {
  return <ArrowLeftIcon className="h-[25px] w-[25px]" color={props.color} strokeWidth={ICON_STROKE} />
}

/** 바 밖에서 칸을 가리킬 때 쓰는 그 칸의 아이콘. 하단 탭 순서 페이지의 줄이 쓴다 */
export function BarIcon(props: {
  id: GroupId | TabRouteName
  className: string
  color: string
  strokeWidth: number
}): React.JSX.Element {
  const Icon = ICONS[props.id]
  return <Icon className={props.className} color={props.color} strokeWidth={props.strokeWidth} />
}
