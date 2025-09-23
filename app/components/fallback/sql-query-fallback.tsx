'use client';

import { DatabaseIcon } from "lucide-react";

type TypedPartProps = {
  state: 'input-streaming' | 'input-available' | 'output-available';
  input?: { query?: string; table?: string } | null;
  role?: string;
  id?: string | number;
  idx?: number;
};

type ResultPartProps = {
  output: unknown;
  role?: string;
  id?: string | number;
  idx?: number;
};

export function SqlQueryTypedPart({ state, input }: TypedPartProps) {
  return (
    <div className="flex items-center gap-2 py-2">
        <div className="animate-spin">
          <DatabaseIcon className="size-4 text-gray-500 dark:text-gray-400" />
        </div>
        <span className="text-gray-600 dark:text-gray-400 text-sm">
          searching db...
        </span>
      </div>
  )
}

export function SqlQueryResultPart({ output }: ResultPartProps) {
  // Parse the result if it's a string
  const parsedResult = typeof output === "string" ? JSON.parse(output) : output;
  
  // Show static completion state
  if (parsedResult.success) {
    const resultCount = parsedResult.rowCount || parsedResult.results?.length || 0;
    return (
      <div className="flex items-center gap-2 py-2">
        <DatabaseIcon className="size-4 text-gray-600 dark:text-gray-400" />
        <span className="text-gray-600 dark:text-gray-400 text-sm">
          retrieved {resultCount} result{resultCount !== 1 ? 's' : ''} from db
        </span>
      </div>
    );
  } else {
    // Handle error case
    return (
      <div className="flex items-center gap-2 py-2">
        <DatabaseIcon className="size-4 text-gray-500 dark:text-gray-400" />
        <span className="text-gray-600 dark:text-gray-400 text-sm">
          search failed
        </span>
      </div>
    );
  }
}

export default SqlQueryTypedPart; 