import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/util/db';

// PUT /api/commands/[id] - Update a command (admin only)
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    // Check if command exists
    const existingCommand = await prisma.command.findUnique({
      where: { id: params.id }
    });

    if (!existingCommand) {
      return NextResponse.json({ error: 'Command not found' }, { status: 404 });
    }

    // Check if another command with the same name exists (excluding current one)
    const duplicateCommand = await prisma.command.findFirst({
      where: {
        command: command.toLowerCase().trim(),
        id: { not: params.id }
      }
    });

    if (duplicateCommand) {
      return NextResponse.json({ error: 'Command name already exists' }, { status: 409 });
    }

    const updatedCommand = await prisma.command.update({
      where: { id: params.id },
      data: {
        command: command.toLowerCase().trim(),
        message,
        description: description || null,
        isActive: isActive !== false
      }
    });

    return NextResponse.json(updatedCommand);
  } catch (error) {
    console.error('Error updating command:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/commands/[id] - Delete a command (admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    // Check if command exists
    const existingCommand = await prisma.command.findUnique({
      where: { id: params.id }
    });

    if (!existingCommand) {
      return NextResponse.json({ error: 'Command not found' }, { status: 404 });
    }

    await prisma.command.delete({
      where: { id: params.id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting command:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
