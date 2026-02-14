
import React, { useState, useCallback, DragEvent } from 'react';

interface PdfUploaderProps {
  onFileUpload: (files: File[]) => void;
  error: string | null;
}

const AlertIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.21 3.03-1.742 3.03H4.42c-1.532 0-2.492-1.696-1.742-3.03l5.58-9.92zM10 13a1 1 0 110-2 1 1 0 010 2zm-1-4a1 1 0 011-1h.01a1 1 0 110 2H10a1 1 0 01-1-1z" clipRule="evenodd" />
    </svg>
);

const UploadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
    </svg>
);


export default function PdfUploader({ onFileUpload, error }: PdfUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(Array.from(e.target.files));
    }
  };

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileUpload(Array.from(e.dataTransfer.files));
    }
  }, [onFileUpload]);

  return (
    <div className="bg-white p-6 sm:p-8 rounded-xl shadow-md border border-slate-200/80">
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold text-slate-700">Upload Your Statement(s)</h2>
        <p className="text-slate-500 mt-1">Convert PDFs, scans, or photos into a workable spreadsheet.</p>
      </div>
      
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg relative mb-6 flex items-center" role="alert">
          <AlertIcon />
          <span className="block sm:inline">{error}</span>
        </div>
      )}

      <div
        className={`relative border-2 border-dashed rounded-lg p-10 text-center transition-colors duration-200 ${
          isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
        }`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <input
          type="file"
          id="file-upload"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          accept=".pdf,.png,.jpg,.jpeg"
          onChange={handleFileChange}
          multiple
        />
        <label htmlFor="file-upload" className="flex flex-col items-center justify-center space-y-2 cursor-pointer">
            <UploadIcon />
            <p className="text-slate-600">
                <span className="font-semibold text-blue-600">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-slate-500">PDF, PNG, JPG supported</p>
        </label>
      </div>

       <div className="mt-8 text-xs text-slate-500 text-center flex flex-col items-center gap-2">
        <div className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 border border-blue-100">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Gemini 3 Pro Vision enabled for bad scans
        </div>
        <p><strong className="font-medium text-slate-600">Privacy Note:</strong> Your files are processed locally in your browser and are never sent to our servers.</p>
      </div>
    </div>
  );
}
