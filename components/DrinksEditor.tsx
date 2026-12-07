'use client'
// 「🥤 ドリンク」の入力（管理画面）: 選択肢の設定と、参加者ごとの最初の1杯目・65歳以上
// 値はすべてこのイベントの参加情報に保存する（名簿・ほかのイベントには影響しない）

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import FishNGBadge from '@/components/FishNGBadge'
import { DrinkChip, SeniorLine } from '@/components/DrinksBoard'
import { useCurrentEvent } from '@/lib/useCurrentEvent'
import {
  MAX_DRINK_LENGTH,
  OTHER_DRINK,
  countDrinks,
  countSeniors,
  type DrinkPerson,
  type DrinksResponse,
} from '@/lib/drinks'

const EMPTY: DrinksResponse = { options: [], persons: [], seating: null }
const ROLES = [
  { key: 'ALL', label: '全員' },
  { key: 'USER', label: '🧑 利用者' },
  { key: 'STAFF', label: '👨‍💼 スタッフ' },
] as const

async function loadDrinks(): Promise<DrinksResponse | null> {
  try {
    const res = await fetch('/api/drinks', { cache: 'no-store' })
    return res.ok ? res.json() : null
  } catch {
    return null
  }
}

async function put(url: string, body: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (res.ok) return null
    return (await res.json().catch(() => null))?.error ?? '保存に失敗しました'
  } catch {
    return '保存に失敗しました（通信エラー）'
  }
}

export default function DrinksEditor() {
  const { readOnly } = useCurrentEvent()
  const [data, setData] = useState<DrinksResponse>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [role, setRole] = useState<(typeof ROLES)[number]['key']>('ALL')
  const [facility, setFacility] = useState('全て')
  const [onlyUnanswered, setOnlyUnanswered] = useState(false)
  const [search, setSearch] = useState('')

  const reload = async () => {
    const next = await loadDrinks()
    if (next) setData(next)
    else setError('読み込みに失敗しました')
  }
  useEffect(() => {
    loadDrinks()
      .then(next => (next ? setData(next) : setError('読み込みに失敗しました')))
      .finally(() => setLoading(false))
  }, [])

  const facilities = useMemo(() => ['全て', ...new Set(data.persons.map(p => p.facility).filter((f): f is string => !!f))], [data.persons])
  const visible = data.persons
    .filter(p => role === 'ALL' || (role === 'STAFF' ? p.role === 'STAFF' : p.role !== 'STAFF'))
    .filter(p => facility === '全て' || p.facility === facility)
    .filter(p => !onlyUnanswered || p.firstDrink === null)
    .filter(p => !search.trim() || p.name.replace(/[\s　]/g, '').includes(search.replace(/[\s　]/g, '')))
    .sort((a, b) => (a.role === 'STAFF' ? 1 : 0) - (b.role === 'STAFF' ? 1 : 0) || (a.facility ?? '').localeCompare(b.facility ?? '', 'ja') || a.name.localeCompare(b.name, 'ja'))

  // 1人分を保存（画面を先に変え、失敗したら読み直す）
  const savePerson = async (id: number, patch: Partial<Pick<DrinkPerson, 'firstDrink' | 'isSenior'>>) => {
    if (readOnly) return
    setData(prev => ({ ...prev, persons: prev.persons.map(p => (p.id === id ? { ...p, ...patch } : p)) }))
    const err = await put(`/api/drinks/${id}`, patch)
    setError(err)
    if (err) await reload()
  }

  const saveOptions = async (options: string[]) => {
    if (readOnly) return false
    const err = await put('/api/drinks/options', { options })
    setError(err)
    await reload()
    return !err
  }

  if (loading) return <div className="text-center py-10 text-gray-400">読み込み中...</div>

  const answered = data.persons.filter(p => p.firstDrink !== null).length
  return (
    <div className="space-y-4">
      {error && <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">⚠️ {error}</div>}
      {readOnly && <div className="rounded-xl border-2 border-gray-300 bg-gray-50 px-4 py-2 text-sm text-gray-700">終了したイベントのため閲覧のみです。</div>}

      <OptionsEditor options={data.options} persons={data.persons} disabled={readOnly} onSave={saveOptions} />

      {/* 集計 */}
      <div className="rounded-2xl border-2 border-gray-200 bg-white p-4 shadow-sm space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="font-bold text-gray-800">集計</h2>
          <span className="text-sm text-gray-600">
            回答済み <b>{answered}</b>/{data.persons.length}名
            {answered < data.persons.length && <b className="ml-2 text-amber-700">未回答 {data.persons.length - answered}名</b>}
          </span>
          <Link href="/drinks" className="ml-auto text-sm text-blue-600 underline">準備スタッフ向けの一覧（テーブル別）を見る →</Link>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {countDrinks(data.persons, data.options, true).map(c => (
            <DrinkChip key={c.label} c={c} />
          ))}
        </div>
        <SeniorLine seniors={countSeniors(data.persons)} />
      </div>

      {/* 絞り込み */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-xl border-2 border-gray-200 text-sm">
          {ROLES.map(r => (
            <button key={r.key} onClick={() => setRole(r.key)} className={`px-3 py-1.5 font-semibold ${role === r.key ? 'bg-orange-500 text-white' : 'bg-white text-gray-600'}`}>
              {r.label}
            </button>
          ))}
        </div>
        <select value={facility} onChange={e => setFacility(e.target.value)} className="rounded-xl border-2 border-gray-200 bg-white px-2 py-1.5 text-sm">
          {facilities.map(f => (
            <option key={f} value={f}>{f === '全て' ? '施設: 全て' : f}</option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 rounded-xl border-2 border-gray-200 bg-white px-3 py-1.5 text-sm">
          <input type="checkbox" checked={onlyUnanswered} onChange={e => setOnlyUnanswered(e.target.checked)} />
          未回答だけ
        </label>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="名前で探す" className="w-36 rounded-xl border-2 border-gray-200 px-3 py-1.5 text-sm" />
        <span className="text-sm text-gray-500">{visible.length}名を表示</span>
      </div>

      {data.persons.length === 0 ? (
        <p className="py-10 text-center text-gray-400">
          このイベントに「参加」の人がいません。<Link href="/admin/participation" className="text-blue-600 underline">参加者の登録</Link>で参加を付けてください。
        </p>
      ) : (
        <div className="space-y-2">
          {visible.map(p => (
            <PersonRow key={p.id} person={p} options={data.options} disabled={readOnly} onSave={patch => savePerson(p.id, patch)} />
          ))}
        </div>
      )}
    </div>
  )
}

// ===== 選択肢の設定 =====
function OptionsEditor({ options, persons, disabled, onSave }: {
  options: string[]
  persons: DrinkPerson[]
  disabled: boolean
  onSave: (options: string[]) => Promise<boolean>
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (next: string[]) => {
    setBusy(true)
    const ok = await onSave(next)
    setBusy(false)
    return ok
  }
  const add = async () => {
    const v = text.trim()
    if (!v || options.includes(v)) return setText('')
    if (await run([...options, v])) setText('')
  }
  const remove = (o: string) => {
    const n = persons.filter(p => p.firstDrink === o).length
    if (n > 0 && !confirm(`「${o}」を選んでいる人が ${n}名 います。選択肢から外しても回答は消えず、「${OTHER_DRINK}」の飲み物として残ります。外しますか？`)) return
    run(options.filter(x => x !== o))
  }
  const move = (i: number, d: -1 | 1) => {
    const next = [...options]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    run(next)
  }
  return (
    <div className="rounded-2xl border-2 border-orange-200 bg-white p-4 shadow-sm space-y-2">
      <h2 className="font-bold text-gray-800">1杯目の選択肢</h2>
      <p className="text-xs text-gray-500">
        お店のメニューに合わせて登録します（この順で表示・集計します）。選択肢にない飲み物は、各人の「{OTHER_DRINK}」から自由に入力できます。
      </p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o, i) => (
          <span key={o} className="inline-flex items-center gap-0.5 rounded-lg border border-orange-300 bg-orange-50 pl-2 text-sm font-semibold text-orange-900">
            {o}
            <button onClick={() => move(i, -1)} disabled={disabled || busy || i === 0} className="px-1 text-orange-600 disabled:opacity-20" title="前へ">◀</button>
            <button onClick={() => move(i, 1)} disabled={disabled || busy || i === options.length - 1} className="px-1 text-orange-600 disabled:opacity-20" title="後ろへ">▶</button>
            <button onClick={() => remove(o)} disabled={disabled || busy} className="px-1.5 text-red-500 disabled:opacity-30" title="外す">✕</button>
          </span>
        ))}
        {options.length === 0 && <span className="text-sm text-gray-400">まだありません（例: ビール、ウーロン茶、コーラ、オレンジジュース）</span>}
      </div>
      <form
        onSubmit={e => {
          e.preventDefault()
          add()
        }}
        className="flex gap-2"
      >
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          maxLength={MAX_DRINK_LENGTH}
          disabled={disabled}
          placeholder="飲み物の名前"
          className="w-48 rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
        />
        <button type="submit" disabled={disabled || busy || !text.trim()} className="rounded-lg bg-orange-500 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40">
          ＋ 追加
        </button>
      </form>
    </div>
  )
}

// ===== 1人分の行 =====
function PersonRow({ person: p, options, disabled, onSave }: {
  person: DrinkPerson
  options: string[]
  disabled: boolean
  onSave: (patch: Partial<Pick<DrinkPerson, 'firstDrink' | 'isSenior'>>) => void
}) {
  const isOther = p.firstDrink !== null && !options.includes(p.firstDrink)
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherText, setOtherText] = useState(isOther ? p.firstDrink ?? '' : '')
  const btn = (on: boolean) =>
    `rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:cursor-not-allowed ${on ? 'border-orange-500 bg-orange-500 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-orange-50'}`
  const saveOther = () => {
    const v = otherText.trim()
    if (v && v !== p.firstDrink) onSave({ firstDrink: v })
    setOtherOpen(false)
  }
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 p-2.5 shadow-sm ${p.isWheelchair ? 'border-pink-200 bg-pink-50' : p.role === 'STAFF' ? 'border-blue-100 bg-blue-50/40' : 'border-gray-200 bg-white'}`}>
      <div className="min-w-0 w-full sm:w-52">
        <div className="flex items-center gap-1">
          <span className="truncate font-semibold text-gray-800">
            {p.isWheelchair && '♿️ '}
            {p.name}
          </span>
          {p.isFishNG && <FishNGBadge />}
        </div>
        <div className="text-[11px] text-gray-500">{p.role === 'STAFF' ? 'スタッフ' : p.facility ?? '利用者'}</div>
      </div>

      {/* 65歳以上（トグル） */}
      <button
        role="switch"
        aria-checked={p.isSenior}
        onClick={() => onSave({ isSenior: !p.isSenior })}
        disabled={disabled}
        className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold disabled:cursor-not-allowed ${p.isSenior ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-gray-300 bg-white text-gray-500'}`}
        title="65歳以上（イベントごとに設定）"
      >
        <span className={`relative inline-block h-4 w-7 rounded-full transition-colors ${p.isSenior ? 'bg-emerald-500' : 'bg-gray-300'}`}>
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${p.isSenior ? 'left-3.5' : 'left-0.5'}`} />
        </span>
        65歳以上
      </button>

      {/* 1杯目 */}
      <div className="flex flex-1 flex-wrap items-center gap-1.5">
        {options.map(o => (
          <button key={o} onClick={() => p.firstDrink !== o && onSave({ firstDrink: o })} disabled={disabled} aria-pressed={p.firstDrink === o} className={btn(p.firstDrink === o)}>
            {o}
          </button>
        ))}
        {otherOpen ? (
          <span className="inline-flex items-center gap-1">
            <input
              autoFocus
              value={otherText}
              maxLength={MAX_DRINK_LENGTH}
              onChange={e => setOtherText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') saveOther()
                if (e.key === 'Escape') setOtherOpen(false)
              }}
              placeholder="飲み物の名前"
              className="w-32 rounded-lg border border-orange-400 px-2 py-1 text-xs"
            />
            <button onClick={saveOther} className="rounded-lg bg-orange-500 px-2 py-1 text-xs font-semibold text-white">決定</button>
            <button onClick={() => setOtherOpen(false)} className="rounded-lg bg-gray-100 px-2 py-1 text-xs text-gray-600">取消</button>
          </span>
        ) : (
          <button
            onClick={() => {
              setOtherText(isOther ? p.firstDrink ?? '' : '')
              setOtherOpen(true)
            }}
            disabled={disabled}
            aria-pressed={isOther}
            className={btn(isOther)}
          >
            {isOther ? `${OTHER_DRINK}: ${p.firstDrink}` : `${OTHER_DRINK}…`}
          </button>
        )}
        {p.firstDrink !== null ? (
          <button onClick={() => onSave({ firstDrink: null })} disabled={disabled} className="px-1.5 text-xs text-gray-400 underline disabled:no-underline" title="未回答に戻す">
            クリア
          </button>
        ) : (
          <span className="text-xs font-semibold text-amber-700">未回答</span>
        )}
      </div>
    </div>
  )
}
