'use client'

import { AlertTriangle, type LucideIcon } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'

import { IconBadge, type IconBadgeTone } from '../atoms/IconBadge'

/**
 * 판 하나의 안내. 아이콘 원 · 제목 · 설명이 가로로 서고 오른쪽에 할 일이 선다
 *
 * @example <NoticeRow icon={Leaf} tone="accent" title="추적 중인 캐릭터가 없습니다" description={text} action={link} />
 */
export function NoticeRow({
  icon,
  tone,
  title,
  description,
  action,
}: {
  readonly icon: LucideIcon | ComponentType<{ size?: number | string; strokeWidth?: number | string }>
  readonly tone: IconBadgeTone
  readonly title: string
  /** 제목 아래 흐린 한 줄. 제목이 할 말을 다 하면 주지 않는다 */
  readonly description?: string
  readonly action?: ReactNode
}) {
  return (
    <div role={tone === 'rise' ? 'alert' : undefined} className="flex items-center gap-[13px] rounded-[24px] bg-panel p-[22px]">
      <IconBadge icon={icon} tone={tone} size={48} />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-sm font-bold text-text">{title}</p>
        {description === undefined ? null : <p className="text-xs text-text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

/**
 * 페이지의 기록을 받지 못했을 때의 안내. 보스 수입 · 가계부 · 통계 · 거래 내역의 본문에 선다
 *
 * @example <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={records.retry} />
 */
export function FailedNotice({ title, onRetry }: { readonly title: string; readonly onRetry: () => void }) {
  return (
    <NoticeRow
      icon={AlertTriangle}
      tone="rise"
      title={title}
      description="네트워크 상태를 확인해주세요"
      action={
        <button type="button" onClick={onRetry} className="flex h-9 shrink-0 items-center rounded-full bg-accent px-3.5 text-sm font-semibold text-on-accent">
          다시 시도
        </button>
      }
    />
  )
}
