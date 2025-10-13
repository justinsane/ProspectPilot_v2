import path from 'node:path';
import fs from 'node:fs';
import * as XLSX from 'xlsx';

export type FirmRow = {
  name: string;
  city: string;
  state: string;
  crd: number;
  websiteUrl?: string;
};

// Flexible column alias mapper
const ALIASES = {
  name: ['Primary Business Name', 'Legal Name', 'Firm Legal Name', 'Firm Name'],
  crd: ['Organization CRD#', 'Firm CRD Number', 'CRD Number', 'Firm CRD'],
  city: ['Main Office City', 'City'],
  state: ['Main Office State', 'State', 'ST'],
  website: ['Website Address', 'Website', 'Web Address', 'Firm Website'],
};

let CACHE: FirmRow[] | null = null;

function findColumnIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const index = headers.findIndex(
      h => h.toLowerCase().trim() === alias.toLowerCase().trim()
    );
    if (index !== -1) return index;
  }
  return -1;
}

export function loadFirmIndex(): FirmRow[] {
  if (CACHE) return CACHE;

  try {
    const filePath = path.join(process.cwd(), 'data', 'ia09022025.xlsx');
    const workbook = XLSX.read(fs.readFileSync(filePath));
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<any>(sheet, { defval: '' });

    if (!json.length) {
      throw new Error('No data found in Excel file');
    }

    // Get headers from first row
    const headers = Object.keys(json[0]);

    // Find column indices using aliases
    const nameIndex = findColumnIndex(headers, ALIASES.name);
    const crdIndex = findColumnIndex(headers, ALIASES.crd);
    const cityIndex = findColumnIndex(headers, ALIASES.city);
    const stateIndex = findColumnIndex(headers, ALIASES.state);
    const websiteIndex = findColumnIndex(headers, ALIASES.website);

    if (nameIndex === -1 || crdIndex === -1) {
      throw new Error(
        `Required columns not found. Available headers: ${headers.join(', ')}`
      );
    }

    // Map data to FirmRow objects
    CACHE = json
      .map((row, index) => {
        const name = String(row[headers[nameIndex]] || '').trim();
        const crd =
          Number(String(row[headers[crdIndex]] || '').replace(/[^\d]/g, '')) ||
          0;
        const city =
          cityIndex !== -1 ? String(row[headers[cityIndex]] || '').trim() : '';
        const state =
          stateIndex !== -1
            ? String(row[headers[stateIndex]] || '').trim()
            : '';
        const websiteUrl =
          websiteIndex !== -1
            ? String(row[headers[websiteIndex]] || '').trim()
            : undefined;

        return { name, city, state, crd, websiteUrl };
      })
      .filter(row => row.name && row.crd > 0); // Filter out invalid rows

    console.log(`Loaded ${CACHE.length} firms from Excel file`);
    return CACHE;
  } catch (error) {
    console.error('Error loading firm index:', error);
    throw new Error(
      `Failed to load firm data: ${
        error instanceof Error ? error.message : 'Unknown error'
      }`
    );
  }
}
