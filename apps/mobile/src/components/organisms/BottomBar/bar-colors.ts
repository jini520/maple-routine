/**
 * 떠 있는 하단바의 색. 값이 아니라 관계를 정의하는 표.
 *
 * 색을 하나씩 고치면 반드시 다른 하나가 깨진다(배경과 안 갈리고, 갈리게 하면 어두워지고,
 * 어두운 위의 강조색 글자는 안 읽힌다). 그래서 관계를 적고 테스트가 테마 전부에 대고 지킨다.
 *
 * | 관계 | 왜 |
 * |---|---|
 * | 알약 ↔ 바 | 활성 자리가 판으로 읽혀야 한다. 라이트는 옅고, 남는 몫은 판 그림자가 진다 |
 * | 활성 ↔ 비활성 | 바 안에서 색을 가진 것은 활성 항목 하나뿐이어야 한다 |
 * | 비활성 라벨 ↔ 바 | 글자는 읽혀야 한다 |
 *
 * 바탕은 그 모드에서 가장 밝은 표면이다. 페이지와는 색이 아니라 그림자로 가른다. 바를 어둡게 해서 가르면 그 위
 * 글자가 안 읽힌다.
 *
 * 활성 아이콘과 라벨은 같은 색이고 테마의 메인 컬러(`primaryInk`)다. 다크에서만 명도를 올린다.
 *
 * 테마 이름이 아니라 `mode` 로 분기한다.
 */

import { hexToOklch, mixOklab, oklchToHex, withChroma, withHexAlpha } from '@maple-routine/core/lib/color'
import { resolveFloatingPlate } from '../../../lib/theme/floating-plate'
import type { ThemeDefinition } from '../../../types/theme'

export interface BarColors {
  /** 캡슐 바탕. 그 모드에서 가장 밝은 표면. */
  readonly bar: string
  /**
   * 활성 알약. 유리가 그리는 그 판(`neutralPlate`)이다. ← 원도 같은 값을 쓴다.
   *
   * 라이트는 무채색이라 바와 1.04 밖에 안 갈린다. 그 자리를 메우는 것은 그림자고, 그래서 이
   * 값과 `PLATE_SHADOW` 는 함께 움직인다. 한쪽만 세게 하면 유리 쪽과 다시 갈린다.
   */
  readonly pill: string

  // 아래 셋은 iOS 26 이상의 유리에서만 쓴다.
  /**
   * 유리에 얹는 아주 옅은 색. 진하게 넣으면 재질이 색에 가려 그냥 반투명 판이 된다.
   */
  readonly glassTint: string
  /**
   * ← 원(`clear` 유리)의 tint. 채운 판이 아니라 조금 더 밝은 재질이다.
   *
   * 색조를 바꾸지 않는다. 바와 갈리는 일은 밝기 차 · 그림자가 한다.
   *
   * 라이트에서는 흰색을 얹는 게 아니라 덜어낸다. 흰 카드 위에서 알약만 흰 덩어리로 뭉개지는
   * 원인은 tint 가 아니라 `clear` 재질 자체가 얹는 하이라이트다. tint 를 0.38 → 0.12 로 내려도
   * 알약은 되레 밝아지고(253.2 → 253.3) 아예 빼도 뒤 카드보다 +11.4 다.
   *
   * 그래서 `text` 를 아주 옅게 깔아 그 하이라이트를 상쇄한다. 0.05 에서 알약이 뒤 카드와 같은
   * 밝기가 되고(+0.6) 바보다 5.9 낮아 캡슐이 렌즈로 읽힌다. 0.10 은 회색 판으로 죽는다.
   *
   * 다크는 반대로 둔다. 그 재질이 얹는 밝은 하이라이트가 다크에서는 원하는 방향이다.
   */
  readonly pillOnGlass: string
  /**
   * iOS 26 이상에서 쉬는 알약의 판. 다크는 흰색 14% · 라이트는 검정 6% 다.
   *
   * 시스템 탭 바의 알약도 유리가 아니라 옅은 판이다. 유리 알약을 바 유리 위에 겹치면 실기기에서 하얗게 뜨고, 테마를 바꿀 때
   * 알약만 늦게 바뀌었다. 렌즈 셰이더의 쉬는 몸통도 이 값이다.
   */
  readonly glassPill: string
  /** ← 원을 누르는 동안 까는 바탕. 머리 원 버튼과 같은 값이다. */
  readonly pressFill: string
  /** iOS 에서 누르고 끄는 동안 렌즈(`BarLens.tsx`)가 그리는 렌즈 안 바 판과 렌즈 테. */
  readonly lens: BarLensLook

  /**
   * 활성 항목의 아이콘과 라벨이 함께 쓰는 색. 강조색을 읽힐 때까지 민 값.
   *
   * 둘 다 `primary-ink` 로 두면 머쉬맘에서 대비가 1.89 다. 그래서 색조는 두고 `text` 쪽으로
   * 밀어 4.5 를 넘긴다. 테마마다 미는 정도가 다르다(머쉬맘 0.5 · 렌 0.25 · 검은마법사 0.55).
   * 계산이라 새 테마가 들어와도 저절로 지켜진다.
   */
  readonly accent: string

  /**
   * 비활성 아이콘·라벨. 테마의 `textMuted` 에서 채도를 뺀 값.
   *
   * 바 안에서 색을 지는 자리는 활성 하나다. 레테의 `textMuted` 는 그 자체가 연보라라
   * (`#B89CBD`, 채도 C0.056. 여섯 중 가장 높고 혼테일의 4.7 배) 비활성까지 같은 보라 계열로
   * 읽힌다. 테마 이름으로 한 테마만 예외 두는 대신 규칙으로 둔다. 명도는 그대로라 바 위에서
   * 읽힌다 는 관계가 유지된다.
   *
   * 바 안에서만이다. 같은 테마의 다른 보조 텍스트(설정 부제 · 카드 캡션)는 `text-muted` 를
   * 그대로 쓴다. 그쪽까지 바꾸면 테마 정체성을 건드리게 된다.
   */
  readonly muted: string
}

/**
 * 렌즈 안에 비친 바 판과 렌즈 테. 시스템 탭 바를 재서 맞춘 값이다.
 *
 * 렌즈 안 판이 판 밖 띠와 또렷하게 갈려야 렌즈 뒤에 바가 비쳐 보인다. 라이트는 시스템 화면(3 배)을 픽셀로 쟀고,
 * 다크는 판 밝기를 시스템 녹화로, 선을 시스템 다크 화면으로 맞췄다.
 */
export interface BarLensLook {
  /**
   * 흐린 렌즈 뒤 그림 위에 얹는 바 색의 세기(0 ~ 1).
   *
   * 라이트 유리 바는 렌즈 밖에서 바 색으로 보이고 시스템은 렌즈 안 판도 같은 색이라 1 이다. 낮추면 페이지 바탕색이 섞여
   * 판이 밖보다 어두워지고 판 밖 띠와 갈리지 않는다(60% 에서 렌은 판 251 · 띠 246).
   */
  readonly plateAlpha: number
  /** 렌즈 안 바 판에 얹는 흰빛의 세기(0 ~ 1). 시스템 다크 탭 바는 렌즈 안 판이 렌즈 밖보다 밝다(녹화 밝기 약 80 대 43). */
  readonly lift: number
  /** 렌즈 안 바 판의 끝선. 진짜 유리 바의 가는 끝선이 렌즈에 비친 것이다. */
  readonly plateLine: string
  /** 판 밖 띠를 판 끝에서 어둡게 하는 세기(0 ~ 1). 바깥으로 6 에 걸쳐 옅어진다. */
  readonly bandShade: number
  /** 렌즈 바깥 끝의 가는 선. 렌즈 가장자리의 흰 반사광 바깥에 서서 렌즈가 흰 바 · 페이지에 묻히지 않는다. */
  readonly rimLine: string
  /** 렌즈가 바 밖 화면에 드리우는 그림자의 세기(0 ~ 1). */
  readonly dropShadow: number
  /** 렌즈 위아래 곧은 테 안쪽의 부드러운 흰 반사광 세기(0 ~ 1). 양 끝 둥근 테에는 두지 않는다. */
  readonly rimGlow: number
  /** 렌즈 위아래 곧은 테 안쪽, 끝선 바로 안의 가는 밝은 선. */
  readonly rimLight: string
}

/**
 * 라이트 렌즈. 시스템 라이트 탭 바 화면(3 배) 기준: 렌즈 안 판 255 · 판 끝선 229 · 판 밖 띠는 테 쪽 255 에서 판 쪽 238 ~ 243 ·
 * 렌즈 끝선 216 ~ 225(양 끝은 186) · 렌즈 아래 그림자 약 −12.
 */
const LIGHT_LENS: BarLensLook = {
  plateAlpha: 1,
  lift: 0,
  plateLine: 'rgba(0,0,0,0.11)',
  bandShade: 0.03,
  rimLine: 'rgba(0,0,0,0.14)',
  dropShadow: 0.05,
  rimGlow: 0.18,
  rimLight: 'rgba(255,255,255,0)',
}

/**
 * 다크 렌즈. 시스템 다크 탭 바 화면 기준: 렌즈 안 판 끝과 렌즈 위아래 테 안쪽에 가는 밝은 선이 있고, 렌즈 바깥 끝은 어두운
 * 선이다(양 끝은 더 진하다). 판 밖 띠 그늘과 그림자는 어두운 화면에서 보이지 않아 두지 않는다.
 */
const DARK_LENS: BarLensLook = {
  plateAlpha: 0.6,
  lift: 0.17,
  plateLine: 'rgba(255,255,255,0.15)',
  bandShade: 0,
  rimLine: 'rgba(0,0,0,0.3)',
  dropShadow: 0,
  rimGlow: 0.06,
  rimLight: 'rgba(255,255,255,0.3)',
}

/**
 * 강조색은 테마의 메인 컬러 그대로다. 다크에서만 명도를 올린다.
 *
 * `text` 쪽으로 섞어 대비 4.5 를 맞추면 채도를 같이 빼앗는다. 머쉬맘의 주황 `#F58B0F` 이
 * `#8F5014`(갈색)로, 엔젤릭버스터의 분홍이 `#924774`(칙칙한 자주)로 간다.
 *
 * 라이트는 원색을 그대로 쓴다. 밝은 판 위에서 메인 컬러는 이미 어두운 쪽이라 방향이 맞다.
 *
 * 다크는 원색이 판보다 어두워 활성이 비활성보다 흐려진다(레테에서 활성 원색 L0.60 대
 * `textMuted` L0.73). 이때만 명도만 올린다. 색상과 채도를 붙들어 그 테마의 색이 남는다.
 *
 * 다만 채도가 살아 있는 데까지만이다. 목표 명도가 sRGB 밖이면 `oklchToHex` 의 가뭄 매핑이
 * 채도를 깎아서 넣는다(검은마법사 C0.219 → 0.131). 그것은 `text` 쪽으로 섞기와 같은 것을
 * 빼앗는 일이다. 그래서 채도가 상한이고 명도가 그 아래에서 움직인다. 원 채도를 못 지키는
 * 지점에서 멈춘다.
 *
 * 대가는 검은마법사에서 활성이 비활성보다 어둡다는 것이다(L0.68 대 muted L0.72). 활성을
 * 세우는 일은 이미 색 혼자 지지 않는다(유리판·그림자 · 채운 아이콘 · 굵은 획).
 */
/** 명도를 재는 걸음. 이보다 잘게 재도 hex 8비트가 같은 색을 낸다. */
const LIFT_STEP = 0.005

/**
 * 채도 손실의 허용치. **절대값**이다. hex 8비트로 왕복하면 채도가 ±0.001 씩 흔들려서, 비율로
 * 재면 채도가 낮은 테마(레테 C0.099)가 그 흔들림만으로 첫 걸음에서 멈춘다.
 */
const CHROMA_TOLERANCE = 0.005

function liftAboveMuted(accent: string, muted: string): string {
  const target = hexToOklch(muted).l + 0.06
  const { l, c, h } = hexToOklch(accent)
  if (l >= target) return accent

  let lifted = accent
  for (let step = LIFT_STEP; l + step <= target + LIFT_STEP; step += LIFT_STEP) {
    const candidate = oklchToHex({ l: Math.min(l + step, target), c, h })
    // 가뭄 매핑이 채도를 깎기 시작했다. 여기가 메인 컬러로 남는 마지막 자리다.
    if (hexToOklch(candidate).c < c - CHROMA_TOLERANCE) break
    lifted = candidate
  }

  return lifted
}

/**
 * 폴백이 그리는 판. 유리가 그리는 그 판과 같은 물건이어야 한다.
 *
 * 유리 알약은 색을 얹지 않는다. `clear` 재질이 얹는 하이라이트를 `text` α.05 로 덜어낸 판이고,
 * 재질이 배경을 굴절시키며 채도까지 함께 빼 준다. iOS 에서 (246,245,245) 가 바 (254,243,249)
 * 옆에서 무채색 렌즈로 읽히는 이유다.
 *
 * 폴백에는 그 재질이 없으므로 둘 다 여기서 직접 한다. 바에서 `text` 쪽으로 아주 조금 밀고
 * 채도를 0 으로 뺀다.
 *
 * 맞추는 것은 tint 가 아니라 유리의 순 결과다. tint 만 옮기면(α.05 = 0.95) 판이 한참 어둡다.
 * 유리는 tint 로 내린 만큼을 재질의 하이라이트로 도로 올린다. 그래서 상수는 그 합을 재서
 * 정한다. 0.98 에서 엔젤릭버스터가 `#F5F5F5` 로, iOS 실기기와 한 자리 안에서 만난다.
 *
 * 대가는 `렌`(표면이 순백)에서 판이 바와 1.04 밖에 안 갈린다는 것이다. 거기서는 그림자가
 * 판을 진다. 세기를 더 주고 싶어지면 판이 아니라 그림자를 볼 것. 판이 색을 지기 시작하면
 * 강조는 판이 아니라 글리프가 진다 는 규칙이 깨진다.
 */
function neutralPlate(bar: string, text: string): string {
  return withChroma(mixOklab(bar, text, 0.98), 0)
}

export function resolveBarColors(theme: ThemeDefinition): BarColors {
  // 바 판과 그 유리 색은 화면 머리의 원 버튼과 같은 판이라 한 곳에서 받는다.
  const plate = resolveFloatingPlate(theme)

  if (theme.mode === 'dark') {
    const pill = theme.border

    return {
      glassTint: plate.glassTint,
      pillOnGlass: 'rgba(255,255,255,0.1)',
      glassPill: 'rgba(255,255,255,0.14)',
      pressFill: plate.pressFill,
      lens: DARK_LENS,
      accent: liftAboveMuted(theme.primaryInk, theme.textMuted),
      muted: withChroma(theme.textMuted, 0),
      bar: plate.color,
      // 다크에는 밝은 틴트가 없다. `primaryTint` 가 어두운 wash 라 알약으로 쓰면 오히려 가라앉는다.
      // `border` 를 면으로 쓴다. 그 모드에서 표면보다 한 단 밝은 중립값이 그것뿐이고, 조금만
      // 섞으면 레테처럼 표면과 테두리가 가까운 테마에서 분리가 1.16 까지 내려간다.
      pill,
    }
  }

  return {
    glassTint: plate.glassTint,
    pillOnGlass: withHexAlpha(theme.text, 0.05),
    glassPill: 'rgba(0,0,0,0.06)',
    pressFill: plate.pressFill,
    lens: LIGHT_LENS,
    accent: theme.primaryInk,
    muted: withChroma(theme.textMuted, 0),
    bar: plate.color,
    // 유리가 그리는 그 판이다. `pillOnGlass` 와 같은 방향(바에서 `text` 쪽으로 아주 조금)이고,
    // 유리 재질이 덤으로 빼 주는 채도까지 여기서 직접 뺀다.
    pill: neutralPlate(plate.color, theme.text),
  }
}
