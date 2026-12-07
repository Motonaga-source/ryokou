import DrinksEditor from '@/components/DrinksEditor'

export default function AdminDrinksPage() {
  return (
    <div className="space-y-5">
      <div className="pt-12 lg:pt-0">
        <h1 className="text-2xl font-bold text-gray-800">🥤 ドリンク (編集)</h1>
        <p className="text-sm text-gray-500 mt-1">
          事前に聞き取った最初の1杯目と、65歳以上かどうかを参加者ごとに入力します。押すとすぐ保存されます。
          値はこのイベントの参加情報に保存し、名簿やほかのイベントには影響しません。対象は「参加」の人です。
        </p>
      </div>
      <DrinksEditor />
    </div>
  )
}
