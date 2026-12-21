import { APP_STORE_QR_URL, APP_STORE_URL, PLAY_STORE_URL } from '@maple-routine/core/constants/links'
import { ChevronRight } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import type { ReactNode } from 'react'

/** 로그인 단계. 차례가 곧 번호다 */
const SIGN_IN_STEPS = ['넥슨 계정으로 로그인', 'OPEN API 로 기록 연동', '수입 · 지출 자동 정리'] as const

/**
 * 비로그인 홈의 머리. 왼쪽은 소개 글 · 시작 단추 · 로그인 단계 · 스토어 QR 과 배지, 오른쪽은 웹 화면을 기울여 놓은 그림이다.
 *
 * 그림이 글 뒤로 조금 들어가므로 그림을 먼저 그리고 글을 위에 얹는다. 그림과 App Store 배지는 라이트 · 다크가 따로라 `dark:` 로 바꾼다.
 *
 * @example <LandingHero onSignInPress={openSignIn} />
 */
export function LandingHero({ onSignInPress }: { readonly onSignInPress: () => void }) {
  return (
    <section
      aria-label="소개"
      className="relative h-[580px] mid:flex mid:h-auto mid:items-center mid:gap-6 mid:pt-4 phone:flex phone:h-auto phone:flex-col phone:gap-7 phone:pt-6"
    >
      <ThemedImage
        light="/landing/hero-light.webp"
        dark="/landing/hero-dark.webp"
        alt="메이플 루틴 웹의 today · 보스 수입 · 통계 화면"
        className="absolute top-10 left-[466px] h-[470px] w-[734px] mid:static mid:order-last mid:h-auto mid:w-[48%] mid:min-w-0 phone:static phone:order-last phone:h-auto phone:w-full"
      />
      <div className="absolute top-16 left-2 flex w-[514px] flex-col items-start mid:static mid:w-auto mid:min-w-0 mid:flex-1 phone:static phone:w-full">
        <p className="text-base font-bold text-accent-ink">메이플스토리 OPEN API 연동</p>
        <h1 className="mt-3.5 text-3xl font-bold text-text">
          기록은 자동으로,
          <br />
          입력은 간단하게
        </h1>
        {/* 줄은 넓은 폭의 글 판 514 에 맞춰 나눴다. 좁음 · 중간은 폭대로 흘러야 낱말 하나만 다음 줄로 떨어지지 않는다. */}
        <p className="mt-4 text-base break-keep text-text-muted">
          메이플스토리 OPEN API 로 보스 처치와 강화 기록을 불러와{' '}
          <br className="mid:hidden phone:hidden" />
          결정석 수입과 강화 지출을 자동으로 기록해요.
        </p>
        <button
          type="button"
          onClick={onSignInPress}
          className="mt-8 flex items-center gap-[5px] rounded-full bg-accent py-2.5 pr-3.5 pl-[19px] text-base font-bold text-on-accent"
        >
          로그인하고 시작하기
          <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <ol className="mt-[22px] flex items-center gap-[18px] mid:flex-col mid:items-start mid:gap-2.5 phone:flex-col phone:items-start phone:gap-2.5">
          {SIGN_IN_STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-2.5 text-sm font-bold text-text">
              <span className="flex size-5 items-center justify-center rounded-full bg-accent text-11 font-bold text-on-accent">
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <div className="mt-8 flex items-start gap-2.5">
          <StoreDownload store="App Store" url={APP_STORE_URL} qrValue={APP_STORE_QR_URL}>
            <ThemedImage light="/landing/app-store-light.webp" dark="/landing/app-store-dark.webp" alt="" className="h-11 w-[143px]" />
          </StoreDownload>
          <StoreDownload store="Google Play" url={PLAY_STORE_URL} qrValue={PLAY_STORE_URL}>
            <img src="/landing/google-play.webp" alt="" className="h-11 w-[148px]" />
          </StoreDownload>
        </div>
      </div>
    </section>
  )
}

/** QR 가운데 앱 아이콘의 크기. QR 88 의 30% 안이어야 오류 정정 H 가 가린 칸을 메워 읽힌다 */
const QR_ICON_SIZE = 24

/**
 * 스토어 하나의 QR 과 배지. PC 로 보는 사람은 QR 을 휴대폰 카메라로 찍어 받고, 휴대폰으로 보는 사람은 배지를 누른다.
 *
 * QR 은 애플 마케팅 도구의 QR 처럼 오류 정정 H 로 그리고 가운데 칸을 비워 앱 아이콘을 얹는다. 두 스토어가 같은 모양이다. 다크에서도 흰
 * 바탕에 검은 칸이다. 밝기를 뒤집은 QR 은 읽지 못하는 카메라가 있기 때문이다.
 */
function StoreDownload({
  store,
  url,
  qrValue,
  children,
}: {
  readonly store: string
  readonly url: string
  readonly qrValue: string
  readonly children: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      {/* 좁은 폭은 휴대폰이라 자기 화면의 QR 을 찍을 수 없다. */}
      <span className="rounded-[12px] bg-white p-2 phone:hidden">
        <QRCodeSVG
          value={qrValue}
          size={88}
          level="H"
          marginSize={0}
          bgColor="transparent"
          fgColor="#000000"
          imageSettings={{ src: '/landing/qr-app-icon.webp', width: QR_ICON_SIZE, height: QR_ICON_SIZE, excavate: true }}
          role="img"
          aria-label={`${store} QR 코드`}
        />
      </span>
      <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${store} 에서 받기`}>
        {children}
      </a>
    </div>
  )
}

/**
 * 라이트 · 다크 그림 한 쌍. 둘 다 문서에 두고 테마에 맞지 않는 쪽을 숨긴다.
 *
 * 테마는 첫 그림 전에 문서에 걸리므로 구운 HTML 에서 고르면 저장된 테마와 다른 그림이 잠깐 보인다. CSS 로 숨기면 그런 순간이 없다.
 */
function ThemedImage({
  light,
  dark,
  alt,
  className,
}: {
  readonly light: string
  readonly dark: string
  readonly alt: string
  readonly className: string
}) {
  return (
    <>
      <img src={light} alt={alt} className={`${className} dark:hidden`} />
      <img src={dark} alt={alt} className={`${className} hidden dark:block`} />
    </>
  )
}
