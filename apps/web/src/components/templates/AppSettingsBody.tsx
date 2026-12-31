import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { Calendar, CircleUserRound, Crown, Info, ListChecks, Palette, Swords, Users } from 'lucide-react'
import type { ReactNode } from 'react'

import { SettingsCard } from '../molecules/SettingsCard'
import { PageTitleRow } from '../organisms/PageTitleRow'

/** 묶음 하나. 왼쪽에 제목, 오른쪽에 한 줄에 셋인 카드다. 중간 폭은 제목이 카드 위로 올라가고, 좁은 폭은 카드도 한 열로 쌓는다 */
function SettingsGroup({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="grid grid-cols-[188px_1fr] items-center gap-4 mid:grid-cols-1 mid:gap-2 phone:grid-cols-1 phone:gap-2">
      <h2 className="text-sm font-bold text-text">{title}</h2>
      <div className="grid grid-cols-3 gap-3 mid:gap-2 phone:grid-cols-1 phone:gap-1.5">{children}</div>
    </section>
  )
}

/**
 * 설정 페이지의 본문. 제목 줄(← · `설정` · 물음표) 아래에 묶음 셋이 한 줄씩이다. 차례는 앱 설정 화면의 차례에서 앱 기기에만 있는 `알림` ·
 * `글자 크기` · `하단 탭 순서` 를 뺀 것이고, 모든 폭에서 같다.
 *
 * @param characterCount 추적 캐릭터 수. 읽기 전이면 `null` 이고 값을 적지 않는다. 0개가 아니기 때문이다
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
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title="설정" faq={faq} backHref="/settings" />
      <div className="flex flex-col gap-3 mid:gap-5 phone:gap-6">
        <SettingsGroup title="계정 · 캐릭터 · 보스">
          <SettingsCard icon={CircleUserRound} label="계정 관리" onClick={onOpenAccounts} />
          <SettingsCard
            icon={Users}
            label="캐릭터 관리"
            value={characterCount === null ? undefined : `${characterCount}개`}
            onClick={onOpenCharacters}
          />
          <SettingsCard icon={Swords} label="보스 관리" onClick={onOpenBosses} />
        </SettingsGroup>
        <SettingsGroup title="테마 · MVP 등급 · 스케줄">
          <SettingsCard icon={Palette} label="테마" value={themeLabel} onClick={onOpenTheme} />
          <SettingsCard icon={Crown} label="MVP 등급" onClick={onOpenMvpGrade} />
          <SettingsCard icon={ListChecks} label="스케줄 관리 방법" value={trackingLabel} onClick={onOpenTrackingMode} />
        </SettingsGroup>
        <SettingsGroup title="앱 데이터">
          <SettingsCard icon={Calendar} label="기록 시작일" value={dataStartLabel} onClick={onOpenDataStart} />
          <SettingsCard icon={Info} label="앱 정보 및 계정" value={version} onClick={onOpenAbout} />
        </SettingsGroup>
      </div>
    </div>
  )
}
