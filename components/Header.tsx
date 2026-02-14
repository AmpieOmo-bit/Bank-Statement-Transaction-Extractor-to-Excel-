
import React from 'react';

const FileSpreadsheetIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <path d="M12 18h-1v-6h1" />
        <path d="M9 18h-1v-6h1" />
        <path d="M15 12v6" />
        <path d="M18 18h-1v-6h1" />
        <path d="M8 15h10" />
    </svg>
);


export default function Header() {
  return (
    <header className="bg-white/80 backdrop-blur-md shadow-sm sticky top-0 z-10">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center space-x-3">
            <FileSpreadsheetIcon />
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
              Statement Converter
            </h1>
        </div>
      </div>
    </header>
  );
}
