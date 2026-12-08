import { IconBadge } from '../../../src/components/atoms/IconBadge'
import { BackpackIcon, KakaoTalkIcon, MapleLeaf, ProfitIcon, QuestionMarkGlyph } from '../../../src/components/atoms/icons'
import type { Cards } from '../../card'

export const cards = {
  MapleLeaf: {
    height: 100,
    render: () => (
      <div className="flex items-center gap-4">
        <MapleLeaf size={24} className="text-accent" />
        <MapleLeaf size={28} className="text-accent" />
        <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent">
          <MapleLeaf size={30} />
        </span>
      </div>
    ),
  },
  BackpackIcon: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-4">
        <BackpackIcon size={20} className="text-text" />
        <BackpackIcon size={22} className="text-text-muted" />
        <BackpackIcon size={22} className="text-accent-ink" />
      </div>
    ),
  },
  ProfitIcon: {
    height: 90,
    render: () => (
      <div className="flex items-center gap-4">
        <span className="text-rise">
          <ProfitIcon size={16} />
        </span>
        <span className="text-text">
          <ProfitIcon size={24} />
        </span>
        <IconBadge icon={ProfitIcon} tone="accent" size={48} />
      </div>
    ),
  },
  KakaoTalkIcon: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-4">
        <KakaoTalkIcon size={16} />
        <KakaoTalkIcon size={32} />
      </div>
    ),
  },
  QuestionMarkGlyph: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-4">
        <span className="flex size-4 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
          <QuestionMarkGlyph size={8} />
        </span>
        <QuestionMarkGlyph size={12} className="text-text" />
      </div>
    ),
  },
} satisfies Cards
