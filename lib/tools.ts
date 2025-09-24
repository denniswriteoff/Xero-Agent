import { tool } from "ai";
import { z } from "zod";
import mysql from "mysql2/promise";
import { prisma } from '@/util/db';
import { getOrganisation, getContacts, getInvoices, getAccounts, getItems, getBankTransactions, getProfitAndLossReport, getBalanceSheetReport } from './xero-api';

// Type definitions for Detrack API response objects
interface DeliveryItem {
  sku: string;
  description: string;
  quantity: number;
  serial_numbers: string[];
}

interface DeliveryMilestone {
  status: string;
  pod_at: string;
  reason: string;
}

// Vehicle tracking interfaces
interface VehicleData {
  name: string;
  lat: number;
  lng: number;
  address: string;
  batt: number;
  speed: number;
  max_speed: number;
  avg_speed: number;
  tracked_at: string;
  connection: string;
  no_gps?: boolean;
}

interface VehicleApiEntry {
  status: string;
  name: string;
  vehicle?: VehicleData;
  errors?: Array<{ message: string }>;
}

interface VehicleApiResponse {
  results: VehicleApiEntry[];
}

// Driver deliveries interfaces
interface DetrackItem {
  sku: string;
  description: string;
  quantity: number;
}

interface DetrackDelivery {
  do_number: string;
  status: string;
  tracking_status: string;
  company_name: string;
  address: string;
  instructions?: string;
  note?: string;
  items_count: number;
  items: DetrackItem[];
  verification_code?: number;
}

interface DetrackApiResponse {
  data: DetrackDelivery[];
}

// SQL Database Query tool
export const sqlQueryTool = tool({
  description: "Execute SQL queries on the ap_autopart database, specifically on the iLines table. Use this to retrieve data about auto parts. Results returned are limited to 20 rows maximum.",
  inputSchema: z.object({
    query: z.string().describe("The SQL query to execute (SELECT statements only for security). Should query the iLines table in ap_autopart database. Results will be limited to 20 rows maximum in the response."),
  }),
  execute: async ({ query }) => {
    try {
      // Validate that only SELECT queries are allowed for security
      const trimmedQuery = query.trim().toLowerCase();
      if (!trimmedQuery.startsWith('select')) {
        throw new Error("Only SELECT queries are allowed for security reasons");
      }

      // Create database connection
      const connection = await mysql.createConnection({
        host: '88.208.224.141',
        port: 3306,
        user: 'pavlo',
        password: '8b2M_7xw0',
        database: 'ap_autopart'
      });

      try {
        // Execute the query
        const [rows, fields] = await connection.execute(query);
        
        // Close the connection
        await connection.end();

        // Limit results to 20 rows maximum
        const allRows = Array.isArray(rows) ? rows : [];
        const limitedResults = allRows.slice(0, 20);
        const wasLimited = allRows.length > 20;

        return {
          success: true,
          query: query,
          results: limitedResults,
          rowCount: limitedResults.length,
          totalRowCount: allRows.length,
          resultsLimited: wasLimited,
          fields: fields?.map(field => ({
            name: field.name,
            type: field.type
          }))
        };
      } catch (queryError) {
        await connection.end();
        throw queryError;
      }
    } catch (error) {
      return {
        success: false,
        query: query,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        results: []
      };
    }
  },
});

export const trackDeliveryTool = tool({
  description:
    "Track a customer's delivery using the Detrack API. Provide the delivery order (DO) number to get the latest status.",
  inputSchema: z.object({
    do_number: z.string().describe("The delivery order number to track."),
  }),
  execute: async ({ do_number }) => {
    try {
      const apiKey = process.env.DETRACK_API_KEY;
      if (!apiKey) {
        throw new Error("Detrack API key is not configured.");
      }

      const url = `https://app.detrack.com/api/v2/dn/jobs/${do_number}?type=Delivery`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ message: response.statusText }));
        throw new Error(
          `Detrack API error: ${response.status} ${
            errorData.message || response.statusText
          }`
        );
      }

      const result = await response.json();

      if (!result.data) {
        throw new Error(
          "Invalid response format from Detrack API: missing 'data' field."
        );
      }
      const job = result.data;

      // Extracting essential information based on Detrack API documentation
      const essentialInfo = {
        status: job.status,
        trackingStatus: job.tracking_status,
        do_number: job.do_number,
        tracking_number: job.tracking_number,
        order_number: job.order_number,
        deliveryDate: job.date,
        eta: job.live_eta || job.eta_time,
        recipient: job.deliver_to_collect_from,
        deliveryAddress: job.address,
        items: job.items.map((item: DeliveryItem) => ({
          sku: item.sku,
          description: item.description,
          quantity: item.quantity,
          serial_numbers: item.serial_numbers,
        })),
        proof_of_delivery: {
          signedAt: job.signed_at,
          signatureUrl: job.signature_file_url,
          photos: [
            job.photo_1_file_url,
            job.photo_2_file_url,
            job.photo_3_file_url,
            job.photo_4_file_url,
            job.photo_5_file_url,
          ].filter(Boolean),
        },
        statusHistory: job.milestones.map((milestone: DeliveryMilestone) => ({
          status: milestone.status,
          timestamp: milestone.pod_at,
          reason: milestone.reason,
        })),
        lastReason: job.last_reason,
      };

      return {
        success: true,
        ...essentialInfo,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      };
    }
  },
}); 

export const trackVehicleTool = tool({
  description:
    "Track the GPS location and details of a delivery vehicle by name using the Detrack API. Returns real-time latitude, longitude, address, battery, speed, and a Google Maps link.",
  inputSchema: z.object({
    vehicle_names: z.array(z.string()).nonempty().describe("List of vehicle names to track, e.g., ['Anthony']"),
  }),
  execute: async ({ vehicle_names }) => {
    try {
      const apiKey = process.env.DETRACK_API_KEY;
      if (!apiKey) {
        throw new Error("Detrack API key is not configured.");
      }

      const response = await fetch("https://app.detrack.com/api/v1/vehicles/view.json", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
        body: JSON.stringify(vehicle_names),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: response.statusText }));
        throw new Error(`Detrack Vehicle API error: ${response.status} ${errorData.message || response.statusText}`);
      }

      const result: VehicleApiResponse = await response.json();
      if (!result.results) {
        throw new Error("Invalid response format from Detrack API: missing 'results' field.");
      }

      const vehicleInfo = result.results.map((entry: VehicleApiEntry) => {
        if (entry.status === "ok" && entry.vehicle && !entry.vehicle.no_gps) {
          const v = entry.vehicle;
          const mapsLink = `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}`;
          return {
            success: true,
            name: v.name,
            lat: v.lat,
            lng: v.lng,
            address: v.address,
            battery: v.batt,
            speed: v.speed,
            max_speed: v.max_speed,
            avg_speed: v.avg_speed,
            tracked_at: v.tracked_at,
            connection: v.connection,
            googleMapsUrl: mapsLink,
          };
        } else {
          return {
            success: false,
            name: entry.name,
            error: entry.errors?.[0]?.message || "Vehicle not found or GPS unavailable.",
          };
        }
      });

      return {
        success: true,
        results: vehicleInfo,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      };
    }
  },
});

export const getDriverDeliveriesTool = tool({
  description:
    "Get all deliveries assigned to a specific driver using the Detrack API. Returns a list of dispatched deliveries for the driver.",
  inputSchema: z.object({
    driver_name: z.string().describe("The name of the driver to get deliveries for."),
  }),
  execute: async ({ driver_name }) => {
    try {
      const apiKey = process.env.DETRACK_API_KEY;
      if (!apiKey) {
        throw new Error("Detrack API key is not configured.");
      }

      const url = `https://app.detrack.com/api/v2/dn/jobs?status=dispatched&assign_to=${encodeURIComponent(driver_name)}`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: response.statusText }));
        throw new Error(`Detrack API error: ${response.status} ${errorData.message || response.statusText}`);
      }

      const result: DetrackApiResponse = await response.json();
      if (!result.data) {
        throw new Error("Invalid response format from Detrack API: missing 'data' field.");
      }

      const deliveries = result.data.map((delivery: DetrackDelivery) => ({
        do_number: delivery.do_number,
        status: delivery.tracking_status || delivery.status,
        company_name: delivery.company_name,
        address: delivery.address,
        instructions: delivery.instructions || delivery.note,
        items_count: delivery.items_count,
        items: delivery.items.slice(0, 3).map((item: DetrackItem) => `${item.quantity}x ${item.description} (${item.sku})`).join(', '),
        verification_code: delivery.verification_code,
      }));

      return {
        success: true,
        driver_name,
        delivery_count: deliveries.length,
        deliveries,
      };
    } catch (error) {
      return {
        success: false,
        driver_name,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      };
    }
  },
});

// VRM Lookup interfaces - matches Java VehicleInfo class
interface VehicleInfo {
  vrm?: string;
  vin?: string;
  engineNo?: string;
  engineSize?: string;
  engineModel?: string;
  fuel?: string;
  make?: string;
  model?: string;
  colour?: string;
  transmission?: string;
  transmissionCode?: string;
  bodyPlan?: string;
  bodyPlanCode?: string;
  gears?: string;
  yearOfManufacture?: string;
  dateRegistered?: string;
  scrapped?: string;
  exported?: string;
  imported?: string;
  power?: string;
  driveType?: string;
  co2Emissions?: string;
  mscode?: string;
  // Additional fields that might be in the response
  doors?: string;
  seats?: string;
  taxBand?: string;
  motExpiry?: string;
  firstRegistration?: string;
  lastV5C?: string;
  keeperChanges?: string;
  previousKeepers?: string;
  engineNumber?: string;
  error?: string;
}


// Helper function to parse XML response
function parseXmlResponse(xmlResponse: string): VehicleInfo {
  try {
    // Clean up the XML response by removing script tags, namespaces, and other unwanted elements
    let cleanedXml = xmlResponse
      .replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
      .replace(/<script[^>]*\/>/g, "")
      .replace(/\s+xmlns[^=]*="[^"]*"/g, "")
      .replace(/\s+xsi:type="[^"]*"/g, "")
      .replace(/\s+xmlns:xsd="[^"]*"/g, "")
      .replace(/\s+xmlns:xsi="[^"]*"/g, "")
      .trim();

    // Simple XML parsing for the expected structure
    const vehicleInfo: VehicleInfo = {};

    // Extract essential vehicle information fields - focusing on most important data
    const fields = [
      'vrm', 'make', 'model', 'yearOfManufacture', 'colour', 'fuel', 'engineSize', 
      'transmission', 'bodyPlan', 'co2Emissions', 'mscode', 'vin', 'engineNo'
    ];

    for (const field of fields) {
      const regex = new RegExp(`<${field}[^>]*>([^<]*)<\/${field}>`, 'i');
      const match = cleanedXml.match(regex);
      if (match && match[1]) {
        (vehicleInfo as any)[field] = match[1].trim();
      }
    }

    // Check for error messages
    const errorRegex = /<error[^>]*>([^<]*)<\/error>/i;
    const errorMatch = cleanedXml.match(errorRegex);
    if (errorMatch && errorMatch[1]) {
      vehicleInfo.error = errorMatch[1].trim();
    }

    // If no fields were found and no error, it might be an empty response
    if (Object.keys(vehicleInfo).length === 0) {
      vehicleInfo.error = "No vehicle information found for this VRM";
    }

    return vehicleInfo;
  } catch (error) {
    return {
      error: `Failed to parse XML response: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

// Categories interfaces
interface Subcategory {
  code: string;
  name: string;
}

interface Category {
  code: string;
  name: string;
  subcategories: Subcategory[];
}

export const getCategoriesTool = tool({
  description:
    "Get all product categories and subcategories from the autocatplus API. Returns categories with codes and names for autoparts browsing.",
  inputSchema: z.object({}),
  execute: async () => {
    try {
      const CATEGORIES_URL = "https://www.autocatplus.co.uk/mamcat/mamcat.asmx/GetAllPG";
      const USERNAME = "ASPGWS";
      const PASSWORD = "FH6NGU54";

      // Create form data
      const formData = new URLSearchParams();
      formData.append("UserName", USERNAME);
      formData.append("PassWord", PASSWORD);

      const response = await fetch(CATEGORIES_URL, {
        method: "POST",
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
          "Accept-Language": "en-US,en;q=0.9,ru;q=0.8,ru-RU;q=0.7",
          "Cache-Control": "max-age=0",
          "Origin": "https://www.autocatplus.co.uk",
          "Priority": "u=0, i",
          "Referer": "https://www.autocatplus.co.uk/mamcat/mamcat.asmx?op=GetAllPG",
          "Sec-CH-UA": '"Google Chrome";v="137", "Chromium";v="137", "Not/A)Brand";v="24"',
          "Sec-CH-UA-Mobile": "?1",
          "Sec-CH-UA-Platform": '"Android"',
          "Sec-Fetch-Dest": "document",
          "Sec-Fetch-Mode": "navigate",
          "Sec-Fetch-Site": "same-origin",
          "Sec-Fetch-User": "?1",
          "Upgrade-Insecure-Requests": "1",
          "User-Agent": "Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Categories API error: ${response.status} ${response.statusText}`);
      }

      const xmlResponse = await response.text();
      
      // Parse XML response
      const categories = parseCategoriesXmlResponse(xmlResponse);

      return {
        success: true,
        categories: categories.map(cat => ({
          code: cat.code,
          name: cat.name,
          subcategories: cat.subcategories.map(sub => ({
            code: sub.code,
            name: sub.name
          }))
        })),
        totalCategories: categories.length,
        totalSubcategories: categories.reduce((sum, cat) => sum + cat.subcategories.length, 0),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
        categories: [],
      };
    }
  },
});

// Helper function to parse categories XML response
function parseCatalogXmlResponse(xmlResponse: string): any[] {
  // Placeholder function - needs implementation based on actual XML structure
  console.warn('parseCatalogXmlResponse not implemented - returning empty array');
  return [];
}

function parseCategoriesXmlResponse(xmlResponse: string): Category[] {
  try {
    // Clean up the XML response by removing script tags
    let cleanedXml = xmlResponse
      .replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
      .replace(/<script[^>]*\/>/g, "")
      .trim();

    const categories: Category[] = [];
    
    // Parse PGType elements
    const pgTypeRegex = /<PGType[^>]*pg="([^"]*)"[^>]*>([\s\S]*?)<\/PGType>/g;
    let pgTypeMatch;
    
    while ((pgTypeMatch = pgTypeRegex.exec(cleanedXml)) !== null) {
      const pgValue = pgTypeMatch[1];
      const pgContent = pgTypeMatch[2];
      
      // Parse category code and name from format "CODE^Name"
      const categoryParts = pgValue.split('^', 2);
      const categoryCode = categoryParts.length > 0 ? categoryParts[0] : '';
      const categoryName = categoryParts.length > 1 ? categoryParts[1] : categoryCode;
      
      // Parse subcategories
      const subcategories: Subcategory[] = [];
      const spgRegex = /<spg[^>]*>([^<]*)<\/spg>/g;
      let spgMatch;
      
      while ((spgMatch = spgRegex.exec(pgContent)) !== null) {
        const spgValue = spgMatch[1];
        
        // Parse subcategory code and name from format "CODE^Name"
        const subcategoryParts = spgValue.split('^', 2);
        const subcategoryCode = subcategoryParts.length > 0 ? subcategoryParts[0] : '';
        const subcategoryName = subcategoryParts.length > 1 ? subcategoryParts[1] : subcategoryCode;
        
        subcategories.push({
          code: subcategoryCode,
          name: subcategoryName,
        });
      }
      
      categories.push({
        code: categoryCode,
        name: categoryName,
        subcategories,
      });
    }
    
    return categories;
  } catch (error) {
    throw new Error(`Failed to parse categories XML response: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// Catalog Parts interfaces
interface PartImageInfo {
  imagePath?: string;
  smallImageUrls?: string[];
  largeImageUrls?: string[];
}

interface PartInfo {
  keycode?: string;
  description?: string;
  availableStock?: number;
  price?: string;
  recommendedRetailPrice?: string;
  restrictedPart?: string;
}

interface CatalogPartInfo {
  modelDetails?: string;
  yearRange?: string;
  partNumber?: string;
  position?: string;
  imageInfo?: PartImageInfo;
  section?: string;
  supplier?: string;
  description?: string;
  exactcc?: string;
  cylinders?: string;
  cam?: string;
  valve?: string;
  transdrive?: string;
  userCatalogueNoteFlag?: string;
  fuelType?: string;
  bodyStyleKey?: string;
  mmiKey?: string;
  productCode?: string;
  v8Key?: string;
  mappedSupplierFields?: Record<string, string>;
  // Price and stock information
  priceInfo?: PartInfo;
}


export const getPartsForVehicleTool = tool({
  description:
    "Get catalog parts for a vehicle by VRM number and category. This tool combines VRM lookup and catalog parts search in one step. It will first lookup the vehicle information from the VRM, then search for parts in the specified category.",
  inputSchema: z.object({
    vrm: z.string().describe("Vehicle registration mark (VRM) number (e.g., 'FSG19')"),
    subcategory: z.string().describe("subcategory code (e.g., 'PADS-BR or 'CVJD-TR'), get from getCategoriesTool"),
  }),
  execute: async ({ vrm, subcategory }) => {
    try {
      // Step 1: VRM Lookup
      const VRM_LOOKUP_URL = "https://vrm.mamsoft.co.uk/vrmlookup/vrmlookup.asmx/Find";
      const VRM_USERNAME = "ASPGWS";
      const VRM_PASSWORD = "FK6NG8E3";

      const vrmFormData = new URLSearchParams();
      vrmFormData.append("Username", VRM_USERNAME);
      vrmFormData.append("Password", VRM_PASSWORD);
      vrmFormData.append("Vrm", vrm);

      const vrmResponse = await fetch(VRM_LOOKUP_URL, {
        method: "POST",
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
          "Accept-Language": "en-US,en;q=0.9,ru;q=0.8,ru-RU;q=0.7",
          "Cache-Control": "max-age=0",
          "Origin": "https://vrm.mamsoft.co.uk",
          "Priority": "u=0, i",
          "Referer": "https://vrm.mamsoft.co.uk/vrmlookup/vrmlookup.asmx?op=Find",
          "Sec-CH-UA": '"Google Chrome";v="137", "Chromium";v="137", "Not/A)Brand";v="24"',
          "Sec-CH-UA-Mobile": "?1",
          "Sec-CH-UA-Platform": '"Android"',
          "Sec-Fetch-Dest": "document",
          "Sec-Fetch-Mode": "navigate",
          "Sec-Fetch-Site": "same-origin",
          "Sec-Fetch-User": "?1",
          "Upgrade-Insecure-Requests": "1",
          "User-Agent": "Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: vrmFormData,
      });

      if (!vrmResponse.ok) {
        throw new Error(`VRM lookup failed: ${vrmResponse.status} ${vrmResponse.statusText}`);
      }

      const vrmXmlResponse = await vrmResponse.text();
      const vehicleInfo = parseXmlResponse(vrmXmlResponse);

      if (!vehicleInfo.mscode || !vehicleInfo.yearOfManufacture) {
        throw new Error("VRM lookup failed: Missing required vehicle information (mmiKey or year)");
      }

      // Step 3: Get Catalog Parts
      const CATALOG_API_URL = "https://www.autocatplus.co.uk/mamcat/mamcat.asmx/GetPartsDataFTIPv7";
      const CATALOG_USERNAME = "ASPGWS";
      const CATALOG_PASSWORD = "FH6NGU54";

      const catalogFormData = new URLSearchParams();
      catalogFormData.append("UserName", CATALOG_USERNAME);
      catalogFormData.append("PassWord", CATALOG_PASSWORD);
      catalogFormData.append("SubPg", subcategory);
      catalogFormData.append("StYr", vehicleInfo.yearOfManufacture);
      catalogFormData.append("MMIKey", vehicleInfo.mscode);
      catalogFormData.append("IP", "88.208.224.141");
      catalogFormData.append("Manuf", "");
      catalogFormData.append("Model", "");
      catalogFormData.append("SModel", "");
      catalogFormData.append("EngS", "");
      catalogFormData.append("FT", "");

      const catalogResponse = await fetch(CATALOG_API_URL, {
        method: "POST",
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
          "Accept-Language": "en-US,en;q=0.9,ru;q=0.8,ru-RU;q=0.7",
          "Cache-Control": "max-age=0",
          "Origin": "https://www.autocatplus.co.uk",
          "Referer": "https://www.autocatplus.co.uk/mamcat/mamcat.asmx?op=GetPartsDataFTIPv7",
          "User-Agent": "Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36",
          "Upgrade-Insecure-Requests": "1",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: catalogFormData,
      });

      if (!catalogResponse.ok) {
        throw new Error(`Catalog API error: ${catalogResponse.status} ${catalogResponse.statusText}`);
      }

      const catalogXmlResponse = await catalogResponse.text();
      const parts = parseCatalogXmlResponse(catalogXmlResponse);

      // Fetch price and stock information for each part
      const partsWithPriceInfo = await Promise.all(
        parts.map(async (part: any) => {
          let priceInfo: PartInfo | undefined;
          
          if (part.partNumber && part.supplier) {
            try {
              // Get prefix from database
              const supplierPrefix = await prisma.supplierPrefix.findFirst({
                where: {
                  supplierName: {
                    equals: part.supplier,
                    mode: 'insensitive'
                  }
                }
              });

              if (supplierPrefix) {
                // Combine prefix with part number
                const fullPartNumber = supplierPrefix.prefix + part.partNumber;
                
                // Call the parts search API
                const PART_SEARCH_BASE_URL = "https://shiftinggear.co.uk/api/mamapi.php";
                const DEFAULT_ACCOUNT_ID = "1000";
                const requestUrl = `${PART_SEARCH_BASE_URL}?acc=${DEFAULT_ACCOUNT_ID}&part=${encodeURIComponent(fullPartNumber)}`;

                const priceResponse = await fetch(requestUrl, {
                  method: "GET",
                  headers: {
                    "Accept": "text/xml,application/soap+xml,application/xml",
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
                  },
                });

                if (priceResponse.ok) {
                  const priceXmlResponse = await priceResponse.text();
                  // Note: parseXmlResponse returns VehicleInfo, not parts data
                  // This needs to be implemented properly for parts pricing
                  console.warn('Parts pricing API integration needs proper implementation');
                }
              }
            } catch (error) {
              console.error(`Failed to fetch price info for part ${part.partNumber}:`, error);
            }
          }

          return {
            partNumber: part.partNumber,
            description: part.description,
            supplier: part.supplier,
            position: part.position,
            imageInfo: part.imageInfo,
            priceInfo: priceInfo ? {
              price: priceInfo.price,
              availableStock: priceInfo.availableStock,
            } : undefined,
          };
        })
      );

      return {
        success: true,
        vehicleInfo: {
          make: vehicleInfo.make,
          model: vehicleInfo.model,
          fuel: vehicleInfo.fuel,
          transmission: vehicleInfo.transmission,
        },
        subcategory,
        totalParts: partsWithPriceInfo.length,
        parts: partsWithPriceInfo.slice(0, 20), // Limit to 20 parts
      };
    } catch (error) {
      return {
        success: false,
        vrm,
        subcategory,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },
});

// Xero Tools - Read-only operations
export const getXeroOrganisationTool = tool({
  description: "Get Xero organization information including name, address, tax settings, and other business details. Automatically uses your connected Xero organization.",
  inputSchema: z.object({}),
  execute: async () => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      // Auto-refresh token if expired and get organization
      const organisation = await getOrganisation(userId, userTokens.tenantId);
      
      if (!organisation) {
        return {
          success: false,
          error: "No organization found"
        };
      }

      return {
        success: true,
        organisation: {
          name: organisation.name,
          legalName: organisation.legalName,
          paysTax: organisation.paysTax,
          version: organisation.version,
          organisationType: organisation.organisationType,
          baseCurrency: organisation.baseCurrency,
          countryCode: organisation.countryCode,
          isDemoCompany: organisation.isDemoCompany,
          organisationStatus: organisation.organisationStatus,
          registrationNumber: organisation.registrationNumber,
          taxNumber: organisation.taxNumber,
          financialYearEndDay: organisation.financialYearEndDay,
          financialYearEndMonth: organisation.financialYearEndMonth,
          salesTaxBasis: organisation.salesTaxBasis,
          salesTaxPeriod: organisation.salesTaxPeriod,
          defaultSalesTax: organisation.defaultSalesTax,
          defaultPurchasesTax: organisation.defaultPurchasesTax,
          createdDateUTC: organisation.createdDateUTC,
          timezone: organisation.timezone,
          organisationEntityType: organisation.organisationEntityType,
          shortCode: organisation.shortCode,
          lineOfBusiness: organisation.lineOfBusiness
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get organization'
      };
    }
  }
});

export const getXeroContactsTool = tool({
  description: "Get contacts from Xero including customers, suppliers, and other business contacts. Use filters to get specific types of contacts.",
  inputSchema: z.object({
    page: z.number().optional().describe("Page number for pagination (default: 1)"),
    where: z.string().optional().describe("Filter criteria (e.g., 'IsCustomer==true' or 'IsSupplier==true')"),
    order: z.string().optional().describe("Sort order (e.g., 'Name ASC' or 'UpdatedDateUTC DESC')")
  }),
  execute: async ({ page = 1, where, order }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      // Auto-refresh token if expired and get contacts
      const contactsResponse = await getContacts(userId, userTokens.tenantId, { page, where, order });
      
      if (!contactsResponse || !contactsResponse.contacts) {
        return {
          success: false,
          error: "No contacts found"
        };
      }

      const contacts = contactsResponse.contacts.slice(0, 20).map((contact: any) => ({
        contactID: contact.contactID,
        name: contact.name,
        firstName: contact.firstName,
        lastName: contact.lastName,
        emailAddress: contact.emailAddress,
        contactStatus: contact.contactStatus,
        accountNumber: contact.accountNumber,
        isSupplier: contact.isSupplier,
        isCustomer: contact.isCustomer,
        defaultCurrency: contact.defaultCurrency,
        updatedDateUTC: contact.updatedDateUTC,
        phones: contact.phones?.map((phone: any) => ({
          phoneType: phone.phoneType,
          phoneNumber: phone.phoneNumber
        })),
        addresses: contact.addresses?.map((address: any) => ({
          addressType: address.addressType,
          addressLine1: address.addressLine1,
          city: address.city,
          region: address.region,
          postalCode: address.postalCode,
          country: address.country
        }))
      }));

      return {
        success: true,
        totalContacts: contactsResponse.contacts.length,
        contactsShown: contacts.length,
        contacts
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get contacts'
      };
    }
  }
});

export const getXeroInvoicesTool = tool({
  description: "Get invoices from Xero including sales invoices, purchase bills, and credit notes. Use filters to get specific types or statuses.",
  inputSchema: z.object({
    page: z.number().optional().describe("Page number for pagination (default: 1)"),
    where: z.string().optional().describe("Filter criteria (e.g., 'Type=\"ACCREC\"' for sales invoices or 'Status=\"AUTHORISED\"')"),
    order: z.string().optional().describe("Sort order (e.g., 'InvoiceNumber ASC' or 'Date DESC')"),
    statuses: z.array(z.string()).optional().describe("Filter by status (e.g., ['AUTHORISED', 'PAID'])")
  }),
  execute: async ({ page = 1, where, order, statuses }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      // Auto-refresh token if expired and get invoices
      const invoicesResponse = await getInvoices(userId, userTokens.tenantId, { page, where, order, statuses });
      
      if (!invoicesResponse || !invoicesResponse.invoices) {
        return {
          success: false,
          error: "No invoices found"
        };
      }

      const invoices = invoicesResponse.invoices.slice(0, 20).map((invoice: any) => ({
        invoiceID: invoice.invoiceID,
        invoiceNumber: invoice.invoiceNumber,
        type: invoice.type,
        status: invoice.status,
        lineAmountTypes: invoice.lineAmountTypes,
        date: invoice.date,
        dueDate: invoice.dueDate,
        branding: invoice.branding,
        currencyCode: invoice.currencyCode,
        currencyRate: invoice.currencyRate,
        subTotal: invoice.subTotal,
        totalTax: invoice.totalTax,
        total: invoice.total,
        totalDiscount: invoice.totalDiscount,
        amountDue: invoice.amountDue,
        amountPaid: invoice.amountPaid,
        amountCredited: invoice.amountCredited,
        updatedDateUTC: invoice.updatedDateUTC,
        contact: invoice.contact ? {
          contactID: invoice.contact.contactID,
          name: invoice.contact.name
        } : undefined,
        lineItems: invoice.lineItems?.slice(0, 5).map((line: any) => ({
          description: line.description,
          quantity: line.quantity,
          unitAmount: line.unitAmount,
          lineAmount: line.lineAmount,
          taxAmount: line.taxAmount,
          discountRate: line.discountRate
        }))
      }));

      return {
        success: true,
        totalInvoices: invoicesResponse.invoices.length,
        invoicesShown: invoices.length,
        invoices
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get invoices'
      };
    }
  }
});

export const getXeroAccountsTool = tool({
  description: "Get chart of accounts from Xero including assets, liabilities, equity, revenue, and expense accounts.",
  inputSchema: z.object({
    where: z.string().optional().describe("Filter criteria (e.g., 'Status=\"ACTIVE\"' or 'Type=\"REVENUE\"')"),
    order: z.string().optional().describe("Sort order (e.g., 'Name ASC' or 'Code ASC')")
  }),
  execute: async ({ where, order }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      // Auto-refresh token if expired and get accounts
      const accountsResponse = await getAccounts(userId, userTokens.tenantId, { where, order });
      
      if (!accountsResponse || !accountsResponse.accounts) {
        return {
          success: false,
          error: "No accounts found"
        };
      }

      const accounts = accountsResponse.accounts.slice(0, 50).map((account: any) => ({
        accountID: account.accountID,
        code: account.code,
        name: account.name,
        type: account.type,
        bankAccountType: account.bankAccountType,
        description: account.description,
        taxType: account.taxType,
        enablePaymentsToAccount: account.enablePaymentsToAccount,
        showInExpenseClaims: account.showInExpenseClaims,
        class: account.class,
        status: account.status,
        systemAccount: account.systemAccount,
        reportingCode: account.reportingCode,
        reportingCodeName: account.reportingCodeName,
        hasAttachments: account.hasAttachments,
        updatedDateUTC: account.updatedDateUTC
      }));

      return {
        success: true,
        totalAccounts: accountsResponse.accounts.length,
        accountsShown: accounts.length,
        accounts
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get accounts'
      };
    }
  }
});

export const getXeroItemsTool = tool({
  description: "Get items/products from Xero including inventory items, services, and other sellable products.",
  inputSchema: z.object({
    where: z.string().optional().describe("Filter criteria (e.g., 'IsTrackedAsInventory==true' or 'IsSold==true')"),
    order: z.string().optional().describe("Sort order (e.g., 'Name ASC' or 'UpdatedDateUTC DESC')"),
    unitdp: z.number().optional().describe("Unit decimal places (default: 2)")
  }),
  execute: async ({ where, order, unitdp }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      // Auto-refresh token if expired and get items
      const itemsResponse = await getItems(userId, userTokens.tenantId, { where, order, unitdp });
      
      if (!itemsResponse || !itemsResponse.items) {
        return {
          success: false,
          error: "No items found"
        };
      }

      const items = itemsResponse.items.slice(0, 20).map((item: any) => ({
        itemID: item.itemID,
        code: item.code,
        name: item.name,
        description: item.description,
        purchaseDescription: item.purchaseDescription,
        isTrackedAsInventory: item.isTrackedAsInventory,
        isSold: item.isSold,
        isPurchased: item.isPurchased,
        totalCostPool: item.totalCostPool,
        quantityOnHand: item.quantityOnHand,
        updatedDateUTC: item.updatedDateUTC,
        salesDetails: item.salesDetails ? {
          unitPrice: item.salesDetails.unitPrice,
          accountCode: item.salesDetails.accountCode,
          taxType: item.salesDetails.taxType
        } : undefined,
        purchaseDetails: item.purchaseDetails ? {
          unitPrice: item.purchaseDetails.unitPrice,
          accountCode: item.purchaseDetails.accountCode,
          taxType: item.purchaseDetails.taxType
        } : undefined
      }));

      return {
        success: true,
        totalItems: itemsResponse.items.length,
        itemsShown: items.length,
        items
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get items'
      };
    }
  }
});

export const getXeroBankTransactionsTool = tool({
  description: "Get bank transactions from Xero including bank account transactions, deposits, withdrawals, and transfers.",
  inputSchema: z.object({
    page: z.number().optional().describe("Page number for pagination (default: 1)"),
    where: z.string().optional().describe("Filter criteria (e.g., 'Type=\"SPEND\"' or 'BankAccount.Code=\"090\"')"),
    order: z.string().optional().describe("Sort order (e.g., 'Date DESC' or 'UpdatedDateUTC DESC')")
  }),
  execute: async ({ page = 1, where, order }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      // Auto-refresh token if expired and get bank transactions
      const transactionsResponse = await getBankTransactions(userId, userTokens.tenantId, { page, where, order });
      
      if (!transactionsResponse || !transactionsResponse.bankTransactions) {
        return {
          success: false,
          error: "No bank transactions found"
        };
      }

      const transactions = transactionsResponse.bankTransactions.slice(0, 20).map((transaction: any) => ({
        bankTransactionID: transaction.bankTransactionID,
        type: transaction.type,
        status: transaction.status,
        date: transaction.date,
        reference: transaction.reference,
        currencyCode: transaction.currencyCode,
        currencyRate: transaction.currencyRate,
        subTotal: transaction.subTotal,
        totalTax: transaction.totalTax,
        total: transaction.total,
        updatedDateUTC: transaction.updatedDateUTC,
        bankAccount: transaction.bankAccount ? {
          accountID: transaction.bankAccount.accountID,
          code: transaction.bankAccount.code,
          name: transaction.bankAccount.name
        } : undefined,
        contact: transaction.contact ? {
          contactID: transaction.contact.contactID,
          name: transaction.contact.name
        } : undefined,
        lineItems: transaction.lineItems?.slice(0, 3).map((line: any) => ({
          description: line.description,
          quantity: line.quantity,
          unitAmount: line.unitAmount,
          lineAmount: line.lineAmount,
          taxAmount: line.taxAmount,
          accountCode: line.accountCode
        }))
      }));

      return {
        success: true,
        totalTransactions: transactionsResponse.bankTransactions.length,
        transactionsShown: transactions.length,
        transactions
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get bank transactions'
      };
    }
  }
});

export const getXeroProfitAndLossTool = tool({
  description: "Get Xero profit and loss report showing revenue, expenses, and net profit/loss over a specified period. Useful for financial analysis and reporting.",
  inputSchema: z.object({
    fromDate: z.string().optional().describe("Start date for the report (YYYY-MM-DD format). If not provided, defaults to start of current financial year."),
    toDate: z.string().optional().describe("End date for the report (YYYY-MM-DD format). If not provided, defaults to current date."),
    periods: z.number().optional().describe("Number of periods to compare (1-12). Default is 1 for single period."),
    timeframe: z.enum(['MONTH', 'QUARTER', 'YEAR']).optional().describe("Time frame for the report periods. Default is MONTH."),
    standardLayout: z.boolean().optional().describe("Use standard layout format (true) or detailed layout (false). Default is true."),
    paymentsOnly: z.boolean().optional().describe("Show only cash-based transactions (true) or accrual-based (false). Default is false.")
  }),
  execute: async ({ fromDate, toDate, periods, timeframe, standardLayout, paymentsOnly }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      const reportResponse = await getProfitAndLossReport(userId, userTokens.tenantId, {
        fromDate,
        toDate,
        periods,
        timeframe,
        standardLayout,
        paymentsOnly
      });
      
      return {
        success: true,
        report: reportResponse
      };
    } catch (error) {
      console.error('Error getting profit and loss report:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get profit and loss report'
      };
    }
  }
});

export const getXeroBalanceSheetTool = tool({
  description: "Get Xero balance sheet report showing assets, liabilities, and equity at a specific date. Useful for understanding financial position and net worth.",
  inputSchema: z.object({
    date: z.string().optional().describe("Date for the balance sheet report (YYYY-MM-DD format). If not provided, defaults to current date."),
    periods: z.number().optional().describe("Number of periods to compare (1-12). Default is 1 for single period."),
    timeframe: z.enum(['MONTH', 'QUARTER', 'YEAR']).optional().describe("Time frame for the report periods. Default is MONTH."),
    trackingOptionID1: z.string().optional().describe("The tracking option 1 for the balance sheet report"),
    trackingOptionID2: z.string().optional().describe("The tracking option 2 for the balance sheet report"),
    standardLayout: z.boolean().optional().describe("Use standard layout format (true) or detailed layout (false). Default is true."),
    paymentsOnly: z.boolean().optional().describe("Show only cash-based transactions (true) or accrual-based (false). Default is false.")
  }),
  execute: async ({ date, periods, timeframe, trackingOptionID1, trackingOptionID2, standardLayout, paymentsOnly }) => {
    try {
      // Get the current user ID from session
      const { getServerSession } = await import('next-auth');
      const { authOptions } = await import('@/lib/auth');
      const session = await getServerSession(authOptions);
      
      if (!session?.user?.email) {
        return {
          success: false,
          error: "Authentication required. Please log in to use Xero tools."
        };
      }

      // Get user ID from database
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true }
      });

      if (!user) {
        return {
          success: false,
          error: "User not found. Please contact support."
        };
      }

      const userId = user.id;
      
      // Get the connected tenant ID from user's tokens
      const userTokens = await prisma.xeroToken.findFirst({
        where: { userId }
      });
      if (!userTokens) {
        return {
          success: false,
          error: "No Xero connection found. Please connect to Xero first in your profile settings."
        };
      }
      
      const reportResponse = await getBalanceSheetReport(userId, userTokens.tenantId, {
        date,
        periods,
        timeframe,
        trackingOptionID1,
        trackingOptionID2,
        standardLayout,
        paymentsOnly
      });
      
      return {
        success: true,
        report: reportResponse
      };
    } catch (error) {
      console.error('Error getting balance sheet report:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get balance sheet report'
      };
    }
  }
});
