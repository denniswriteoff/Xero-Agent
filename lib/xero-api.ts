import { XeroClient } from 'xero-node';
import { getXeroTokens, refreshXeroToken, createXeroClient } from './xero';

/**
 * Creates an authenticated Xero API client for a specific user and tenant
 */
export async function getXeroApiClient(userId: string, tenantId: string): Promise<any | null> {
  try {
    const tokenRecord = await getXeroTokens(userId, tenantId);
    
    if (!tokenRecord || Array.isArray(tokenRecord)) {
      console.error('No Xero token found for user and tenant');
      return null;
    }

    // Check if token is expired and refresh if needed
    if (tokenRecord.accessTokenExpiresAt < new Date()) {
      try {
        await refreshXeroToken(userId, tenantId);
        // Get the refreshed token
        const refreshedToken = await getXeroTokens(userId, tenantId);
        if (!refreshedToken || Array.isArray(refreshedToken)) {
          console.error('Failed to get refreshed token');
          return null;
        }
        tokenRecord.accessToken = refreshedToken.accessToken;
        tokenRecord.refreshToken = refreshedToken.refreshToken;
        tokenRecord.expiresIn = refreshedToken.expiresIn;
        tokenRecord.tokenType = refreshedToken.tokenType;
        tokenRecord.scope = refreshedToken.scope;
      } catch (error) {
        console.error('Failed to refresh token:', error);
        return null;
      }
    }

    const xero = createXeroClient();
    await xero.initialize();

    // Set the token set for the API client
    xero.setTokenSet({
      access_token: tokenRecord.accessToken,
      refresh_token: tokenRecord.refreshToken,
      expires_in: tokenRecord.expiresIn,
      token_type: tokenRecord.tokenType,
      scope: tokenRecord.scope || undefined
    });

    return xero;
  } catch (error) {
    console.error('Error creating Xero API client:', error);
    return null;
  }
}

/**
 * Get organization information
 */
export async function getOrganisation(userId: string, tenantId: string) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getOrganisations(tenantId);
    return response.body.organisations?.[0] || null;
  } catch (error) {
    console.error('Error fetching organisation:', error);
    throw error;
  }
}

/**
 * Get contacts from Xero
 */
export async function getContacts(userId: string, tenantId: string, options?: {
  page?: number;
  where?: string;
  order?: string;
}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getContacts(
      tenantId,
      undefined, // ifModifiedSince
      options?.where,
      options?.order,
      undefined, // IDs
      options?.page,
      undefined, // includeArchived
      undefined, // summaryOnly
      undefined  // searchTerm
    );
    return response.body;
  } catch (error) {
    console.error('Error fetching contacts:', error);
    throw error;
  }
}

/**
 * Get invoices from Xero
 */
export async function getInvoices(userId: string, tenantId: string, options?: {
  page?: number;
  where?: string;
  order?: string;
  statuses?: string[];
}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getInvoices(
      tenantId,
      undefined, // ifModifiedSince
      options?.where,
      options?.order,
      undefined, // IDs
      undefined, // invoiceNumbers
      undefined, // contactIDs
      options?.statuses,
      options?.page,
      undefined, // includeArchived
      undefined, // createdByMyApp
      undefined, // unitdp
      undefined  // summaryOnly
    );
    return response.body;
  } catch (error) {
    console.error('Error fetching invoices:', error);
    throw error;
  }
}

/**
 * Get accounts from Xero
 */
export async function getAccounts(userId: string, tenantId: string, options?: {
  where?: string;
  order?: string;
}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getAccounts(
      tenantId,
      undefined, // ifModifiedSince
      options?.where,
      options?.order
    );
    return response.body;
  } catch (error) {
    console.error('Error fetching accounts:', error);
    throw error;
  }
}

/**
 * Get items from Xero
 */
export async function getItems(userId: string, tenantId: string, options?: {
  where?: string;
  order?: string;
  unitdp?: number;
}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getItems(
      tenantId,
      undefined, // ifModifiedSince
      options?.where,
      options?.order,
      options?.unitdp
    );
    return response.body;
  } catch (error) {
    console.error('Error fetching items:', error);
    throw error;
  }
}

/**
 * Create a contact in Xero
 */
export async function createContact(userId: string, tenantId: string, contactData: any) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.createContacts(tenantId, {
      contacts: [contactData]
    });
    return response.body;
  } catch (error) {
    console.error('Error creating contact:', error);
    throw error;
  }
}

/**
 * Create an invoice in Xero
 */
export async function createInvoice(userId: string, tenantId: string, invoiceData: any) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.createInvoices(tenantId, {
      invoices: [invoiceData]
    }, undefined, 4); // unitdp = 4 for 4 decimal places
    return response.body;
  } catch (error) {
    console.error('Error creating invoice:', error);
    throw error;
  }
}

/**
 * Get bank transactions from Xero
 */
export async function getBankTransactions(userId: string, tenantId: string, options?: {
  page?: number;
  where?: string;
  order?: string;
}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getBankTransactions(
      tenantId,
      undefined, // ifModifiedSince
      options?.where,
      options?.order,
      options?.page,
      undefined, // unitdp
      undefined  // summaryOnly
    );
    return response.body;
  } catch (error) {
    console.error('Error fetching bank transactions:', error);
    throw error;
  }
}

/**
 * Get reports from Xero
 */
export async function getReports(userId: string, tenantId: string, reportName: string, options?: Record<string, any>) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) {
    throw new Error('Failed to create Xero API client');
  }

  try {
    const response = await xero.accountingApi.getReportsList(tenantId);
    // This is a basic implementation - you'd need to implement specific report methods
    // based on the Xero API documentation for the specific reports you need
    return response.body;
  } catch (error) {
    console.error('Error fetching reports:', error);
    throw error;
  }
}

// Credit Notes
export async function getCreditNotes(userId: string, tenantId: string, options: { page?: number; where?: string; order?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getCreditNotes(tenantId, undefined, options.where, options.order);
    return response.body;
  } catch (error) {
    console.error('Error fetching credit notes:', error);
    throw error;
  }
}

// Quotes
export async function getQuotes(userId: string, tenantId: string, options: { page?: number; where?: string; order?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getQuotes(tenantId, undefined, options.where, options.order);
    return response.body;
  } catch (error) {
    console.error('Error fetching quotes:', error);
    throw error;
  }
}

// Tax Rates
export async function getTaxRates(userId: string, tenantId: string, options: { where?: string; order?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getTaxRates(tenantId, options.where, options.order);
    return response.body;
  } catch (error) {
    console.error('Error fetching tax rates:', error);
    throw error;
  }
}

// Payments
export async function getPayments(userId: string, tenantId: string, options: { page?: number; where?: string; order?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getPayments(tenantId, undefined, options.where, options.order);
    return response.body;
  } catch (error) {
    console.error('Error fetching payments:', error);
    throw error;
  }
}

// Contact Groups
export async function getContactGroups(userId: string, tenantId: string, options: { where?: string; order?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getContactGroups(tenantId, options.where, options.order);
    return response.body;
  } catch (error) {
    console.error('Error fetching contact groups:', error);
    throw error;
  }
}

// Reports - Profit and Loss
export async function getProfitAndLossReport(userId: string, tenantId: string, options: { fromDate?: string; toDate?: string; periods?: number; timeframe?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getReportProfitAndLoss(tenantId, options.fromDate, options.toDate, options.periods, options.timeframe);
    return response.body;
  } catch (error) {
    console.error('Error fetching profit and loss report:', error);
    throw error;
  }
}

// Reports - Trial Balance
export async function getTrialBalanceReport(userId: string, tenantId: string, options: { date?: string; paymentsOnly?: boolean } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getReportTrialBalance(tenantId, options.date, options.paymentsOnly);
    return response.body;
  } catch (error) {
    console.error('Error fetching trial balance report:', error);
    throw error;
  }
}

// Reports - Balance Sheet
export async function getBalanceSheetReport(userId: string, tenantId: string, options: { date?: string; periods?: number; timeframe?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getReportBalanceSheet(tenantId, options.date, options.periods, options.timeframe);
    return response.body;
  } catch (error) {
    console.error('Error fetching balance sheet report:', error);
    throw error;
  }
}

// Reports - Aged Receivables by Contact
export async function getAgedReceivablesByContact(userId: string, tenantId: string, contactId: string, options: { date?: string; fromDate?: string; toDate?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getReportAgedReceivablesByContact(tenantId, contactId, options.date, options.fromDate, options.toDate);
    return response.body;
  } catch (error) {
    console.error('Error fetching aged receivables report:', error);
    throw error;
  }
}

// Reports - Aged Payables by Contact
export async function getAgedPayablesByContact(userId: string, tenantId: string, contactId: string, options: { date?: string; fromDate?: string; toDate?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.accountingApi.getReportAgedPayablesByContact(tenantId, contactId, options.date, options.fromDate, options.toDate);
    return response.body;
  } catch (error) {
    console.error('Error fetching aged payables report:', error);
    throw error;
  }
}

// Payroll API functions (Note: These require separate Payroll API access)
export async function getPayrollEmployees(userId: string, tenantId: string, options: { where?: string; order?: string } = {}) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    // Note: This requires Payroll API which may need separate setup
    const response = await xero.payrollAuApi?.getEmployees(tenantId, undefined, options.where, options.order);
    return response?.body;
  } catch (error) {
    console.error('Error fetching payroll employees:', error);
    throw error;
  }
}

export async function getPayrollEmployeeLeave(userId: string, tenantId: string, employeeId: string) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.payrollAuApi?.getEmployeeLeaveRecords(tenantId, employeeId);
    return response?.body;
  } catch (error) {
    console.error('Error fetching payroll employee leave:', error);
    throw error;
  }
}

export async function getPayrollEmployeeLeaveBalances(userId: string, tenantId: string, employeeId: string) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.payrollAuApi?.getEmployeeLeaveBalances(tenantId, employeeId);
    return response?.body;
  } catch (error) {
    console.error('Error fetching payroll employee leave balances:', error);
    throw error;
  }
}

export async function getPayrollLeaveTypes(userId: string, tenantId: string) {
  const xero = await getXeroApiClient(userId, tenantId);
  if (!xero) throw new Error('Xero API client not available');

  try {
    const response = await xero.payrollAuApi?.getLeaveTypes(tenantId);
    return response?.body;
  } catch (error) {
    console.error('Error fetching payroll leave types:', error);
    throw error;
  }
}
