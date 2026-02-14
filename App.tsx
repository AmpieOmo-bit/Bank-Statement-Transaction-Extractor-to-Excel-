
import React, { useState, useCallback } from 'react';
import { AppState, Transaction } from './types';
import Header from './components/Header';
import PdfUploader from './components/PdfUploader';
import TransactionTable from './components/TransactionTable';
import Loader from './components/Loader';
import { parsePdfText, pdfToImages } from './services/pdfParser';
import { extractTransactionsMultimodal, identifyCommonPatterns, ExtractionInput } from './services/geminiService';

export default function App() {
  const [appState, setAppState] = useState<AppState>(AppState.UPLOADING);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [commonPatterns, setCommonPatterns] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>('');

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = useCallback(async (files: File[]) => {
    setAppState(AppState.PROCESSING);
    setError(null);
    setCommonPatterns([]);
    setProcessingStatus('Reading files...');

    try {
      const input: ExtractionInput = {
        text: '',
        images: []
      };

      for (const file of files) {
        if (file.type === 'application/pdf') {
          setProcessingStatus(`Analyzing PDF: ${file.name}...`);
          const textContent = await parsePdfText(file);
          
          // If text is too short, it's likely a bad scan or purely image-based
          if (textContent.trim().length < 100) {
            setProcessingStatus(`Deep scanning (Vision) for ${file.name}...`);
            const pageImages = await pdfToImages(file);
            input.images!.push(...pageImages.map(img => ({
              ...img,
              fileName: file.name
            })));
          } else {
            input.text += `\n\n--- NEW STATEMENT: ${file.name} ---\n\n${textContent}`;
          }
        } else if (file.type.startsWith('image/')) {
          setProcessingStatus(`Processing photo: ${file.name}...`);
          const base64 = await fileToBase64(file);
          input.images!.push({
            data: base64,
            mimeType: file.type,
            fileName: file.name,
            pageNumber: 1
          });
        }
      }

      setProcessingStatus('AI is thinking & extracting tables... (this can take a moment for large files)');
      const extractedData = await extractTransactionsMultimodal(input);
      
      const processedTransactions = extractedData.map((tx, index) => ({
        ...tx,
        id: index,
        category: 'Uncategorized',
      }));
      
      setTransactions(processedTransactions);

      if (processedTransactions.length > 0) {
        const descriptions = processedTransactions.map(tx => tx.description);
        const patterns = await identifyCommonPatterns(descriptions);
        setCommonPatterns(patterns);
      }

      setAppState(AppState.VIEWING);
    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Failed to process. ${errorMessage}`);
      setAppState(AppState.UPLOADING);
    }
  }, []);

  const handleReset = useCallback(() => {
    setAppState(AppState.UPLOADING);
    setTransactions([]);
    setCommonPatterns([]);
    setError(null);
  }, []);

  const updateSingleTransaction = (updatedTx: Transaction) => {
    setTransactions(prev => 
      prev.map(tx => tx.id === updatedTx.id ? updatedTx : tx)
    );
  };

  const handleBulkCategoryUpdate = (ids: Set<number>, category: string) => {
    setTransactions(prev => 
      prev.map(tx => 
        ids.has(tx.id) ? { ...tx, category } : tx
      )
    );
  };

  const renderContent = () => {
    switch (appState) {
      case AppState.UPLOADING:
        return <PdfUploader onFileUpload={handleFileUpload} error={error} />;
      case AppState.PROCESSING:
        return <Loader message={processingStatus || "Analyzing with AI Thinking mode..."} />;
      case AppState.VIEWING:
        return (
          <TransactionTable 
            transactions={transactions} 
            onReset={handleReset} 
            onUpdateSingleTransaction={updateSingleTransaction} 
            onBulkCategoryUpdate={handleBulkCategoryUpdate}
            commonPatterns={commonPatterns} 
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/50 font-sans text-slate-800">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}
