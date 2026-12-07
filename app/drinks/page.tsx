import DrinksBoard from '@/components/DrinksBoard'

export default function DrinksPage() {
  return (
    <div className="space-y-5">
      <div className="pt-12 lg:pt-0">
        <h1 className="text-2xl font-bold text-gray-800">🥤 ドリンク（最初の1杯目）</h1>
        <p className="text-sm text-gray-500 mt-1">
          ドリンク準備用の一覧です（閲覧専用）。テーブルごとに1杯目の杯数と 65歳以上の人数を出します。席が決まっていない人は施設ごとにまとめています。
        </p>
      </div>
      <DrinksBoard />
    </div>
  )
}
