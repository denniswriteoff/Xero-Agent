import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/util/db';

// POST /api/commands/use - Increment usage count for a command
export async function POST(request: NextRequest) {
  try {
    const { command } = await request.json();

    if (!command) {
      return NextResponse.json({ error: 'Command is required' }, { status: 400 });
    }

    // Find and increment usage count for the command
    const updatedCommand = await prisma.command.updateMany({
      where: { 
        command: command.toLowerCase().trim(),
        isActive: true
      },
      data: {
        usageCount: { increment: 1 }
      }
    });

    if (updatedCommand.count === 0) {
      return NextResponse.json({ error: 'Command not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating command usage:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
