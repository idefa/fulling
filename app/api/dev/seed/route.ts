import { NextResponse } from 'next/server'
import { seedDefaultUser } from '@/lib/seed'

export async function GET() {
  const result = await seedDefaultUser()

  if (result.success) {
    return NextResponse.json({
        success: true,
        message: 'Seeded default user and config',
        user: result.user
    })
  } else {
    return NextResponse.json({
        success: false,
        error: result.error
    }, { status: 500 })
  }
}
