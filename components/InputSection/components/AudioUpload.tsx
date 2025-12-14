/**
 * Audio file upload component
 * Handles file selection and display with drag-and-drop support
 * Includes comprehensive validation for file type and size
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { TAB_CONFIG, INPUT_TABS } from '../constants';
import { formatFileSize } from '../utils';

interface AudioUploadProps {
  file: File | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onError?: (error: string) => void;
}

// Validation constants matching server-side validation
const MAX_AUDIO_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm'];
const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.webm', '.mpeg', '.m4a', '.aac'];

/**
 * Gets file extension from filename
 */
function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot >= 0 ? filename.substring(lastDot).toLowerCase() : '';
}

/**
 * Validates audio file type by checking MIME type or file extension
 */
function isValidAudioType(file: File): boolean {
  // Check MIME type first
  if (file.type && ALLOWED_AUDIO_TYPES.includes(file.type)) {
    return true;
  }
  
  // Fallback to file extension if MIME type is missing or not recognized
  const extension = getFileExtension(file.name);
  return ALLOWED_AUDIO_EXTENSIONS.some(ext => extension === ext || extension.startsWith(ext));
}

/**
 * Validates audio file and returns error message if invalid
 */
function validateAudioFile(file: File): string | null {
  // Check file type
  if (!isValidAudioType(file)) {
    const allowedTypes = ALLOWED_AUDIO_TYPES.map(t => t.split('/')[1].toUpperCase()).join(', ');
    return `Invalid file type. Allowed types: ${allowedTypes}`;
  }

  // Check file size
  if (file.size > MAX_AUDIO_SIZE) {
    const maxSizeMB = (MAX_AUDIO_SIZE / 1024 / 1024).toFixed(0);
    return `File size exceeds maximum of ${maxSizeMB}MB`;
  }

  // Check if file is empty
  if (file.size === 0) {
    return 'File is empty';
  }

  return null;
}

export const AudioUpload: React.FC<AudioUploadProps> = React.memo(({ file, onFileChange, onError }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const config = TAB_CONFIG[INPUT_TABS.AUDIO];

  // Clear error when file changes (e.g., when form is reset or valid file is set)
  useEffect(() => {
    if (file) {
      setError(null);
    }
  }, [file]);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelect = useCallback((selectedFile: File) => {
    // Clear previous errors
    setError(null);

    // Validate file before processing
    const validationError = validateAudioFile(selectedFile);
    if (validationError) {
      setError(validationError);
      onError?.(validationError);
      return;
    }

    // Create a synthetic event to match the expected signature
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(selectedFile);
    
    const syntheticEvent = {
      target: {
        files: dataTransfer.files,
      },
    } as React.ChangeEvent<HTMLInputElement>;
    
    onFileChange(syntheticEvent);
  }, [onFileChange, onError]);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    } else {
      setError('No file was dropped');
      onError?.('No file was dropped');
    }
  }, [handleFileSelect, onError]);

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

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFile = e.target.files?.[0];
      if (selectedFile) {
        handleFileSelect(selectedFile);
      } else {
        // Clear error when file input is cleared
        setError(null);
      }
    },
    [handleFileSelect]
  );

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
        onChange={handleFileInputChange}
        accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm"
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
          <p className="text-xs text-stone-400 mt-1">Max size: 50MB</p>
        </div>
      )}

      {/* Error message display */}
      {error && (
        <div className="mt-3 px-4 py-2 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600 flex items-center gap-2">
            <svg
              className="w-4 h-4 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            {error}
          </p>
        </div>
      )}
    </div>
  );
});

AudioUpload.displayName = 'AudioUpload';
