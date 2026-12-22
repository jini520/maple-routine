import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { ReactNode } from 'react'

import { SectionTitle } from '../atoms/SectionTitle'
import { SettingsRow } from '../molecules/SettingsRow'
import { PageTitleRow } from '../organisms/PageTitleRow'

/** 카드 제목 하나와 그 아래 판. 행 사이는 4 다 */
function SettingsSection({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{title}</SectionTitle>
      <div className="flex flex-col gap-1 rounded-[14px] bg-panel p-1.5">{children}</div>
    </section>
  )
}

/**
 * 설정 페이지의 본문. 제목 줄(← · `설정` · 물음표) 아래 592 두 열이다. 왼쪽은 `계정 · 캐릭터 · 보스` · `스케줄`, 오른쪽은 `테마` ·
 * `MVP 등급` · `앱 데이터` 카드다. 앱 설정의 `알림` · `글자 크기` · `하단 탭 순서` 는 앱 기기에만 있는 행이라 두지 않는다. `앱 데이터` 의
 * 맨 위는 `기록 시작일` 이다.
 *
 * 좁은 폭은 한 열이고 앱 설정 화면의 차례(`계정 · 캐릭터 · 보스` · `테마` · `MVP 등급` · `스케줄` · `앱 데이터`)다. 두 열을 쌓기만 하면
 * `스케줄` 이 `테마` 앞에 서서, `스케줄` 카드를 두 곳에 그리고 CSS 의 구간 변형으로 한 곳만 보인다. 읽는 차례가 보이는 차례와 같아야
 * 하고, 구운 HTML 의 첫 그림부터 그 차례여야 한다.
 *
 * @param characterCount 추적 캐릭터 수. 읽기 전이면 `null` 이고 배지를 그리지 않는다. 0개가 아니기 때문이다
 * @param dataStartLabel 지금 기록 시작일의 글자. 연도까지 적는다
 * @example
 * <AppSettingsBody faq={faq} characterCount={6} trackingLabel="자동" themeLabel="라이트" version="0.1.0" dataStartLabel="2025년 2월 27일 (목)" onOpenDataStart={…} onOpenAccounts={…} onOpenCharacters={…} onOpenBosses={…} onOpenTrackingMode={…} onOpenTheme={…} onOpenMvpGrade={…} onOpenAbout={…} />
 */
export function AppSettingsBody({
  faq,
  characterCount,
  trackingLabel,
  themeLabel,
  version,
  dataStartLabel,
  onOpenDataStart,
  onOpenAccounts,
  onOpenCharacters,
  onOpenBosses,
  onOpenTrackingMode,
  onOpenTheme,
  onOpenMvpGrade,
  onOpenAbout,
}: {
  readonly faq: FaqSheetContent | null
  readonly characterCount: number | null
  readonly trackingLabel: string
  readonly themeLabel: string
  readonly version: string
  readonly dataStartLabel: string
  readonly onOpenDataStart: () => void
  readonly onOpenAccounts: () => void
  readonly onOpenCharacters: () => void
  readonly onOpenBosses: () => void
  readonly onOpenTrackingMode: () => void
  readonly onOpenTheme: () => void
  readonly onOpenMvpGrade: () => void
  readonly onOpenAbout: () => void
}) {
  const schedule = (
    <SettingsSection title="스케줄">
      <SettingsRow label="스케줄 관리 방법" kind="chevron" value={trackingLabel} onClick={onOpenTrackingMode} />
    </SettingsSection>
  )
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title="설정" faq={faq} backHref="/settings" />
      <div className="grid grid-cols-2 items-start gap-4 phone:grid-cols-1 phone:gap-6">
        <div className="flex flex-col gap-6">
          <SettingsSection title="계정 · 캐릭터 · 보스">
            <SettingsRow label="계정 관리" kind="chevron" onClick={onOpenAccounts} />
            <SettingsRow
              label="캐릭터 관리"
              kind="chevron"
              value={characterCount === null ? undefined : `${characterCount}개`}
              onClick={onOpenCharacters}
            />
            <SettingsRow label="보스 관리" kind="chevron" onClick={onOpenBosses} />
          </SettingsSection>
          <div className="contents phone:hidden">{schedule}</div>
        </div>
        <div className="flex flex-col gap-6">
          <SettingsSection title="테마">
            <SettingsRow label="테마" kind="chevron" value={themeLabel} onClick={onOpenTheme} />
          </SettingsSection>
          <SettingsSection title="MVP 등급">
            <SettingsRow label="MVP 등급" kind="chevron" onClick={onOpenMvpGrade} />
          </SettingsSection>
          <div className="hidden phone:contents">{schedule}</div>
          <SettingsSection title="앱 데이터">
            <SettingsRow label="기록 시작일" kind="chevron" value={dataStartLabel} onClick={onOpenDataStart} />
            <SettingsRow label="앱 정보 및 계정" kind="chevron" summary={version} onClick={onOpenAbout} />
          </SettingsSection>
        </div>
      </div>
    </div>
  )
}
