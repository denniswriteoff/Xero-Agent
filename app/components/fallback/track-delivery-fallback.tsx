'use client';

import { TruckIcon, PackageIcon, MapPinIcon, ClockIcon, UserIcon, XIcon } from "lucide-react";
import { useState } from "react";

type TypedPartProps = {
  state: 'input-streaming' | 'input-available' | 'output-available';
  input?: { do_number?: string; tracking_number?: string } | null;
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

export function TrackDeliveryTypedPart({ state, input }: TypedPartProps) {
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="animate-pulse">
        <TruckIcon className="size-4 text-gray-500 dark:text-gray-400" />
      </div>
      <span className="text-gray-600 dark:text-gray-400 text-sm">
        tracking delivery...
      </span>
    </div>
  );
}

export function TrackDeliveryResultPart({ output }: ResultPartProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Parse the result if it's a string
  const parsedResult = typeof output === "string" ? JSON.parse(output) : output;
  
  // Handle error case
  if (!parsedResult.success) {
    return (
      <div className="inline-flex">
        <div className="rounded-md border border-gray-200 dark:border-[#2A2D31] p-2 bg-white dark:bg-[#1E2023]">
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Delivery Tracking</div>
          <div className="text-xs text-red-600 dark:text-red-400">Failed: {parsedResult.error}</div>
        </div>
      </div>
    );
  }

  const delivery = parsedResult;
  const photos = delivery.proof_of_delivery?.photos || [];
  
  // Status color mapping
  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed':
      case 'delivered':
        return 'text-green-700 bg-green-50 border-green-200 dark:text-green-400 dark:bg-green-900/20 dark:border-green-800';
      case 'in_progress':
      case 'out_for_delivery':
        return 'text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-900/20 dark:border-blue-800';
      case 'failed':
      case 'returned':
        return 'text-red-700 bg-red-50 border-red-200 dark:text-red-400 dark:bg-red-900/20 dark:border-red-800';
      default:
        return 'text-gray-700 bg-gray-50 border-gray-200 dark:text-gray-400 dark:bg-[#2A2D31] dark:border-[#3A3D41]';
    }
  };

  return (
    <div className="inline-flex">
      <div className="rounded-md border border-gray-200 dark:border-[#2A2D31] p-2 bg-white dark:bg-[#1E2023]">
        <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Delivery Tracking</div>
        <div className="border border-gray-200 dark:border-[#3A3D41] rounded-lg p-4 max-w-md bg-white dark:bg-[#2A2D31]">
          {/* Header with status */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TruckIcon className="size-4 text-gray-600 dark:text-gray-400" />
              <span className="text-sm font-medium text-gray-900 dark:text-white">
                DO #{delivery.do_number}
              </span>
            </div>
            <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getStatusColor(delivery.status)}`}>
              {delivery.status || 'Unknown'}
            </span>
          </div>

          {/* Essential delivery info */}
          <div className="space-y-2 mb-3">
            {delivery.recipient && (
              <div className="flex items-center gap-2 text-sm">
                <UserIcon className="size-3 text-gray-500 dark:text-gray-400" />
                <span className="text-gray-700 dark:text-gray-300">{delivery.recipient}</span>
              </div>
            )}
            
            {delivery.deliveryAddress && (
              <div className="flex items-start gap-2 text-sm">
                <MapPinIcon className="size-3 text-gray-500 dark:text-gray-400 mt-0.5" />
                <span className="text-gray-700 dark:text-gray-300 leading-tight">{delivery.deliveryAddress}</span>
              </div>
            )}
            
            {delivery.eta && (
              <div className="flex items-center gap-2 text-sm">
                <ClockIcon className="size-3 text-gray-500 dark:text-gray-400" />
                <span className="text-gray-700 dark:text-gray-300">ETA: {new Date(delivery.eta).toLocaleString()}</span>
              </div>
            )}
            
            {delivery.tracking_number && (
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Tracking: {delivery.tracking_number}
              </div>
            )}
          </div>

          {/* Photo gallery */}
          {photos.length > 0 && (
            <div className="border-t border-gray-100 dark:border-[#3A3D41] pt-3">
              <div className="text-xs text-gray-600 dark:text-gray-400 mb-2">Proof of Delivery</div>
              <div className="flex gap-2 flex-wrap">
                {photos.map((photo: string, index: number) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(photo)}
                    className="relative overflow-hidden rounded border border-gray-200 dark:border-[#3A3D41] hover:border-gray-300 dark:hover:border-[#4A4D51] transition-colors"
                  >
                    <img
                      src={photo}
                      alt={`Delivery photo ${index + 1}`}
                      className="w-12 h-12 object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Signature */}
          {delivery.proof_of_delivery?.signatureUrl && (
            <div className="border-t border-gray-100 dark:border-[#3A3D41] pt-3 mt-3">
              <div className="text-xs text-gray-600 dark:text-gray-400 mb-2">Signature</div>
              <button
                onClick={() => setSelectedImage(delivery.proof_of_delivery.signatureUrl)}
                className="relative overflow-hidden rounded border border-gray-200 dark:border-[#3A3D41] hover:border-gray-300 dark:hover:border-[#4A4D51] transition-colors"
              >
                <img
                  src={delivery.proof_of_delivery.signatureUrl}
                  alt="Delivery signature"
                  className="w-16 h-12 object-cover"
                />
              </button>
            </div>
          )}

          {/* Full-size image modal */}
          {selectedImage && (
            <div 
              className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
              onClick={() => setSelectedImage(null)}
            >
              <div className="relative max-w-4xl max-h-4xl p-4">
                <button
                  onClick={() => setSelectedImage(null)}
                  className="absolute top-2 right-2 text-white hover:text-gray-300 z-10"
                >
                  <XIcon className="size-6" />
                </button>
                <img
                  src={selectedImage}
                  alt="Full size delivery image"
                  className="max-w-full max-h-full object-contain rounded"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TrackDeliveryTypedPart; 