'use client';

import { Building2, Users, FileText, Landmark, Package, CreditCard } from "lucide-react";

type TypedPartProps = {
  state: 'input-streaming' | 'input-available' | 'output-available';
  input?: any;
  role?: string;
  id?: string | number;
  idx?: number;
  toolName?: string;
};

type ResultPartProps = {
  output: unknown;
  role?: string;
  id?: string | number;
  idx?: number;
  toolName?: string;
};

const toolIcons: Record<string, React.ComponentType<any>> = {
  getXeroOrganisation: Building2,
  getXeroContacts: Users,
  getXeroInvoices: FileText,
  getXeroAccounts: Landmark,
  getXeroItems: Package,
  getXeroBankTransactions: CreditCard
};

const toolLabels: Record<string, string> = {
  getXeroOrganisation: 'organization',
  getXeroContacts: 'contacts',
  getXeroInvoices: 'invoices',
  getXeroAccounts: 'accounts',
  getXeroItems: 'items',
  getXeroBankTransactions: 'bank transactions'
};

export function XeroTypedPart({ state, input, toolName }: TypedPartProps) {
  const Icon = toolIcons[toolName || ''] || Building2;
  const label = toolLabels[toolName || ''] || 'data';
  
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="animate-spin">
        <Icon className="size-4 text-blue-500 dark:text-blue-400" />
      </div>
      <span className="text-gray-600 dark:text-gray-400 text-sm">
        fetching Xero {label}...
      </span>
    </div>
  );
}

export function XeroResultPart({ output, toolName }: ResultPartProps) {
  // Parse the result if it's a string
  const parsedResult = typeof output === "string" ? JSON.parse(output) : output;
  const Icon = toolIcons[toolName || ''] || Building2;
  const label = toolLabels[toolName || ''] || 'data';
  
  // Show static completion state
  if (parsedResult.success) {
    let resultCount = 0;
    let resultText = '';
    
    // Different result counting based on tool type
    if (toolName === 'getXeroOrganisation') {
      resultCount = 1;
      resultText = 'organization details';
    } else if (toolName === 'getXeroContacts') {
      resultCount = parsedResult.contactsShown || 0;
      resultText = `contact${resultCount !== 1 ? 's' : ''}`;
    } else if (toolName === 'getXeroInvoices') {
      resultCount = parsedResult.invoicesShown || 0;
      resultText = `invoice${resultCount !== 1 ? 's' : ''}`;
    } else if (toolName === 'getXeroAccounts') {
      resultCount = parsedResult.accountsShown || 0;
      resultText = `account${resultCount !== 1 ? 's' : ''}`;
    } else if (toolName === 'getXeroItems') {
      resultCount = parsedResult.itemsShown || 0;
      resultText = `item${resultCount !== 1 ? 's' : ''}`;
    } else if (toolName === 'getXeroBankTransactions') {
      resultCount = parsedResult.transactionsShown || 0;
      resultText = `transaction${resultCount !== 1 ? 's' : ''}`;
    } else {
      resultCount = 1;
      resultText = 'result';
    }
    
    return (
      <div className="flex items-center gap-2 py-2">
        <Icon className="size-4 text-blue-600 dark:text-blue-400" />
        <span className="text-gray-600 dark:text-gray-400 text-sm">
          retrieved {resultCount} {resultText} from Xero
        </span>
      </div>
    );
  } else {
    // Handle error case
    return (
      <div className="flex items-center gap-2 py-2">
        <Icon className="size-4 text-red-500 dark:text-red-400" />
        <span className="text-gray-600 dark:text-gray-400 text-sm">
          Xero {label} fetch failed
        </span>
      </div>
    );
  }
}

// Specific tool components
export function XeroOrganisationTypedPart(props: TypedPartProps) {
  return <XeroTypedPart {...props} toolName="getXeroOrganisation" />;
}

export function XeroOrganisationResultPart(props: ResultPartProps) {
  return <XeroResultPart {...props} toolName="getXeroOrganisation" />;
}

export function XeroContactsTypedPart(props: TypedPartProps) {
  return <XeroTypedPart {...props} toolName="getXeroContacts" />;
}

export function XeroContactsResultPart(props: ResultPartProps) {
  return <XeroResultPart {...props} toolName="getXeroContacts" />;
}

export function XeroInvoicesTypedPart(props: TypedPartProps) {
  return <XeroTypedPart {...props} toolName="getXeroInvoices" />;
}

export function XeroInvoicesResultPart(props: ResultPartProps) {
  return <XeroResultPart {...props} toolName="getXeroInvoices" />;
}

export function XeroAccountsTypedPart(props: TypedPartProps) {
  return <XeroTypedPart {...props} toolName="getXeroAccounts" />;
}

export function XeroAccountsResultPart(props: ResultPartProps) {
  return <XeroResultPart {...props} toolName="getXeroAccounts" />;
}

export function XeroItemsTypedPart(props: TypedPartProps) {
  return <XeroTypedPart {...props} toolName="getXeroItems" />;
}

export function XeroItemsResultPart(props: ResultPartProps) {
  return <XeroResultPart {...props} toolName="getXeroItems" />;
}

export function XeroBankTransactionsTypedPart(props: TypedPartProps) {
  return <XeroTypedPart {...props} toolName="getXeroBankTransactions" />;
}

export function XeroBankTransactionsResultPart(props: ResultPartProps) {
  return <XeroResultPart {...props} toolName="getXeroBankTransactions" />;
}

export default XeroTypedPart;
