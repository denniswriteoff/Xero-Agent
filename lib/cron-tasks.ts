import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';

export interface CronTaskResult {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
  error?: string;
}

interface CustomerData {
  CustomerAccount: string;
  OrderedToday: boolean;
}

interface EmailResult {
  customerAccount: string;
  emailSent: boolean;
  message: string;
}

export async function checkTopCustomersNotOrderingToday(): Promise<CronTaskResult> {
  try {
    console.log('Checking top customers who haven\'t ordered today...');
    
    // Create database connection
    const connection = await mysql.createConnection({
      host: '88.208.224.141',
      port: 3306,
      user: 'pavlo',
      password: '8b2M_7xw0',
      database: 'ap_autopart'
    });

    // Execute the query to get top customers who haven't ordered today
    const query = `
      SELECT
        top30.CustomerAccount,
        CASE
          WHEN today.CustomerAccount IS NULL THEN FALSE
          ELSE TRUE
        END as OrderedToday
      FROM (
        SELECT
          h.Acct as CustomerAccount,
          SUM(l.Unit * l.Qty) as TotalSales30Days
        FROM iLines l
        JOIN iHeads h ON l.Document = h.Document
        WHERE l.DateTime >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        AND l.Prefix = 'I'
        GROUP BY h.Acct
        ORDER BY TotalSales30Days DESC
        LIMIT 20
      ) top30
      LEFT JOIN (
        SELECT DISTINCT h.Acct as CustomerAccount
        FROM iLines l
        JOIN iHeads h ON l.Document = h.Document
        WHERE DATE(l.DateTime) = CURDATE()
        AND l.Prefix = 'I'
      ) today ON top30.CustomerAccount = today.CustomerAccount
      WHERE today.CustomerAccount IS NULL
      ORDER BY top30.TotalSales30Days DESC
    `;

    const [rows] = await connection.execute(query);
    await connection.end();

    const customersNotOrdering = rows as CustomerData[];
    
    console.log(`Found ${customersNotOrdering.length} top customers who haven't ordered today`);

    // Send emails for customers who haven't ordered today
    const emailResults: EmailResult[] = [];
    for (const customer of customersNotOrdering) {
      const emailResult = await sendCustomerReminderEmail(customer.CustomerAccount);
      emailResults.push({
        customerAccount: customer.CustomerAccount,
        emailSent: emailResult.success,
        message: emailResult.message
      });
    }

    return {
      success: true,
      message: `Checked ${customersNotOrdering.length} top customers, sent ${emailResults.filter(r => r.emailSent).length} reminder emails`,
      data: {
        customersChecked: customersNotOrdering.length,
        emailsSent: emailResults.filter(r => r.emailSent).length,
        customerDetails: emailResults
      }
    };

  } catch (error) {
    console.error('Error checking top customers:', error);
    return {
      success: false,
      message: 'Failed to check top customers',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

async function sendCustomerReminderEmail(customerAccount: string): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    // Create transporter using Gmail
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

    // Determine email recipient based on account ID prefix
    const recipientEmail = customerAccount.startsWith('C') 
      ? 'cardiff@autoparts.uk.com' 
      : 'pontypridd@autoparts.uk.com';

    const emailOptions = {
      to: recipientEmail,
      subject: `Customer Reminder: Account ${customerAccount} - No Order Today`,
      html: `
        <h2>Customer Order Reminder</h2>
        <p><strong>Account Number:</strong> ${customerAccount}</p>
        <p><strong>Status:</strong> No order placed today</p>
        <p><strong>Date:</strong> ${new Date().toISOString().split('T')[0]}</p>
        <hr>
        <p>This customer is in the top 20 customers by sales volume over the last 30 days, but hasn't placed an order today.</p>
        <p><em>This is an automated reminder from your sales chat application.</em></p>
      `,
      text: `
        Customer Order Reminder
        
        Account Number: ${customerAccount}
        Status: No order placed today
        Date: ${new Date().toISOString().split('T')[0]}
        Branch: ${customerAccount.startsWith('C') ? 'Cardiff' : 'Pontypridd'}
        
        This customer is in the top 20 customers by sales volume over the last 30 days, but hasn't placed an order today.
        
        This is an automated reminder from your sales chat application.
      `,
    };

    const info = await transporter.sendMail(emailOptions);
    console.log(`Reminder email sent for customer ${customerAccount} to ${recipientEmail}:`, info.messageId);

    return {
      success: true,
      message: `Reminder email sent for customer ${customerAccount} to ${recipientEmail}`,
    };

  } catch (error) {
    console.error(`Failed to send reminder email for customer ${customerAccount}:`, error);
    
    return {
      success: false,
      message: `Failed to send reminder email for customer ${customerAccount}`,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
} 