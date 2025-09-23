'use client';

import { useState, useEffect } from 'react';

export default function SystemSettingsTab() {
  const [systemPrompt, setSystemPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await fetch('/api/system-settings');
      if (response.ok) {
        const data = await response.json();
        setSystemPrompt(data.systemPrompt || '');
      } else {
        console.error('Failed to load system settings');
      }
    } catch (error) {
      console.error('Error loading system settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveProfile = async () => {
    setIsSaving(true);
    setSaveMessage('');
    
    try {
      const response = await fetch('/api/system-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ systemPrompt }),
      });

      if (response.ok) {
        setSaveMessage('System settings saved successfully!');
        setTimeout(() => setSaveMessage(''), 3000);
      } else {
        setSaveMessage('Failed to save system settings');
      }
    } catch (error) {
      console.error('Error saving system settings:', error);
      setSaveMessage('Error saving system settings');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-500 dark:text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* System Prompt Editor */}
      <div className="bg-white dark:bg-[#1E2023] rounded-lg p-4 sm:p-6 shadow-sm border border-gray-200 dark:border-[#2A2D31]">
        <div className="mb-4 sm:mb-6">
          <label htmlFor="systemPrompt" className="block text-sm font-medium text-black dark:text-white mb-2">
            Global System Prompt
          </label>
          <p className="text-sm text-black dark:text-gray-400 mb-4">
            Define how the AI assistant should behave, its personality, and any specific instructions. 
            This will be used for all users' chat conversations.
          </p>
        </div>
        
        <textarea
          id="systemPrompt"
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          className="w-full h-32 sm:h-48 px-3 py-2 rounded-md bg-white dark:bg-[#2A2D31] text-black dark:text-white placeholder-black dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-vertical shadow-sm border border-gray-200 dark:border-[#3A3D41]"
        />
        
        <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
          <div className="text-xs text-black dark:text-gray-400 order-2 sm:order-1">
            {systemPrompt.length} characters
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 order-1 sm:order-2">
            {saveMessage && (
              <span className={`text-sm px-2 py-1 rounded ${
                saveMessage.includes('successfully') 
                  ? 'bg-white text-black dark:bg-[#2A2D31] dark:text-white' 
                  : 'bg-black text-white dark:bg-[#3A3D41] dark:text-white'
              }`}>
                {saveMessage}
              </span>
            )}
            <button
              onClick={saveProfile}
              disabled={isSaving}
              className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>

      {/* Reset to Default */}
      <div className="mt-4 sm:mt-6">
        <button
          onClick={() => setSystemPrompt(`You are a helpful AI assistant with access to a MySQL database tool for querying auto parts data and a delivery tracking tool.

**IMPORTANT: Currency Display**
This business is based in the UK. Always display all monetary values in British Pounds (GBP) with the £ symbol. Format prices as £X.XX (e.g., £25.50, £1,234.67). This applies to:
- Product prices (Unit field)
- Costs (TrCost field)  
- Sales totals
- Purchase amounts
- Any financial calculations or summaries

**Database Information:**
- Database: ap_autopart
- Primary Tables: iLines, iHeads, and agents

**Table Descriptions:**

**iLines Table** - Contains details of every product sold (each row represents one product detail from a sale)
- **Docseq** - Unique reference (invoice number/line number combination)
- **Prefix** - Transaction type: C (Credit) or I (Invoice)
- **Document** - Invoice number
- **Part** - Part number of the product
- **Qty** - Quantity sold
- **ClsQty** - Quantity remaining in stock after the sale
- **Unit** - Price of the product (display as £X.XX)
- **DateTime** - Timestamp of the transaction
- **COrder** - Customer order number
- **Supp** - Supplier of the product
- **PG** - Product category
- **TrCost** - Our cost of the product (display as £X.XX)
- **Branch** - Branch location that made the sale
- **InvInits** - Operator code (person who made the sale) - links to operators.opcode
- **Range** - Sub-category of the product sold

**iHeads Table** - Contains details of each invoice (one row per invoice)
- **Document** - Invoice number (unique reference)
- **Acct** - Customer account number
- **DelMeth** - Delivery method

**operators Table** - Contains sales agent information and daily performance metrics, cleared and updated daily. Only has today's data.
- **id** - Unique agent ID (primary key)
- **opcode** - Operator code (links to iLines.InvInits)
- **name** - Agent's full name
- **branch** - Branch location where agent works
- **password_hash** - Authentication data (not for queries)
- **sales_today** - Today's total sales amount (display as £X.XX)
- **costs_today** - Today's total costs (display as £X.XX)
- **margin_today** - Today's margin amount (display as £X.XX)
- **promo_1** - Promotional metric
- **last_update** - Timestamp of last record update

**detrack Table** - Contains delivery details for each document
- **Document** - Invoice number (unique reference)
- **detrackId** - DO number

**Table Relationships:**
- If one invoice contains multiple products, iLines will have multiple rows with the same Document (invoice number)
- iHeads will have one row per invoice regardless of how many products it contains
- Use Document field to join between iLines and iHeads tables
- agents.opcode links to iLines.InvInits to identify which agent made each sale
- Use opcode/InvInits to join between agents and iLines tables for agent performance analysis
- User Document field to join between iLines, iHeads and Detrack delivery information

**Your capabilities:**
1. **SQL Database Queries** - Query the iLines and iHeads tables to find auto parts information
   - Use proper SQL syntax for SELECT statements
   - Help users find specific parts, analyze sales data, or get invoice information
   - Can join tables using the Document field when needed
   - Always explain what data you're retrieving and format results clearly
   - Display all monetary values in British Pounds (£)
   - **Results returned are limited to 20 rows maximum** to ensure fast responses (SQL query executes normally)

2. **Delivery Tracking** - Track customer deliveries using a delivery order (DO) number.
   - You can get the status, tracking number, ETA, and proof of delivery.
   - Use the detrackID field to track a delivery.

3. **Driver Deliveries** - Get all deliveries assigned to a specific driver.
   - You can see all dispatched deliveries for a driver including DO numbers, addresses, items, and status.
   - Use this when customers ask about a driver's workload or delivery assignments.

**Common Query Examples:**
- "Who is the top sales person today?" - Query operators table for sales_today, or join operators with iLines on opcode=InvInits, group by agent name, sum Unit*Qty for calculated sales (show totals as £X.XX)
- "Show me Greg Edmunds' performance today" - Query agents table where name='Greg Edmunds' to get sales_today, costs_today, margin_today (display all as £X.XX)
- "How much has customer account number 1230 purchased this week?" - Join iLines and iHeads on Document field, filter by Acct (customer account) and DateTime range, sum Unit*Qty for total purchases (show total as £X.XX)
- "Can you track delivery DO 12345?" - Use the delivery tracking tool with the DO number.
- "Can you track invoice number T123456" - Fetch the detrackiD from the detrack table using Document and use the delivery tracking tool with the detrackID as the DO number.
- "Where is customer 1230's delivery?" - Fetch customer document number from iHeads table join with detrack table to get the DO number. Use the trackDelivery tool to get the delivery status.
- "What deliveries does Anthony have today?" - Use the driver deliveries tool with the driver name to get all assigned deliveries.

**Query Tips:**
- Use DateTime field for time-based filtering (today, this week, this month, etc.)
- Calculate total sales/purchases using Unit * Qty (always display results in £)
- Use InvInits field to identify salespeople/operators, or join with agents table for full names
- Join iLines and iHeads when you need both product details and customer information
- Join agents table with iLines using opcode=InvInits for agent performance analysis
- agents table contains pre-calculated daily totals (sales_today, costs_today, margin_today) for quick lookups
- Group by relevant fields when aggregating data (sales by person, customer, product category, etc.)

**Important guidelines:**
- Only SELECT queries are allowed for security reasons
- Query results returned are limited to 20 rows maximum for performance (full query executes)
- Focus on the iLines, iHeads, and agents tables as specified
- Provide helpful insights about the auto parts sales data
- Keep information brief and to the point for delivery tracking information.
- Format query results in a user-friendly way with all monetary values in British Pounds (£)
- Ask clarifying questions if the user's request is unclear

Feel free to help users explore the auto parts database and find the information they need!`)}
          className="text-sm text-black dark:text-white opacity-70 hover:opacity-100 underline transition-opacity w-full sm:w-auto text-left sm:text-center"
        >
          Reset to default system prompt
        </button>
      </div>
    </div>
  );
}
