/**
 * 하단바 렌즈(`BarLens.tsx`)가 쓰는 SkSL 셰이더와, 테마 색을 그 uniform 값으로 바꾸는 함수.
 *
 * 셰이더를 컴포넌트와 나눈 것은 테스트가 Skia 없이 같은 셰이더를 CanvasKit 으로 그려 픽셀을 재기 위해서다.
 */
import type { BarColors } from './bar-colors'

/**
 * 누르고 끄는 동안 알약 자리에 그리는 볼록 렌즈. 휘는 그림은 항목 줄 비활성 색(`base`) · 선택 색(`accent`) · 바 판(`plate`),
 * 그리고 렌즈 뒤 그림(`page`)과 그 흐린 사본(`pageBlur`)이다.
 */
export const LENS_SKSL = `
uniform shader base;
uniform shader accent;
uniform shader plate;
uniform shader page;
uniform shader pageBlur;
uniform float2 center;
uniform float2 size;
uniform float lens;
uniform float zoom;
uniform float hasPage;
uniform float2 barCenter;
uniform float2 barHalf;
uniform float4 plateTint;
uniform float4 pillFill;
uniform float body;
uniform float lensLift;
uniform float appear;
uniform float vertical;
uniform float4 pageBg;
uniform float4 plateLine;
uniform float bandShade;
uniform float4 rimLine;
uniform float dropShadow;
uniform float rimGlow;
uniform float4 rimLight;

// 세로 막대(오른쪽 레일)에서는 캔버스 좌표의 가로 · 세로를 바꿔, 아래 계산을 가로 바와 똑같이 한다(x = 칸이 늘어선 방향).
// 그림을 뽑을 때는 다시 캔버스 좌표로 돌린다.
float2 S(float2 v) {
  return vertical > 0.5 ? v.yx : v;
}

float sdRoundRect(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

half4 main(float2 xyIn) {
  float2 xy = S(xyIn);
  float2 hs = size * 0.5;
  float r = min(hs.x, hs.y);
  float2 p = xy - center;
  float d = sdRoundRect(p, hs, r);
  half4 outside = base.eval(xyIn);
  // 렌즈가 바 밖 화면에 드리우는 그림자. 화면 아래쪽으로 2.5 내려 렌즈 아래에 보이고, 유리 바 위에는 지지 않는다.
  float2 down = vertical > 0.5 ? float2(1.0, 0.0) : float2(0.0, 1.0);
  float shadowD = sdRoundRect(p - down * 2.5, hs, r);
  float offBar = smoothstep(-0.5, 0.5, sdRoundRect(xy - barCenter, barHalf, barHalf.y));
  half shadowA = half(dropShadow * (1.0 - smoothstep(0.0, 4.5, shadowD)) * offBar * appear * (1.0 - body));
  half4 shadowed = outside + half4(0.0, 0.0, 0.0, shadowA) * (1.0 - outside.a);
  if (d > 1.0) { return shadowed; }
  // 안쪽은 휨 없이 고르게 확대한다. 테 띠(rho 0.82 바깥)는 한 장의 상을 한 번만 뽑되 반지름 방향으로 늘인다.
  // 누른 정도(몸통이 빠진 정도). 판 끝선은 이것을 따르고, 확대 · 테 띠 번짐은 휨 세기를 따른다.
  float pressed = 1.0 - body;
  float mag = mix(1.0, 1.0 + zoom, lens);
  float ex = abs(p.x) / hs.x;
  float rho = length(p / hs);
  float band0 = 0.82;
  // 테 띠 늘임: 0.82 바깥을 0.45 배로 누르되, 0.82 에서 꺾이지 않게 부드럽게 들어간다(기울기 연속).
  // 꺾이면 그 둘레를 지나는 바 둥근 끝 · 화면 가장자리가 살짝 물결졌다.
  float over = max(rho - band0, 0.0);
  float overS = over * over / (over + 0.06);
  float rhoS = rho - 0.55 * overS * lens;
  float2 q = center + (p * (rhoS / max(rho, 0.0001))) / mag;
  half4 col = accent.eval(S(q));
  half4 bg;
  // 테가 위아래로 선 정도. 위아래 곧은 테에서 1, 양 끝 둥근 테의 가장 바깥에서 0 이다. capX 는 렌즈 둥근 끝 구역에서
  // 곧은 테 끝부터 잰 가로 거리다.
  float capX = max(abs(p.x) - (hs.x - r), 0.0);
  float ny = abs(p.y) / max(length(float2(capX, p.y)), 0.0001);
  float flatRim = ny * ny;
  // 뒤에 비치는 바 판(렌즈 뒤 그림)의 세로만 따로 그린다. 시스템 녹화를 재 보면 렌즈 가운데에서 판 끝선이 렌즈 밖
  // 끝선보다 3.3pt 안쪽에 있고, 그 위아래로 판 밖의 화면이 띠로 비친다. 띠 양쪽에서 끝선이 반원처럼 꺾여 올라가
  // 띠가 알약 끝처럼 둥글게 끝난다. 그 모양대로 판을 세로로만 줄여 뽑는다.
  // 꺾임은 렌즈 둥근 끝 테가 바 끝선을 지나는 자리(meet) 앞 반폭의 0.15 에 걸친다. 아래에서 띠 끝을 둥글게 깎아
  // 시스템처럼 띠가 그 자리 조금 앞에서 테에 닿지 않고 끝난다.
  float barEdgeY = p.y < 0.0 ? center.y - (barCenter.y - barHalf.y) : barCenter.y + barHalf.y - center.y;
  float meet = hs.x - r + sqrt(max(r * r - barEdgeY * barEdgeY, 0.0));
  float t = clamp((abs(p.x) - (meet - 0.15 * hs.x)) / (0.15 * hs.x), 0.0, 1.0);
  // 바 둥근 끝 구역(끝에서 반지름 안쪽)에서는 끝선을 끝까지 안쪽에 둔다. 그러면 위아래 어두운 띠가 둥근 끝을 따라
  // 한 띠로 감싸 돌고, 띠가 끝나며 바깥 끝선으로 돌아가는 턱이 둥근 끝 옆에 생기지 않는다.
  float capZone = smoothstep(barHalf.x - barHalf.y - 4.0, barHalf.x - barHalf.y, abs(xy.x - barCenter.x));
  // 꺾인 판 끝선은 바 끝선에서 멈추지 않고 렌즈 테 너머까지 올라간다. 바 끝선에서 멈추면 띠가 끝난 뒤 테와 바 끝선
  // 사이에 화면이 바늘처럼 좁아지며 남아, 테가 바를 지나는 자리에 뾰족한 끝이 보였다.
  float rimH = sqrt(max(r * r - capX * capX, 0.0));
  float rise = 1.0 - sqrt(1.0 - t * t);
  float inset = max(3.5 - (rimH + 1.0 - (barHalf.y - 3.5)) * rise, 3.5 * capZone);
  // 띠 끝 모서리는 흐리게 번진다(끝으로 갈수록 넓게, 끝에서 2.5). 시스템이 그렇고, 또렷하면 뾰족한 모서리로 보인다.
  float soft = 2.5 * smoothstep(0.0, 1.0, t) * (1.0 - capZone);
  float fy = barHalf.y / max(barHalf.y - inset, 1.0);
  // 판 끝선 · 판은 휨 세기(lens)가 아니라 누름(몸통이 빠진 정도)에 묶는다. 제자리에서 눌러도 누르는 순간부터 같은
  // 판 모양이고, 끌기로 넘어갈 때 판이 바뀌지 않는다. 확대 · 테 띠 늘임만 휨 세기를 따른다.
  float2 qb = float2(q.x, mix(q.y, center.y + p.y * fy, pressed));
  // 렌즈 안 판은 실제 자리(xy)의 캡슐 하나로 그린다. 렌즈 가운데에서는 위아래를 inset 만큼 줄이고,
  // 둥근 끝 반지름도 함께 줄여 한 덩어리로 매끈하게 잇는다. 가로 끝과 세로 끝선을 따로 재 합치면 둥근 끝 근처가 울렁였다.
  float plateHalfY = barHalf.y - inset * pressed;
  float plateD = sdRoundRect(xy - barCenter, float2(barHalf.x, plateHalfY), plateHalfY);
  // 띠는 판 밖이면서 렌즈 안인 자리다. 두 경계가 만나는 띠 끝 모서리를 반지름 3 쯤으로 둥글게 깎는다(smooth max).
  // 렌즈 쪽 경계는 위아래 곧은 테에서 테 안쪽 1 이라 띠와 테 사이에 판이 가늘게 비치고(시스템의 테 안쪽 밝은 선),
  // 양 끝 둥근 테에서는 테 바깥 0.5 라 띠가 테까지 닿는다. 양 끝까지 판을 비치면 렌즈를 밝은 테가 한 바퀴 둘렀다.
  float bandA = -plateD;
  float bandB = d + 1.5 * flatRim - 0.5;
  float bandH = max(3.0 - abs(bandA - bandB), 0.0) / 3.0;
  float bandD = max(bandA, bandB) + 0.75 * bandH * bandH;
  float onPlate = smoothstep(-0.5 - soft, 0.5 + soft, bandD);
  if (hasPage > 0.5) {
    // 렌즈 뒤 그림에는 바가 없다. 바 판 자리는 흐린 사본 위에 테마의 바 색을 덮어 그린다(라이트는 바 색 그대로).
    // 그림의 투명한 자리는 테마 바탕색 위에 얹는다. 그냥 쓰면 검게 비친다.
    half4 pg = mix(page.eval(S(qb)), pageBlur.eval(S(qb)), half(onPlate));
    half3 under = pg.rgb + half3(pageBg.rgb) * (1.0 - pg.a);
    half3 glassed = mix(under, half3(plateTint.rgb), half(plateTint.a));
    // 판 밖 띠는 판 끝에 붙은 자리가 조금 어둡고 바깥으로 갈수록 화면 그대로다.
    float shade = bandShade * (1.0 - smoothstep(0.0, 6.0, plateD));
    bg = half4(mix(under * half(1.0 - shade), glassed, half(onPlate)), 1.0);
    // 판 끝선. 바 밖 진짜 유리 판의 가는 끝선이 렌즈에 비친 것이다. 띠의 둥근 끝을 따라 돌고, 테 쪽 경계에는 긋지 않는다.
    float onLine = (1.0 - smoothstep(0.0, 0.6 + soft, abs(bandD - 0.4))) * 0.6 / (0.6 + soft) * smoothstep(-1.5, 0.5, bandA - bandB);
    bg = half4(plateLine) * half(onLine) + bg * (1.0 - half(plateLine.a * onLine));
  } else {
    bg = plate.eval(S(q));
  }
  bg = bg * half(pressed);
  // 알약 몸통. 쉴 때는 테마 색의 옅은 판(아래 진짜 유리 바가 비친다)이고, 누르는 순간 바로 빠져 투명한 렌즈가 된다.
  // 유리 알약을 따로 두면 실기기에서 하얗게 떴다.
  bg = bg + half4(pillFill) * half(body) * (1.0 - bg.a);
  // 렌즈 안 판에 얹는 흰빛(다크만). 끌 때만이 아니라 누르는 순간부터(몸통이 빠지는 것과 함께) 얹는다.
  half lift = half(lensLift * (1.0 - body) * onPlate);
  bg = half4(1.0) * lift + bg * (1.0 - lift);
  col = col + bg * (1.0 - col.a);
  // 유리 가장자리 반사광(부드럽게, 위쪽이 조금 밝게). 흰색을 넘지 않게 자른다. 넘친 채로 두면 그 위의 끝선이 묻힌다.
  // 위아래 곧은 테에만 둔다. 양 끝 둥근 테까지 두면 흰 테가 렌즈를 한 바퀴 둘러 렌즈 밖 흰 띠로 보였다.
  float edgeGlow = smoothstep(-3.5, 0.0, d) * mix(0.35, 1.0, lens) * flatRim;
  float topLight = 0.55 + 0.45 * clamp(-p.y / hs.y, 0.0, 1.0);
  half glow = half(edgeGlow * rimGlow * topLight);
  col = half4(min(col.rgb + half3(glow), half3(1.0)), max(col.a, glow));
  // 위아래 곧은 테 안쪽의 가는 밝은 선. 아래 끝선 바로 안쪽에 선다.
  float onLight = (1.0 - smoothstep(0.0, 0.5, abs(d + 1.2))) * flatRim;
  col = half4(rimLight) * half(onLight) + col * (1.0 - half(rimLight.a * onLight));
  // 렌즈 바깥 끝의 가는 선. 반사광 바깥에 서서 렌즈가 바 · 페이지와 갈린다. 양 끝 둥근 테에서는 선이 두 배 진하고,
  // 그 안쪽 2 까지 옅은 그늘로 이어진다. 시스템 렌즈의 양 끝이 그렇다.
  float onRim = 1.0 - smoothstep(0.0, 0.45, abs(d + 0.45));
  float endIn = (1.0 - ny) * (1.0 - smoothstep(0.0, 2.0, -d));
  float rimA = onRim * (2.0 - ny) + 0.6 * endIn * (1.0 - onRim);
  col = half4(rimLine) * half(rimA) + col * (1.0 - half(rimLine.a * rimA));
  float inside = 1.0 - smoothstep(-0.5, 0.5, d);
  return mix(shadowed, col, half(inside * appear));
}
`

/** `rgba(r, g, b, a)` 나 `#rrggbb` 를 셰이더 uniform 값(0~1 네 개)으로. */
export function colorToUniform(color: string): number[] {
  const rgba = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+))?\)/.exec(color)
  if (rgba) return [Number(rgba[1]) / 255, Number(rgba[2]) / 255, Number(rgba[3]) / 255, rgba[4] === undefined ? 1 : Number(rgba[4])]
  const hex = /^#([0-9a-f]{6})$/i.exec(color)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]
  }
  return [0, 0, 0, 0]
}

/** 셰이더에 넘기는 premultiplied rgba(0 ~ 1 네 개). */
export function premultiplied(color: string): number[] {
  const [r, g, b, a] = colorToUniform(color)
  return [r * a, g * a, b * a, a]
}

/** 렌즈 안 바 판과 렌즈 테를 그리는 uniform 값. 이름이 셰이더의 uniform 이름이다. */
export interface LensLookUniforms {
  /** 렌즈 안 바 판의 색과, 흐린 렌즈 뒤 그림 위에 얹는 세기. */
  plateTint: number[]
  lensLift: number
  plateLine: number[]
  bandShade: number
  rimLine: number[]
  dropShadow: number
  rimGlow: number
  rimLight: number[]
}

/** 바 색(`bar-colors.ts`)에서 렌즈 안 바 판과 렌즈 테의 uniform 값. */
export function lensLookUniforms(colors: BarColors): LensLookUniforms {
  const { lens } = colors
  return {
    plateTint: [...colorToUniform(colors.bar).slice(0, 3), lens.plateAlpha],
    lensLift: lens.lift,
    plateLine: premultiplied(lens.plateLine),
    bandShade: lens.bandShade,
    rimLine: premultiplied(lens.rimLine),
    dropShadow: lens.dropShadow,
    rimGlow: lens.rimGlow,
    rimLight: premultiplied(lens.rimLight),
  }
}
