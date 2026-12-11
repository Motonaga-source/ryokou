'use client'

import { useState } from 'react'
import Link from 'next/link'

// ログイン後に開くページ（?next= の管理画面。外部の URL やログイン画面自身は使わない）
function nextPath() {
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  return next.startsWith('/admin') && !next.startsWith('/admin/login') && !next.startsWith('//') ? next : '/admin'
}

export default function LoginPage() {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password }),
      })
      if (res.ok) {
        // ページを読み込み直して管理画面を開く。
        // ページ内の移動（router.push）だと、ログイン前に覚えた「/admin → ログイン画面」の転送が使われてしまい、
        // ログイン画面に戻って「ログイン中...」のまま止まることがあった（一般画面の「管理画面へ（編集）」から来たとき）
        window.location.assign(nextPath())
        return
      }
      const data = await res.json().catch(() => null)
      setError(data?.error || `ログインに失敗しました（${res.status}）。もう一度お試しください`)
    } catch {
      setError('通信に失敗しました。電波の良い所でもう一度お試しください')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">🔐</div>
          <h1 className="text-2xl font-bold text-gray-800">管理画面ログイン</h1>
          <p className="text-sm text-gray-500 mt-2">スタッフとしてログインしてください</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4 border border-red-200">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              スタッフ氏名
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例: 杉野　恵"
              className="w-full border border-gray-300 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              パスワード
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="初期パスワード: 1234"
              className="w-full border border-gray-300 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 font-bold transition-colors disabled:opacity-50 mt-4"
          >
            {loading ? 'ログイン中...' : 'ログイン'}
          </button>
        </form>
        <div className="mt-6 text-center">
          <Link href="/" className="text-sm text-indigo-600 hover:underline">
            ← 閲覧専用画面に戻る
          </Link>
        </div>
      </div>
    </div>
  )
}
