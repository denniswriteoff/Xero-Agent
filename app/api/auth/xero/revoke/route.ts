import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { revokeXeroToken } from '@/lib/xero';
import { prisma } from '@/util/db';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { tenantId } = await request.json();
    
    if (!tenantId) {
      return NextResponse.json({ error: 'Tenant ID is required' }, { status: 400 });
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    await revokeXeroToken(user.id, tenantId);

    return NextResponse.json({ 
      success: true, 
      message: 'Xero connection revoked successfully' 
    });
  } catch (error) {
    console.error('Xero revoke error:', error);
    return NextResponse.json(
      { error: 'Failed to revoke Xero token' },
      { status: 500 }
    );
  }
}
