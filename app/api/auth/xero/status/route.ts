import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getXeroTokens } from '@/lib/xero';
import { prisma } from '@/util/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const tokens = await getXeroTokens(user.id);
    
    if (!tokens || (Array.isArray(tokens) && tokens.length === 0)) {
      return NextResponse.json({ 
        connected: false, 
        message: 'No Xero connections found' 
      });
    }

    const tokenArray = Array.isArray(tokens) ? tokens : [tokens];
    
    const connections = tokenArray.map(token => ({
      tenantId: token.tenantId,
      connected: true,
      expiresAt: token.accessTokenExpiresAt,
      isExpired: token.accessTokenExpiresAt < new Date(),
      createdAt: token.createdAt,
      scope: token.scope
    }));

    return NextResponse.json({ 
      connected: true,
      connections,
      totalConnections: connections.length
    });
  } catch (error) {
    console.error('Xero status error:', error);
    return NextResponse.json(
      { error: 'Failed to get Xero status' },
      { status: 500 }
    );
  }
}
