import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { resolveTripId } from '@/lib/event'
import { parseFirstDrink } from '@/lib/drinks'
import { badRequest, notFound, requireAdmin } from '@/lib/admin-api'

// PUT /api/drinks/:personId  このイベントでの1杯目・65歳以上を保存（管理者のみ）
// body: { firstDrink?: string | null（空・null で未回答に戻す）, isSenior?: boolean }
export async function PUT(request: Request, { params }: { params: Promise<{ personId: string }> }) {
  const denied = await requireAdmin()
  if (denied) return denied

  const body = await request.json()
  const firstDrink = parseFirstDrink(body.firstDrink)
  if (firstDrink && typeof firstDrink === 'object') return badRequest(firstDrink.error)
  if (body.isSenior !== undefined && typeof body.isSenior !== 'boolean') return badRequest('65歳以上の値が不正です')
  if (firstDrink === undefined && body.isSenior === undefined) return badRequest('firstDrink か isSenior を指定してください')

  const { personId } = await params
  const tripId = await resolveTripId(request)
  const { count } = await prisma.tripParticipation.updateMany({
    where: { tripId, personId: parseInt(personId), status: '参加' },
    data: { firstDrink, isSenior: body.isSenior },
  })
  if (count === 0) return notFound('このイベントの参加者')
  return NextResponse.json({ success: true })
}
