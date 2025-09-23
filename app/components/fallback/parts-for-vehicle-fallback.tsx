'use client';

import { PackageIcon, ImageIcon, CalendarIcon, WrenchIcon, TagIcon, DollarSignIcon, Package2Icon, XIcon, ChevronLeftIcon, ChevronRightIcon, CarIcon } from "lucide-react";
import { useState } from "react";

// Interface for catalog parts data
interface PartImageInfo {
  imagePath?: string;
  smallImageUrls?: string[];
  largeImageUrls?: string[];
}

interface PartInfo {
  price?: string;
  availableStock?: number;
}

interface CatalogPart {
  partNumber?: string;
  description?: string;
  supplier?: string;
  position?: string;
  imageInfo?: PartImageInfo;
  priceInfo?: PartInfo;
}

interface VehicleInfo {
  vrm?: string;
  make?: string;
  model?: string;
  yearOfManufacture?: string;
  mscode?: string;
}

interface Category {
  code?: string;
}

interface PartsForVehicleResult {
  success: boolean;
  vehicleInfo?: VehicleInfo;
  category?: Category;
  parts?: CatalogPart[];
  totalParts?: number;
  availableCategories?: Array<{ code: string; name: string }>;
  request?: {
    vrm: string;
    category: string;
  };
  error?: string;
}

type TypedPartProps = {
  state: 'input-streaming' | 'input-available' | 'output-available';
  input?: { vrm?: string; category?: string } | null;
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

export function PartsForVehicleTypedPart({ state, input }: TypedPartProps) {
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="animate-pulse">
        <CarIcon className="size-4 text-gray-500 dark:text-gray-400" />
      </div>
      <span className="text-gray-600 dark:text-gray-400 text-sm">
        finding parts for {input?.vrm}...
      </span>
    </div>
  );
}

export function PartsForVehicleResultPart({ output }: ResultPartProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [currentPartImages, setCurrentPartImages] = useState<string[]>([]);

  // Parse the result if it's a string
  const parsedResult = typeof output === "string" ? JSON.parse(output) : output as PartsForVehicleResult;

  // Image navigation functions
  const openImageModal = (imageUrl: string, allImages: string[], startIndex: number) => {
    setSelectedImage(imageUrl);
    setCurrentPartImages(allImages);
    setCurrentImageIndex(startIndex);
  };

  const closeImageModal = () => {
    setSelectedImage(null);
    setCurrentPartImages([]);
    setCurrentImageIndex(0);
  };

  const navigateImage = (direction: 'prev' | 'next') => {
    if (currentPartImages.length === 0) return;
    
    let newIndex;
    if (direction === 'prev') {
      newIndex = currentImageIndex > 0 ? currentImageIndex - 1 : currentPartImages.length - 1;
    } else {
      newIndex = currentImageIndex < currentPartImages.length - 1 ? currentImageIndex + 1 : 0;
    }
    
    setCurrentImageIndex(newIndex);
    setSelectedImage(currentPartImages[newIndex]);
  };
  
  // Handle error case
  if (!parsedResult.success) {
    return (
      <div className="inline-flex">
        <div className="rounded-md border border-gray-200 dark:border-[#2A2D31] p-2 bg-white dark:bg-[#1E2023]">
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Parts for Vehicle</div>
          <div className="text-xs text-red-600 dark:text-red-400">Failed: {parsedResult.error}</div>
        </div>
      </div>
    );
  }

  const parts = parsedResult.parts || [];
  
  return (
    <div className="inline-flex">
      <div className="rounded-md border border-gray-200 dark:border-[#2A2D31] p-2 bg-white dark:bg-[#1E2023]">
        <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Parts for Vehicle</div>
        <div className="space-y-4">
          {/* Vehicle Information */}
          {parsedResult.vehicleInfo && (
            <div className="border border-gray-200 dark:border-[#3A3D41] rounded-lg p-3 bg-white dark:bg-[#2A2D31]">
              <div className="flex items-center gap-2 mb-2">
                <CarIcon className="size-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {parsedResult.vehicleInfo.make} {parsedResult.vehicleInfo.model}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-[#3A3D41] px-2 py-1 rounded">
                  {parsedResult.vehicleInfo.vrm}
                </span>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Year: {parsedResult.vehicleInfo.yearOfManufacture}
                {parsedResult.vehicleInfo.mscode && (
                  <span className="ml-2">MS Code: {parsedResult.vehicleInfo.mscode}</span>
                )}
              </div>
            </div>
          )}

          {/* Category Information */}
          {parsedResult.category && (
            <div className="text-sm text-gray-700 dark:text-gray-300">
              Category: ({parsedResult.category.code})
            </div>
          )}

          {/* Summary */}
          <div className="text-sm text-gray-700 dark:text-gray-300">
            Found {parsedResult.totalParts || 0} parts
          </div>
          
          {/* Parts List */}
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {parts.map((part: CatalogPart, index: number) => (
              <div key={index} className="border border-gray-200 dark:border-[#3A3D41] rounded-lg p-3 bg-white dark:bg-[#2A2D31]">
                {/* Part Header */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <PackageIcon className="size-4 text-gray-600 dark:text-gray-400" />
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {part.partNumber || 'N/A'}
                      </span>
                      {part.supplier && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-[#3A3D41] px-2 py-1 rounded">
                          {part.supplier}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-gray-700 dark:text-gray-300">
                      {part.description || 'No description'}
                    </div>
                  </div>
                  
                  {/* Part Images */}
                  {part.imageInfo?.smallImageUrls && part.imageInfo.smallImageUrls.length > 0 && (
                    <div className="ml-3 flex-shrink-0">
                      {part.imageInfo.smallImageUrls.length === 1 ? (
                        // Single image
                        <button
                          onClick={() => openImageModal(part.imageInfo!.smallImageUrls![0], part.imageInfo!.smallImageUrls!, 0)}
                          className="relative overflow-hidden rounded border border-gray-200 dark:border-[#3A3D41] hover:border-gray-300 dark:hover:border-[#4A4D51] transition-colors"
                        >
                          <img
                            src={part.imageInfo.smallImageUrls[0]}
                            alt={part.description || 'Part image'}
                            className="w-16 h-16 object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </button>
                      ) : (
                        // Multiple images - show first image with count indicator
                        <button
                          onClick={() => openImageModal(part.imageInfo!.smallImageUrls![0], part.imageInfo!.smallImageUrls!, 0)}
                          className="relative overflow-hidden rounded border border-gray-200 dark:border-[#3A3D41] hover:border-gray-300 dark:hover:border-[#4A4D51] transition-colors"
                        >
                          <img
                            src={part.imageInfo.smallImageUrls[0]}
                            alt={part.description || 'Part image'}
                            className="w-16 h-16 object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute -top-1 -right-1 bg-gray-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-medium">
                            {part.imageInfo.smallImageUrls.length}
                          </div>
                        </button>
                      )}
                    </div>
                  )}
                </div>
                
                {/* Part Details */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {part.position && (
                    <div className="flex items-center gap-1">
                      <WrenchIcon className="size-3 text-gray-400 dark:text-gray-500" />
                      <span className="text-gray-500 dark:text-gray-400">Position:</span>
                      <span className="text-gray-700 dark:text-gray-300">{part.position}</span>
                    </div>
                  )}
                </div>
                
                {/* Price and Stock Information */}
                {part.priceInfo && (
                  <div className="mt-2 pt-2 border-t border-gray-100 dark:border-[#3A3D41]">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {part.priceInfo.price && (
                        <div className="flex items-center gap-1">
                          <DollarSignIcon className="size-3 text-gray-400 dark:text-gray-500" />
                          <span className="text-gray-500 dark:text-gray-400">Price:</span>
                          <span className="text-gray-700 dark:text-gray-300 font-medium">{part.priceInfo.price}</span>
                        </div>
                      )}
                      
                      {part.priceInfo.availableStock !== undefined && (
                        <div className="flex items-center gap-1">
                          <Package2Icon className="size-3 text-gray-400 dark:text-gray-500" />
                          <span className="text-gray-500 dark:text-gray-400">Stock:</span>
                          <span className={`font-medium ${
                            part.priceInfo.availableStock === 0 
                              ? 'text-red-600 dark:text-red-400' 
                              : 'text-green-600 dark:text-green-400'
                          }`}>
                            {part.priceInfo.availableStock}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                {/* Image Count Info */}
                {part.imageInfo?.smallImageUrls && part.imageInfo.smallImageUrls.length > 1 && (
                  <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {part.imageInfo.smallImageUrls.length} images available
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full-size image modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
          onClick={closeImageModal}
        >
          <div className="relative max-w-4xl max-h-4xl p-4">
            {/* Close button */}
            <button
              onClick={closeImageModal}
              className="absolute top-2 right-2 text-white hover:text-gray-300 z-10"
            >
              <XIcon className="size-6" />
            </button>
            
            {/* Navigation buttons */}
            {currentPartImages.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateImage('prev');
                  }}
                  className="absolute left-2 top-1/2 transform -translate-y-1/2 text-white hover:text-gray-300 z-10"
                >
                  <ChevronLeftIcon className="size-8" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateImage('next');
                  }}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-white hover:text-gray-300 z-10"
                >
                  <ChevronRightIcon className="size-8" />
                </button>
              </>
            )}
            
            {/* Image counter */}
            {currentPartImages.length > 1 && (
              <div className="absolute top-2 left-2 text-white text-sm bg-black bg-opacity-50 px-2 py-1 rounded">
                {currentImageIndex + 1} / {currentPartImages.length}
              </div>
            )}
            
            {/* Main image */}
            <img
              src={selectedImage}
              alt="Full size part image"
              className="max-w-full max-h-full object-contain rounded"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default PartsForVehicleTypedPart;
