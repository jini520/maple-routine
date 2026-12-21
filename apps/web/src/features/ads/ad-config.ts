/**
 * 빌드할 때 넣는 AdSense 값. 게시자 ID 와 광고 자리마다의 광고 단위 ID 다.
 *
 * 값은 `apps/web/.env.local` 이나 빌드 셸의 환경 변수로 넣는다(`apps/web/.env.example`). 비면 그 자리에 광고가 없고, 게시자 ID 가 비면 어느 자리에도
 * 없다. 틀린 꼴이면 빌드를 멈춘다. 틀린 ID 로 나간 광고는 화면에 아무 표시 없이 수익만 0 이기 때문이다.
 */

/** 광고 자리마다의 광고 단위 ID. `null` 이면 그 자리에 광고가 없다 */
export interface AdSlots {
  readonly top: string | null
  readonly left: string | null
  readonly right: string | null
  /** 폭이 1024 보다 좁은 틀의 본문 끝 */
  readonly end: string | null
}

export interface AdConfig {
  /** 게시자 ID(`ca-pub-` 와 숫자 16자리) */
  readonly client: string | null
  readonly slots: AdSlots
  /** 테스트 광고만 받는가. 개발 서버에서 실제 광고를 누르면 무효 트래픽으로 계정이 정지될 수 있다 */
  readonly test: boolean
}

/** 환경 변수에서 읽은 그대로의 값 */
export interface AdEnv {
  readonly client: string | undefined
  readonly top: string | undefined
  readonly left: string | undefined
  readonly right: string | undefined
  readonly end: string | undefined
}

const CLIENT_FORMAT = /^ca-pub-\d{16}$/
const SLOT_FORMAT = /^\d+$/

function read(value: string | undefined, name: string, format: RegExp): string | null {
  const trimmed = value?.trim() ?? ''
  if (trimmed === '') return null
  if (!format.test(trimmed)) throw new Error(`${name} 의 꼴이 틀렸다: ${trimmed}`)
  return trimmed
}

/**
 * 환경 변수 값을 AdSense 값으로 바꾼다.
 *
 * @param nodeEnv `production` 이 아니면 테스트 광고다
 */
export function adConfigFrom(env: AdEnv, nodeEnv: string | undefined): AdConfig {
  const client = read(env.client, 'NEXT_PUBLIC_ADSENSE_CLIENT', CLIENT_FORMAT)
  const slot = (value: string | undefined, name: string) => (client === null ? null : read(value, name, SLOT_FORMAT))
  return {
    client,
    slots: {
      top: slot(env.top, 'NEXT_PUBLIC_ADSENSE_SLOT_TOP'),
      left: slot(env.left, 'NEXT_PUBLIC_ADSENSE_SLOT_LEFT'),
      right: slot(env.right, 'NEXT_PUBLIC_ADSENSE_SLOT_RIGHT'),
      end: slot(env.end, 'NEXT_PUBLIC_ADSENSE_SLOT_END'),
    },
    test: nodeEnv !== 'production',
  }
}

// Next 는 `process.env.NEXT_PUBLIC_…` 를 이름 그대로 적은 자리만 빌드 값으로 바꾼다. 묶음으로 읽으면 브라우저에서 빈 값이 된다.
export const AD_CONFIG: AdConfig = adConfigFrom(
  {
    client: process.env.NEXT_PUBLIC_ADSENSE_CLIENT,
    top: process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP,
    left: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LEFT,
    right: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RIGHT,
    end: process.env.NEXT_PUBLIC_ADSENSE_SLOT_END,
  },
  process.env.NODE_ENV,
)

/** Google 광고 스크립트의 주소. 내보낸 파일 검사가 허락하는 다른 출처는 이 출처 하나다 */
export function adScriptUrl(client: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`
}

/**
 * 루트의 `ads.txt` 내용. 광고를 사는 쪽이 이 도메인의 광고를 Google 이 팔아도 되는지 확인하는 파일이고, AdSense 는 심사에서 이 파일로
 * 사이트를 확인한다.
 */
export function adsTxt(client: string | null): string {
  const header = '# 메이플 루틴 웹의 광고 판매 권한 선언(ads.txt). 빌드할 때 NEXT_PUBLIC_ADSENSE_CLIENT 로 만든다\n'
  if (client === null) return header
  // f08c47fec0942fa0 은 Google 의 인증 기관 ID 다. 모든 Google 게시자가 같은 값을 쓴다.
  return `${header}google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`
}

/** 광고 단위가 하나라도 있는가. 없으면 광고 스크립트도 싣지 않는다 */
export function hasAdUnits(config: AdConfig): boolean {
  return Object.values(config.slots).some((slot) => slot !== null)
}
