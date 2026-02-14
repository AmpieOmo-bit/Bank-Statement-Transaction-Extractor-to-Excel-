import { Transaction } from '../types';

// This assumes XLSX is available globally from the script tag in index.html
declare const XLSX: any;

function triggerDownload(blob: Blob, filename: string) {
    const link = document.createElement('a');
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }
}


// --- CSV Export ---
function escapeCsvCell(cellData: any): string {
  const stringValue = cellData === null || cellData === undefined ? '' : String(cellData);
  if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportToCsv(filename: string, data: Transaction[]) {
  const headers = ['Date', 'Description', 'Debit', 'Credit', 'Category', 'Source File', 'Source Page'];
  const csvRows = [headers.join(',')];

  data.forEach(tx => {
    const row = [
      escapeCsvCell(tx.date),
      escapeCsvCell(tx.description),
      escapeCsvCell(tx.debit),
      escapeCsvCell(tx.credit),
      escapeCsvCell(tx.category),
      escapeCsvCell(tx.fileName),
      escapeCsvCell(tx.pageNumber)
    ];
    csvRows.push(row.join(','));
  });

  const csvString = csvRows.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

// --- JSON Export ---
export function exportToJson(filename: string, data: Transaction[]) {
    const jsonString = JSON.stringify(data.map(tx => ({
        date: tx.date,
        description: tx.description,
        debit: tx.debit,
        credit: tx.credit,
        category: tx.category,
        fileName: tx.fileName,
        pageNumber: tx.pageNumber,
    })), null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
    triggerDownload(blob, filename);
}

// --- XLSX (Excel) Export ---
export function exportToXlsx(filename: string, data: Transaction[]) {
    const worksheetData = data.map(tx => ({
        Date: tx.date,
        Description: tx.description,
        Debit: tx.debit,
        Credit: tx.credit,
        Category: tx.category,
        'Source File': tx.fileName,
        'Source Page': tx.pageNumber,
    }));
    
    const ws = XLSX.utils.json_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Transactions");
    
    // This creates a file in memory, which we then convert to a Blob
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], {type: 'application/octet-stream'});
    triggerDownload(blob, filename);
}
