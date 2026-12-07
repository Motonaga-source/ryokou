'use client'
// 「🥤 ドリンク」の一覧（ドリンク準備スタッフ向け・閲覧専用）
// 全体の合計 → テーブル別（座っている人）→ 席が決まっていない人（施設別）の順に、1杯目の杯数と 65歳以上の人数を出す

import { useEffect, useState } from 'react'
import {
  UNANSWERED,
  countDrinks,
  countSeniors,
  groupDrinks,
  type DrinkCount,
  type DrinkGroup,
  type DrinksResponse,
} from '@/lib/drinks'

const EMPTY: DrinksResponse = { options: [], persons: [], seating: null }

export default function DrinksBoard() {
  const [data, setData] = useState<DrinksResponse>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/drinks', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('読み込みに失敗しました'))))
      .then(setData)
      .catch(e => setError(e instanceof Error ? e.message : '読み込みに失敗しました'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-10 text-gray-400">読み込み中...</div>
  if (error) return <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-700">{error}</div>
  if (data.persons.length === 0) return <div className="text-center py-10 text-gray-400">このイベントの参加者がまだいません。</div>

  const groups = groupDrinks(data)
  return (
    <div className="space-y-6">
      <TotalCard data={data} />
      {groups.map(g => (
        <div key={g.layoutId ?? 'none'} className="space-y-3">
          {g.layoutName && groups.length > 1 && <h2 className="text-lg font-bold text-gray-800">🪑 {g.layoutName}</h2>}
          {g.tables.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {g.tables.map(t => (
                <GroupCard key={t.key} group={t} options={data.options} table />
              ))}
            </div>
          )}
          {g.unseated.length > 0 && (
            <>
              <h3 className="pt-2 text-base font-bold text-gray-700">
                {g.layoutId === null ? '施設別' : '席が決まっていない人（施設別）'}
                <span className="ml-2 text-sm font-normal text-gray-500">{g.unseated.reduce((n, u) => n + u.members.length, 0)}名</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {g.unseated.map(u => (
                  <GroupCard key={u.key} group={u} options={data.options} />
                ))}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  )
}

function TotalCard({ data }: { data: DrinksResponse }) {
  const counts = countDrinks(data.persons, data.options, true)
  const seniors = countSeniors(data.persons)
  return (
    <div className="rounded-2xl border-2 border-orange-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-lg font-bold text-gray-800">🥤 全体の合計</h2>
        <span className="text-sm text-gray-500">参加 {data.persons.length}名</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {counts.map(c => (
          <DrinkChip key={c.label} c={c} large />
        ))}
        {counts.length === 0 && <span className="text-sm text-gray-400">選択肢がまだありません</span>}
      </div>
      <SeniorLine seniors={seniors} />
    </div>
  )
}

export function SeniorLine({ seniors }: { seniors: ReturnType<typeof countSeniors> }) {
  return (
    <p className="text-sm">
      <SeniorBadge /> <b>65歳以上 {seniors.total}名</b>
      <span className="text-gray-600">（利用者 {seniors.user}名・スタッフ {seniors.staff}名）</span>
    </p>
  )
}

function GroupCard({ group, options, table = false }: { group: DrinkGroup; options: string[]; table?: boolean }) {
  const persons = group.members.map(m => m.person)
  const seniors = countSeniors(persons)
  return (
    <div className="rounded-2xl border-2 border-gray-200 bg-white p-3 shadow-sm space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-bold text-gray-800">
          {table ? '🍽️' : '🏠'} {group.title}
        </h3>
        <span className="shrink-0 text-xs text-gray-500">
          {persons.length}名
          {seniors.total > 0 && <b className="ml-1.5 text-emerald-700">65+ {seniors.total}名</b>}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {countDrinks(persons, options).map(c => (
          <DrinkChip key={c.label} c={c} />
        ))}
      </div>
      <ul className="divide-y divide-gray-100 text-sm">
        {group.members.map(({ person: p, seatIndex }) => (
          <li key={p.id} className="flex items-center gap-2 py-1">
            {seatIndex !== null && <span className="w-6 shrink-0 text-right text-xs text-gray-400">{seatIndex + 1}</span>}
            <span className={`min-w-0 flex-1 truncate ${p.role === 'STAFF' ? 'text-blue-800' : 'text-gray-800'}`}>
              {p.isWheelchair && '♿ '}
              {p.name}
              {p.role === 'STAFF' && <span className="ml-1 text-[10px] text-blue-500">スタッフ</span>}
            </span>
            {p.isSenior && <SeniorBadge />}
            <span className={`shrink-0 text-xs font-semibold ${p.firstDrink ? 'text-orange-800' : 'text-gray-400'}`}>{p.firstDrink ?? UNANSWERED}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function DrinkChip({ c, large = false }: { c: DrinkCount; large?: boolean }) {
  const color =
    c.kind === 'unanswered' ? 'border-gray-300 bg-gray-50 text-gray-500'
      : c.kind === 'other' ? 'border-amber-300 bg-amber-50 text-amber-900'
      : c.count === 0 ? 'border-gray-200 bg-white text-gray-400'
      : 'border-orange-300 bg-orange-50 text-orange-900'
  return (
    <span className={`inline-flex items-baseline gap-1 rounded-lg border ${color} ${large ? 'px-3 py-1.5 text-base' : 'px-2 py-0.5 text-xs'}`}>
      <span className="font-semibold">{c.label}</span>
      <b className={large ? 'text-xl' : 'text-sm'}>{c.count}</b>
      <span className={large ? 'text-xs' : 'text-[10px]'}>{c.kind === 'unanswered' ? '名' : '杯'}</span>
    </span>
  )
}

export function SeniorBadge() {
  return (
    <span title="65歳以上" className="inline-block shrink-0 rounded border border-emerald-500 bg-emerald-50 px-1 text-[10px] font-bold leading-tight text-emerald-800">
      65+
    </span>
  )
}
