/** 기능 칸 하나. 설명은 줄마다 하나이고, 줄은 여기서만 바뀐다 */
interface Feature {
  readonly image: string
  readonly label: string
  /** 작은 이름의 색. 지출을 다루는 칸만 앱의 지출 색과 같은 파랑이다 */
  readonly labelClass: string
  readonly headline: string
  readonly description: readonly [string, string]
}

const FEATURES: readonly Feature[] = [
  {
    image: '/landing/feature-crystal.webp',
    label: '자동 기록 · 결정석 수입',
    labelClass: 'text-accent-ink',
    headline: '보스 처치만으로 쌓이는 결정석 수입',
    description: ['인게임 스케줄러에서 처치한 보스를 불러와', '결정석 금액을 자동으로 기록해요.'],
  },
  {
    image: '/landing/feature-enhance.webp',
    label: '자동 기록 · 강화 지출',
    labelClass: 'text-fall',
    headline: '스타포스 · 큐브 비용까지 자동 기록',
    description: ['스타포스 · 큐브 · 잠재능력 재설정 기록을', '불러와 캐릭터별 강화 지출로 정리해요.'],
  },
  {
    image: '/landing/feature-party.webp',
    label: '파티 스케줄',
    labelClass: 'text-accent-ink',
    headline: '고정 파티 일정, 주간 시간표로 한눈에',
    description: ['매주 반복되는 파티와 한 번뿐인 파티를', '캐릭터 · 보스별로 등록해요.'],
  },
]

/**
 * 비로그인 홈의 기능 셋. 칸마다 그림 · 작은 이름 · 제목 · 설명 두 줄이다.
 *
 * @example <LandingFeatures />
 */
export function LandingFeatures() {
  return (
    <section aria-label="기능" className="grid grid-cols-3 gap-[26px] mid:grid-cols-1 mid:gap-6 phone:grid-cols-1 phone:gap-8">
      {FEATURES.map((feature) => (
        <div key={feature.label} className="flex min-w-0 flex-col mid:flex-row mid:items-center mid:gap-6">
          <img src={feature.image} alt="" className="h-[164px] w-full rounded-[20px] object-cover mid:w-[240px] mid:shrink-0" />
          <div className="flex min-w-0 flex-col">
            <p className={`mt-5 text-xs font-bold mid:mt-0 ${feature.labelClass}`}>{feature.label}</p>
            <h2 className="mt-1.5 text-lg font-bold text-text">{feature.headline}</h2>
            <p className="mt-2 text-sm text-text-muted">
              {feature.description[0]}
              <br />
              {feature.description[1]}
            </p>
          </div>
        </div>
      ))}
    </section>
  )
}
