/**
 * 배지 atom 의 브라우저 판. 색 · 크기 · 두께는 앱의 표(`Badge/variants.ts`)를 그대로 읽고, 난이도 배지의 위아래 그라디언트는 CSS 로 칠한다
 */
import type { BadgeProps } from '../../../src/components/atoms/Badge/Badge'
import { BADGE_SIZE, BADGE_VARIANT, BADGE_WEIGHT, type BadgeVariantStyle } from '../../../src/components/atoms/Badge/variants'
import { View } from '../../native'
import { Text } from './Text'

export function Badge({ variant, size = 'md', weight, className, style: styleProp, icon, ...rest }: BadgeProps): React.JSX.Element {
  const variantStyle: BadgeVariantStyle = BADGE_VARIANT[variant]
  const box = BADGE_SIZE[size]
  const textSize = size === 'md' ? (variantStyle.text ?? box.text) : box.text
  const text = `${textSize} ${BADGE_WEIGHT[weight ?? variantStyle.weight ?? 'semibold']}`

  // 테두리를 여백 안쪽으로 넣는다. 빼 주지 않으면 테두리가 있는 배지만 커진다
  const inset = variantStyle.border?.borderWidth ?? 0
  const boxStyle = { paddingHorizontal: box.padX - inset, paddingVertical: box.padY - inset }

  if (variantStyle.gradient === undefined && icon !== undefined) {
    // 아이콘과 글자를 한 줄에 세우려고 상자를 글자 밖으로 꺼내고, 글자에는 글자색만 남긴다
    const classes = (variantStyle.className ?? '').split(' ')
    const inkClass = classes.filter((name) => name.startsWith('text-')).join(' ')
    const boxClass = classes.filter((name) => !name.startsWith('text-')).join(' ')
    const base = `flex-row items-center ${size === 'xs' ? 'gap-0.5' : 'gap-1'} rounded-full ${boxClass}`
    return (
      <View className={className === undefined ? base : `${base} ${className}`} style={boxStyle}>
        {icon}
        <Text className={`${inkClass} ${text}`} style={styleProp} {...rest} />
      </View>
    )
  }

  if (variantStyle.gradient === undefined) {
    const base = `rounded-full ${variantStyle.className ?? ''} ${text}`
    return <Text className={className === undefined ? base : `${base} ${className}`} style={[boxStyle, styleProp]} {...rest} />
  }

  const [top, bottom] = variantStyle.gradient
  return (
    <View
      className={`flex-row items-center rounded-full${icon === undefined ? '' : size === 'xs' ? ' gap-0.5' : ' gap-1'}${className === undefined ? '' : ` ${className}`}`}
      style={{ ...variantStyle.border, ...boxStyle, backgroundImage: `linear-gradient(to bottom, ${top}, ${bottom})` }}
    >
      {icon}
      <Text className={`${text} tracking-[.03em]`} style={[variantStyle.textStyle, styleProp]} {...rest} />
    </View>
  )
}
