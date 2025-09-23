import { NextRequest, NextResponse } from 'next/server';
import { checkTopCustomersNotOrderingToday } from '@/lib/cron-tasks';

export const maxDuration = 300; // 5 minutes max duration for cron jobs

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return new NextResponse('Unauthorized', {
        status: 401,
      });
    }

    console.log('Cron job executed at:', new Date().toISOString());

    // Execute cron task - check top customers and send reminder emails
    const results = await performCronTasks();

    return NextResponse.json({ 
      success: true, 
      message: 'Cron job completed successfully',
      timestamp: new Date().toISOString(),
      results
    });

  } catch (error) {
    console.error('Cron job error:', error);
    return NextResponse.json({ 
      error: 'Cron job failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

async function performCronTasks() {  
  const results = [];
  
  try {
    // Check top customers who haven't ordered today and send reminder emails
    const customerCheckResult = await checkTopCustomersNotOrderingToday();
    results.push({ task: 'checkTopCustomersNotOrderingToday', ...customerCheckResult });
    
    console.log('Cron task completed');
    return results;
    
  } catch (error) {
    console.error('Error in performCronTasks:', error);
    results.push({ 
      task: 'checkTopCustomersNotOrderingToday', 
      success: false, 
      message: 'Failed to check top customers',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    return results;
  }
} 