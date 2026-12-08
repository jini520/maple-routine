import { InsetNote, InsetRow } from '../../../src/components/molecules/InsetRow'
import type { Cards } from '../../card'

export const cards = {
  InsetRow: {
    height: 160,
    render: () => (
      <div className="flex w-[360px] flex-col gap-2 rounded-[28px] bg-panel p-[22px]">
        <InsetRow label="넣으신 키" value="개발 단계" />
        <InsetRow label="필요한 키" value="서비스 단계" valueClassName="font-bold text-accent-ink" />
      </div>
    ),
  },
  InsetNote: {
    height: 150,
    render: () => (
      <div className="w-[360px] rounded-[28px] bg-panel p-[22px]">
        <InsetNote>아직 휴대폰의 기록이 올라오지 않았어요. 휴대폰 앱에서 동기화가 끝났는지 확인해 주세요.</InsetNote>
      </div>
    ),
  },
} satisfies Cards
