
import React from 'react';

interface LoaderProps {
  message: string;
}

export default function Loader({ message }: LoaderProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 bg-white rounded-xl shadow-md border border-slate-200/80">
      <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      <p className="mt-4 text-slate-600 font-medium">{message}</p>
    </div>
  );
}
