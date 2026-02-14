
import React, { useState, useMemo, ChangeEvent, useEffect, useRef } from 'react';
import { Transaction } from '../types';
import { exportToCsv, exportToXlsx, exportToJson } from '../utils/csvHelper';
import { ACCOUNTING_CATEGORIES } from '../constants';
import { suggestCategory, bulkSuggestCategories } from '../services/geminiService';

interface TransactionTableProps {
  transactions: Transaction[];
  onReset: () => void;
  onUpdateSingleTransaction: (transaction: Transaction) => void;
  onBulkCategoryUpdate: (ids: Set<number>, category: string) => void;
  commonPatterns?: string[];
}

type SortDirection = 'ascending' | 'descending';
interface SortConfig {
  key: keyof Omit<Transaction, 'id' | 'fileName' | 'pageNumber'>;
  direction: SortDirection;
}

const UploadAnotherIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
        <path d="M5.5 13a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 13H11V9.414l-1.293 1.293a1 1 0 01-1.414-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L13 9.414V13H5.5z" />
        <path d="M9 13h2v5a1 1 0 11-2 0v-5z" />
    </svg>
);

const SparklesIcon = ({ className = "h-5 w-5 mr-2 text-blue-500" }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm0 10a1 1 0 011 1v1h1a1 1 0 110 2H6v1a1 1 0 11-2 0v-1H3a1 1 0 110-2h1v-1a1 1 0 011-1zM12 2a1 1 0 01.967.744L14.146 7.2l4.5.243a1 1 0 01.54 1.835l-3.48 3.033.944 4.826a1 1 0 01-1.48 1.054L10 15.347l-4.17 2.613a1 1 0 01-1.48-1.054l.944-4.826-3.48-3.033a1 1 0 01.54-1.835l4.5-.243L9.033 2.744A1 1 0 0110 2h2z" clipRule="evenodd" />
    </svg>
);

const ChevronDownIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 ml-1 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
  </svg>
);

const SearchIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
);

const SortIcon = ({ direction, isSorting }: { direction: SortDirection | null; isSorting: boolean }) => {
    const iconClass = `h-4 w-4 ml-1 transition-opacity ${isSorting ? 'text-slate-600 opacity-100' : 'text-slate-400 opacity-0 group-hover:opacity-100'}`;

    if (direction === 'ascending') {
        return (
            <svg xmlns="http://www.w3.org/2000/svg" className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
            </svg>
        );
    }
    if (direction === 'descending') {
        return (
            <svg xmlns="http://www.w3.org/2000/svg" className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
        );
    }
    return (
        <svg xmlns="http://www.w3.org/2000/svg" className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
        </svg>
    );
};


const EditableCell = ({ value, onChange }: { value: string | number | null, onChange: (newValue: string) => void }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [currentValue, setCurrentValue] = useState(value);

    const handleBlur = () => {
        setIsEditing(false);
        onChange(String(currentValue ?? ''));
    };

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        setCurrentValue(e.target.value);
    };

    if (isEditing) {
        return (
            <input
                type="text"
                value={currentValue ?? ''}
                onChange={handleChange}
                onBlur={handleBlur}
                autoFocus
                className="w-full bg-white px-2 py-1 border border-blue-400 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
        );
    }

    return (
        <div onClick={() => setIsEditing(true)} className="w-full h-full px-2 py-1 cursor-pointer rounded-md hover:bg-slate-100">
            {value}
        </div>
    );
};


export default function TransactionTable({ transactions, onReset, onUpdateSingleTransaction, onBulkCategoryUpdate, commonPatterns }: TransactionTableProps) {
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [bulkCategory, setBulkCategory] = useState<string>('Uncategorized');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<SortConfig | null>({ key: 'date', direction: 'descending' });
  const [isBulkCategorizing, setIsBulkCategorizing] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // State for AI category suggestions
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [isSuggestionLoading, setIsSuggestionLoading] = useState(false);
  const categoryPopoverRef = useRef<HTMLDivElement>(null);
  const editingCategoryIdRef = useRef<number | null>(null);
  editingCategoryIdRef.current = editingCategoryId;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
      if (categoryPopoverRef.current && !categoryPopoverRef.current.contains(event.target as Node)) {
        setEditingCategoryId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx =>
        tx.description.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [transactions, searchTerm]);

  const { debitTransactions, creditTransactions } = useMemo(() => {
      const debits: Transaction[] = [];
      const credits: Transaction[] = [];
      filteredTransactions.forEach(tx => {
          if (tx.debit !== null && tx.debit > 0) {
              debits.push(tx);
          } else {
              credits.push(tx);
          }
      });

      const sortFunction = (a: Transaction, b: Transaction) => {
        if (!sortConfig) return 0;

        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];

        if (aValue === null) return sortConfig.direction === 'ascending' ? -1 : 1;
        if (bValue === null) return sortConfig.direction === 'ascending' ? 1 : -1;

        let comparison = 0;
        if (sortConfig.key === 'date') {
            const dateA = new Date(aValue as string).getTime();
            const dateB = new Date(bValue as string).getTime();
            if (isNaN(dateA) && isNaN(dateB)) comparison = 0;
            else if (isNaN(dateA)) comparison = 1;
            else if (isNaN(dateB)) comparison = -1;
            else comparison = dateA - dateB;
        } else if (typeof aValue === 'number' && typeof bValue === 'number') {
            comparison = aValue - bValue;
        } else {
            const strA = String(aValue).toLowerCase();
            const strB = String(bValue).toLowerCase();
            comparison = strA.localeCompare(strB);
        }

        if (comparison === 0) {
            const dateA = new Date(a.date).getTime();
            const dateB = new Date(b.date).getTime();
            return dateB - dateA;
        }

        return sortConfig.direction === 'ascending' ? comparison : -comparison;
      };

      if (sortConfig) {
          debits.sort(sortFunction);
          credits.sort(sortFunction);
      }

      return { debitTransactions: debits, creditTransactions: credits };
  }, [filteredTransactions, sortConfig]);


  const { totalDebit, totalCredit, netChange } = useMemo(() => {
    const totals = transactions.reduce(
      (acc, tx) => {
        acc.debit += tx.debit || 0;
        acc.credit += tx.credit || 0;
        return acc;
      },
      { debit: 0, credit: 0 }
    );
    return {
      totalDebit: totals.debit,
      totalCredit: totals.credit,
      netChange: totals.credit - totals.debit,
    };
  }, [transactions]);


  const handleFieldChange = (tx: Transaction, field: keyof Transaction, value: string | number) => {
      let finalValue = value;
      if (field === 'debit' || field === 'credit') {
        finalValue = value === '' ? null : parseFloat(String(value));
        if (isNaN(finalValue as number)) finalValue = null;
      }
      const updatedTx = { ...tx, [field]: finalValue };
      onUpdateSingleTransaction(updatedTx);
  };

  const handleSelectRow = (id: number) => {
    const newSelection = new Set(selectedRows);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedRows(newSelection);
  };

  const handleSelectAll = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allIds = new Set(filteredTransactions.map(tx => tx.id));
      setSelectedRows(allIds);
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleApplyBulkUpdate = () => {
    onBulkCategoryUpdate(selectedRows, bulkCategory);
    setSelectedRows(new Set());
  };
  
  const requestSort = (key: keyof Omit<Transaction, 'id' | 'fileName' | 'pageNumber'>) => {
    let direction: SortDirection = 'ascending';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
        direction = 'descending';
    } else if (!sortConfig || sortConfig.key !== key) {
        if (key === 'date' || key === 'debit' || key === 'credit') {
            direction = 'descending';
        }
    }
    setSortConfig({ key, direction });
  };

  const handleCategoryClick = async (tx: Transaction) => {
    if (editingCategoryId === tx.id) {
      setEditingCategoryId(null);
      return;
    }
    
    setEditingCategoryId(tx.id);
    setIsSuggestionLoading(true);
    setSuggestion(null);

    const suggestedCategory = await suggestCategory(tx.description, ACCOUNTING_CATEGORIES);
    
    if (editingCategoryIdRef.current === tx.id) {
      setSuggestion(suggestedCategory);
      setIsSuggestionLoading(false);
    }
  };

  const handleCategorySelect = (tx: Transaction, category: string) => {
    handleFieldChange(tx, 'category', category);
    setEditingCategoryId(null);
  };

  const handleAutoCategorizeAll = async () => {
    const toCategorize = transactions.filter(tx => tx.category === 'Uncategorized');
    if (toCategorize.length === 0) return;

    setIsBulkCategorizing(true);
    try {
        const results = await bulkSuggestCategories(
            toCategorize.map(tx => ({ id: tx.id, description: tx.description })),
            ACCOUNTING_CATEGORIES
        );

        results.forEach(res => {
            const tx = transactions.find(t => t.id === res.id);
            if (tx) {
                handleFieldChange(tx, 'category', res.category);
            }
        });
    } catch (err) {
        console.error("Auto-categorization failed", err);
    } finally {
        setIsBulkCategorizing(false);
    }
  };

  const isAllSelected = filteredTransactions.length > 0 && selectedRows.size === filteredTransactions.length;
  
  const renderSortableHeader = (label: string, key: keyof Omit<Transaction, 'id' | 'fileName' | 'pageNumber'>, align: 'left' | 'right' = 'left') => {
    const isSorting = sortConfig?.key === key;
    const direction = isSorting ? sortConfig.direction : null;
    const justification = align === 'right' ? 'justify-end' : 'justify-start';
    
    return (
        <th scope="col" className={`px-4 py-3 cursor-pointer group text-${align}`} onClick={() => requestSort(key)}>
            <div className={`flex items-center ${justification}`}>
                <span>{label}</span>
                <SortIcon direction={direction} isSorting={isSorting} />
            </div>
        </th>
    );
  };

  const renderRow = (tx: Transaction) => (
    <tr 
      key={tx.id} 
      className={`border-b border-slate-200 transition-colors ${selectedRows.has(tx.id) ? 'bg-blue-100' : 'bg-white hover:bg-slate-50'}`}
    >
      <td className="p-2 text-center">
        <input 
          type="checkbox" 
          className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
          checked={selectedRows.has(tx.id)}
          onChange={() => handleSelectRow(tx.id)}
          aria-label={`Select transaction ${tx.id}`}
        />
      </td>
      <td className="px-2 py-1 w-32"><EditableCell value={tx.date} onChange={(val) => handleFieldChange(tx, 'date', val)} /></td>
      <td className="px-2 py-1"><EditableCell value={tx.description} onChange={(val) => handleFieldChange(tx, 'description', val)} /></td>
      <td className="px-2 py-1 font-mono text-right w-32 text-red-600">
        <EditableCell value={tx.debit !== null ? tx.debit.toFixed(2) : ''} onChange={(val) => handleFieldChange(tx, 'debit', val)} />
      </td>
      <td className="px-2 py-1 font-mono text-right w-32 text-green-600">
        <EditableCell value={tx.credit !== null ? tx.credit.toFixed(2) : ''} onChange={(val) => handleFieldChange(tx, 'credit', val)} />
      </td>
      <td className="px-2 py-1 w-48 relative">
        <button
          onClick={() => handleCategoryClick(tx)}
          className="w-full text-left bg-transparent px-2 py-1.5 border border-transparent hover:border-slate-300 focus:border-blue-500 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 flex justify-between items-center"
        >
          <span>{tx.category}</span>
          <ChevronDownIcon />
        </button>
        {editingCategoryId === tx.id && (
          <div
            ref={categoryPopoverRef}
            className="absolute left-0 mt-1 w-56 bg-white rounded-lg shadow-2xl py-2 z-20 border border-slate-200/80"
          >
            {isSuggestionLoading && (
              <div className="px-4 py-3 text-sm text-slate-500 flex items-center">
                <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                Getting AI suggestion...
              </div>
            )}
            {!isSuggestionLoading && suggestion && (
              <>
                <div className="px-3 pb-2">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Suggested</h4>
                  <button
                    onClick={() => handleCategorySelect(tx, suggestion!)}
                    className="w-full text-left mt-1 flex items-center px-3 py-2 text-sm font-semibold text-blue-800 bg-blue-100 hover:bg-blue-200 rounded-md transition-colors"
                  >
                    <SparklesIcon className="h-4 w-4 mr-2" />
                    {suggestion}
                  </button>
                </div>
                <div className="border-t border-slate-200 my-1"></div>
              </>
            )}
            <div className="max-h-60 overflow-y-auto px-1">
              {ACCOUNTING_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => handleCategorySelect(tx, cat)}
                  className={`w-full text-left block px-3 py-1.5 text-sm rounded-md ${tx.category === cat ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}
      </td>
      <td className="px-4 py-1 w-48 text-slate-500 text-xs truncate">
        <div title={`${tx.fileName}, Page ${tx.pageNumber}`}>
            <span className="font-medium block truncate">{tx.fileName}</span>
            <span>Page {tx.pageNumber}</span>
        </div>
      </td>
    </tr>
  );


  return (
    <div className="bg-white p-4 sm:p-6 rounded-xl shadow-lg border border-slate-200/80 w-full">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-4">
        <div className="flex-shrink-0">
          <h2 className="text-xl font-semibold text-slate-800">Extracted Transactions</h2>
          <p className="text-slate-500 text-sm mt-1">{filteredTransactions.length} of {transactions.length} transactions shown.</p>
        </div>
        <div className="flex items-center space-x-2 w-full sm:w-auto">
            <div className="relative flex-grow sm:flex-grow-0 sm:w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <SearchIcon />
                </div>
                <input
                    type="text"
                    placeholder="Search descriptions..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="block w-full bg-slate-100/70 border border-slate-300 rounded-lg py-2 pl-10 pr-3 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                />
            </div>
          <button
            onClick={onReset}
            className="flex items-center justify-center px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-lg hover:bg-slate-200 transition-colors text-sm"
          >
            <UploadAnotherIcon />
            <span className="hidden sm:inline">New</span>
          </button>
          <button
            onClick={handleAutoCategorizeAll}
            disabled={isBulkCategorizing || transactions.filter(t => t.category === 'Uncategorized').length === 0}
            className={`flex items-center justify-center px-4 py-2 font-semibold rounded-lg transition-all text-sm shadow-sm ${
                isBulkCategorizing 
                    ? 'bg-blue-50 text-blue-400 cursor-not-allowed' 
                    : 'bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed'
            }`}
          >
            {isBulkCategorizing ? (
                <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mr-2"></div>
            ) : (
                <SparklesIcon className="h-4 w-4 mr-2" />
            )}
            <span className="hidden sm:inline">Auto-Categorize</span>
          </button>
          <div className="relative" ref={exportMenuRef}>
            <button
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors text-sm shadow-sm"
            >
              Export
              <ChevronDownIcon />
            </button>
            {isExportMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-20 border border-slate-200">
                <a
                  href="#"
                  onClick={(e) => { e.preventDefault(); exportToCsv('transactions.csv', transactions); setIsExportMenuOpen(false); }}
                  className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  As CSV
                </a>
                <a
                  href="#"
                  onClick={(e) => { e.preventDefault(); exportToXlsx('transactions.xlsx', transactions); setIsExportMenuOpen(false); }}
                  className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  As Excel (.xlsx)
                </a>
                <a
                  href="#"
                  onClick={(e) => { e.preventDefault(); exportToJson('transactions.json', transactions); setIsExportMenuOpen(false); }}
                  className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  As JSON
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {commonPatterns && commonPatterns.length > 0 && (
        <div className="mb-4 p-4 bg-blue-50/70 border border-blue-200 rounded-lg">
          <h3 className="font-semibold text-slate-800 flex items-center text-base">
            <SparklesIcon />
            AI-Powered Insight
          </h3>
          <p className="text-sm text-slate-600 mt-1 pl-7">
            Common transaction patterns have been identified to help you with categorization:
          </p>
          <div className="flex flex-wrap gap-2 mt-3 pl-7">
            {commonPatterns.map((pattern, index) => (
              <span key={index} className="px-2.5 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                {pattern}
              </span>
            ))}
          </div>
        </div>
      )}

      {selectedRows.size > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 my-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-medium text-sm text-blue-800">{selectedRows.size} transaction(s) selected</span>
          <div className="flex items-center gap-2">
            <select
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              className="bg-white border border-slate-300 rounded-md shadow-sm px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            >
              {ACCOUNTING_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
            <button onClick={handleApplyBulkUpdate} className="px-3 py-1.5 bg-blue-600 text-white text-sm font-semibold rounded-md hover:bg-blue-700">Apply</button>
            <button onClick={() => setSelectedRows(new Set())} className="px-3 py-1.5 bg-slate-200 text-slate-700 text-sm font-semibold rounded-md hover:bg-slate-300">Cancel</button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto relative border border-slate-200 rounded-lg">
        <table className="w-full text-sm text-left text-slate-600">
          <thead className="text-xs text-slate-700 uppercase bg-slate-100/80">
            <tr>
              <th scope="col" className="p-2 w-10 text-center">
                <input 
                  type="checkbox" 
                  className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                  aria-label="Select all transactions"
                />
              </th>
              {renderSortableHeader('Date', 'date')}
              {renderSortableHeader('Description', 'description')}
              {renderSortableHeader('Money Out', 'debit', 'right')}
              {renderSortableHeader('Money In', 'credit', 'right')}
              {renderSortableHeader('Category', 'category')}
              <th scope="col" className="px-4 py-3 text-left">Source</th>
            </tr>
          </thead>
          
          <tbody>
            {debitTransactions.length > 0 && (
                <>
                    <tr className="bg-slate-100/80">
                        <th colSpan={7} className="px-4 py-2 text-left text-sm font-semibold text-slate-700 tracking-wide">
                            Debits / Money Out
                        </th>
                    </tr>
                    {debitTransactions.map(renderRow)}
                </>
            )}

            {creditTransactions.length > 0 && (
                 <>
                    <tr className="bg-slate-100/80">
                        <th colSpan={7} className="px-4 py-2 text-left text-sm font-semibold text-slate-700 tracking-wide">
                            Credits / Money In
                        </th>
                    </tr>
                    {creditTransactions.map(renderRow)}
                </>
            )}
            
            {filteredTransactions.length === 0 && (
                <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-500 bg-white">
                        <h3 className="font-semibold text-lg">No Transactions Found</h3>
                        <p>Try adjusting your search filter or upload a new file.</p>
                    </td>
                </tr>
            )}
          </tbody>

          <tfoot className="text-sm font-semibold text-slate-800 bg-slate-100">
            <tr>
                <td colSpan={3} className="px-4 py-3 text-right">Totals</td>
                <td className="px-4 py-3 text-right font-mono text-red-600">{totalDebit.toFixed(2)}</td>
                <td className="px-4 py-3 text-right font-mono text-green-700">{totalCredit.toFixed(2)}</td>
                <td colSpan={2} className="px-4 py-3">Net Change: <span className={`font-mono ${netChange >= 0 ? 'text-green-700' : 'text-red-700'}`}>{netChange.toFixed(2)}</span></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
