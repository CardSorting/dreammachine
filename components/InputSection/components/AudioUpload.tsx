/**
 * Audio file upload component
 * Handles file selection and display with drag-and-drop support
 */

import React, { useRef, useState, useCallback } from 'react';
import { TAB_CONFIG, INPUT_TABS } from '../constants';
import { formatFileSize } from '../utils';

interface AudioUploadProps {
  file: File | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const AudioUpload: React.FC<AudioUploadProps> = React.memo(({ file, onFileChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const config = TAB_CONFIG[INPUT_TABS.AUDIO];

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelect = useCallback((selectedFile: File) => {
    // Create a synthetic event to match the expected signature
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(selectedFile);
    
    const syntheticEvent = {
      target: {
        files: dataTransfer.files,
      },
    } as React.ChangeEvent<HTMLInputElement>;
    
    onFileChange(syntheticEvent);
  }, [onFileChange]);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      // Check if it's an audio file
      if (droppedFile.type.startsWith('audio/')) {
        handleFileSelect(droppedFile);
      }
    }
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set dragging to false if we're leaving the drop zone
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false);
    }
  }, []);

  return (
    <div
      className={`w-full h-48 border-2 border-dashed rounded-xl transition-colors flex flex-col items-center justify-center cursor-pointer group ${
        isDragging
          ? 'border-indigo-500 bg-indigo-50'
          : 'border-stone-300 bg-stone-50 hover:bg-stone-100'
      }`}
      onClick={handleClick}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-label={config.placeholder}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileChange}
        accept="audio/*"
        className="hidden"
        aria-label="Upload audio file"
      />
      
      <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
        <svg
          className="w-8 h-8 text-indigo-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
          />
        </svg>
      </div>

      {file ? (
        <div className="text-center px-4">
          <p className="font-semibold text-indigo-600 break-all">{file.name}</p>
          <p className="text-sm text-stone-500 mt-1">{formatFileSize(file.size)}</p>
          <p className="text-xs text-stone-400 mt-2">Click to change file</p>
        </div>
      ) : (
        <div className="text-center">
          <p className="font-semibold text-stone-600">
            {isDragging ? 'Drop audio file here' : config.placeholder}
          </p>
          <p className="text-sm text-stone-400 mt-1">
            {isDragging ? '' : `${config.acceptedFormats} • Drag and drop or click to upload`}
          </p>
        </div>
      )}
    </div>
  );
});

AudioUpload.displayName = 'AudioUpload';
