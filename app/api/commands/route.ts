import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/util/db';

// GET /api/commands - Get all commands (public for suggestions, admin for management)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const url = new URL(request.url);
    const adminView = url.searchParams.get('admin') === 'true';

    // If admin view is requested, check admin permissions
    if (adminView) {
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const currentUser = await prisma.user.findUnique({
        where: { email: session.user?.email! },
        select: { isAdmin: true }
      });

      if (!currentUser?.isAdmin) {
        return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
      }
    }

    // Get commands ordered by usage count (popularity) for suggestions, or all for admin
    const commands = await prisma.command.findMany({
      where: adminView ? {} : { isActive: true },
      orderBy: adminView ? { createdAt: 'desc' } : { usageCount: 'desc' },
      select: {
        id: true,
        command: true,
        message: true,
        description: true,
        usageCount: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    });

    return NextResponse.json(commands);
  } catch (error) {
    console.error('Error fetching commands:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/commands - Create a new command (admin only)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    const currentUser = await prisma.user.findUnique({
      where: { email: session.user?.email! },
      select: { isAdmin: true }
    });

    if (!currentUser?.isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { command, message, description, isActive } = await request.json();

    if (!command || !message) {
      return NextResponse.json({ error: 'Command and message are required' }, { status: 400 });
    }

    // Check if command already exists
    const existingCommand = await prisma.command.findUnique({
      where: { command }
    });

    if (existingCommand) {
      return NextResponse.json({ error: 'Command already exists' }, { status: 409 });
    }

    const newCommand = await prisma.command.create({
      data: {
        command: command.toLowerCase().trim(),
        message,
        description: description || null,
        isActive: isActive !== false // default to true
      }
    });

    return NextResponse.json(newCommand, { status: 201 });
  } catch (error) {
    console.error('Error creating command:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
