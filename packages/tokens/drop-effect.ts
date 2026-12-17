/**
 * 고가 드롭 연출(`DropEffectOverlay`)의 배경색과 가운데 아이템 자리. 앱과 웹의 연출이 같은 값으로 그린다.
 *
 * 배경은 테마와 상관없는 고정색이다. 빛기둥이 하늘 · 청록이 주색이고 위로 갈수록 코발트 · 보라가 섞여서, 바탕 위에 아래 청록 · 위 보라
 * 타원 두 겹을 깐다. 타원은 가로 `rx` · 세로 `ry` 이고 반지름의 `fade` 자리에서 투명해진다.
 */
export const DROP_EFFECT_BACKDROP = {
  base: '#04050b',
  rx: '70%',
  ry: '45%',
  fade: '70%',
  glows: [
    { key: 'low', cy: '72%', color: '#0e2a3a' },
    { key: 'high', cy: '28%', color: '#22163a' },
  ],
} as const

/**
 * 가운데 아이템. 가운데가 화면 위에서 `centerTop` 에 서고, 빛기둥의 바닥 기준점은 아이템 아래 끝에서 `pillarOffsetY` 더 내려간다.
 * 빛기둥 장의 기준점 표가 이 바닥 기준점에 맞춰 놓이므로, 아이템 자리를 바꾸면 기둥도 함께 움직인다.
 */
export const DROP_EFFECT_ITEM = { centerTop: '66%', size: 72, pillarOffsetY: 8 } as const
