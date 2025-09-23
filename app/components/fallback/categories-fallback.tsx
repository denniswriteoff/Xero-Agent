'use client';

import { FolderIcon, ChevronRightIcon, PackageIcon } from "lucide-react";

// Interface for categories data
interface Subcategory {
  code: string;
  name: string;
}

interface Category {
  code: string;
  name: string;
  subcategories: Subcategory[];
}

interface CategoriesResult {
  success: boolean;
  categories?: Category[];
  totalCategories?: number;
  totalSubcategories?: number;
  error?: string;
}

type TypedPartProps = {
  state: 'input-streaming' | 'input-available' | 'output-available';
  input?: {} | null;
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

export function CategoriesTypedPart({ state, input }: TypedPartProps) {
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="animate-pulse">
        <PackageIcon className="size-4 text-gray-500 dark:text-gray-400" />
      </div>
      <span className="text-gray-600 dark:text-gray-400 text-sm">
        fetching categories...
      </span>
    </div>
  );
}

export function CategoriesResultPart({ output }: ResultPartProps) {
  // Parse the result if it's a string
  const parsedResult = typeof output === "string" ? JSON.parse(output) : output as CategoriesResult;
  
  // Handle error case
  if (!parsedResult.success) {
    return (
      <div className="inline-flex">
        <div className="rounded-md border border-gray-200 dark:border-[#2A2D31] p-2 bg-white dark:bg-[#1E2023]">
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Categories</div>
          <div className="text-xs text-red-600 dark:text-red-400">Failed: {parsedResult.error}</div>
        </div>
      </div>
    );
  }

  const categories = parsedResult.categories || [];
  
  return (
    <div className="inline-flex">
      <div className="rounded-md border border-gray-200 dark:border-[#2A2D31] p-2 bg-white dark:bg-[#1E2023]">
        <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Categories</div>
        <div className="space-y-4">
          {/* Summary */}
          <div className="text-sm text-gray-700 dark:text-gray-300">
            Found {parsedResult.totalCategories || 0} categories with {parsedResult.totalSubcategories || 0} subcategories
          </div>
          
          {/* Categories List - Compact View */}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {categories.map((category: Category, index: number) => (
              <div key={index} className="border border-gray-200 dark:border-[#3A3D41] rounded p-2 bg-white dark:bg-[#2A2D31]">
                {/* Category Header */}
                <div className="flex items-center gap-2 mb-1">
                  <FolderIcon className="size-3 text-gray-600 dark:text-gray-400" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {category.name}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-[#3A3D41] px-1.5 py-0.5 rounded">
                    {category.code}
                  </span>
                </div>
                
                {/* Subcategories - Compact */}
                {category.subcategories && category.subcategories.length > 0 && (
                  <div className="ml-5 space-y-0.5">
                    {category.subcategories.slice(0, 3).map((subcategory: Subcategory, subIndex: number) => (
                      <div key={subIndex} className="flex items-center gap-1.5 text-xs">
                        <ChevronRightIcon className="size-2.5 text-gray-400 dark:text-gray-500" />
                        <span className="text-gray-700 dark:text-gray-300">{subcategory.name}</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-[#3A3D41] px-1 py-0.5 rounded">
                          {subcategory.code}
                        </span>
                      </div>
                    ))}
                    {category.subcategories.length > 3 && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 ml-4">
                        +{category.subcategories.length - 3} more
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CategoriesTypedPart;
