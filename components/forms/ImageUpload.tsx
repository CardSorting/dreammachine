/**
 * Image upload component
 * 
 * Provides a user-friendly image upload interface with preview,
 * validation feedback, and drag-and-drop support.
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';

export interface ImageUploadProps {
  id: string;
  label: string;
  value?: string; // Current image URL
  onChange: (file: File | null) => void;
  onError?: (error: string) => void;
  accept?: string;
  maxSize?: number; // in bytes
  maxDimension?: number; // in pixels
  className?: string;
  disabled?: boolean;
  previewSize?: 'sm' | 'md' | 'lg' | 'xl';
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB default
const MAX_DIMENSION = 2048; // 2048px default
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

const sizeClasses = {
  sm: 'w-16 h-16',
  md: 'w-24 h-24',
  lg: 'w-32 h-32',
  xl: 'w-40 h-40',
};

export const ImageUpload: React.FC<ImageUploadProps> = ({
  id,
  label,
  value,
  onChange,
  onError,
  accept = 'image/png,image/jpeg,image/jpg,image/webp',
  maxSize = MAX_FILE_SIZE,
  maxDimension = MAX_DIMENSION,
  className = '',
  disabled = false,
  previewSize = 'xl',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(value || null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  // Update preview when value (URL) changes
  useEffect(() => {
    if (value && !uploadedFile) {
      setPreview(value);
    }
  }, [value, uploadedFile]);

  const validateFile = useCallback(
    (file: File): string | null => {
      // Check file type
      if (!ALLOWED_TYPES.includes(file.type)) {
        return `Invalid file type. Allowed types: ${ALLOWED_TYPES.map((t) => t.split('/')[1]).join(', ')}`;
      }

      // Check file size
      if (file.size > maxSize) {
        const maxSizeMB = (maxSize / 1024 / 1024).toFixed(1);
        return `File size exceeds maximum of ${maxSizeMB}MB`;
      }

      return null;
    },
    [maxSize]
  );

  const validateImageDimensions = useCallback(
    (file: File): Promise<string | null> => {
      return new Promise((resolve) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
          URL.revokeObjectURL(objectUrl);

          if (img.width > maxDimension || img.height > maxDimension) {
            resolve(
              `Image dimensions exceed maximum of ${maxDimension}x${maxDimension} pixels`
            );
          } else {
            resolve(null);
          }
        };

        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve('Invalid image file');
        };

        img.src = objectUrl;
      });
    },
    [maxDimension]
  );

  const handleFileSelect = useCallback(
    async (file: File) => {
      setError(null);

      // Validate file
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        onError?.(validationError);
        return;
      }

      // Validate dimensions
      const dimensionError = await validateImageDimensions(file);
      if (dimensionError) {
        setError(dimensionError);
        onError?.(dimensionError);
        return;
      }

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
        setUploadedFile(file);
      };
      reader.readAsDataURL(file);

      // Notify parent
      onChange(file);
    },
    [validateFile, validateImageDimensions, onChange, onError]
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);

      if (disabled) return;

      const file = e.dataTransfer.files[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect, disabled]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragging(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleRemove = useCallback(() => {
    setPreview(null);
    setError(null);
    setUploadedFile(null);
    onChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [onChange]);

  return (
    <div className={`mb-6 ${className}`}>
      <label className="block text-sm font-medium text-stone-700 mb-2">
        {label}
      </label>

      <div className="flex items-start gap-6">
        {/* Preview */}
        <div className="flex-shrink-0">
          {preview ? (
            <div className="relative">
              <img
                src={preview}
                alt="Preview"
                className={`${sizeClasses[previewSize]} rounded-full object-cover border-2 border-stone-200`}
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={handleRemove}
                  className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                  aria-label="Remove image"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
            </div>
          ) : (
            <div
              className={`${sizeClasses[previewSize]} rounded-full bg-stone-100 border-2 border-dashed border-stone-300 flex items-center justify-center`}
            >
              <svg
                className="w-8 h-8 text-stone-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
            </div>
          )}
        </div>

        {/* Upload Area */}
        <div className="flex-1">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`
              border-2 border-dashed rounded-lg p-6 text-center transition-colors
              ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-stone-300 hover:border-stone-400'
              }
              ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `.trim().replace(/\s+/g, ' ')}
            onClick={() => !disabled && fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              id={id}
              type="file"
              accept={accept}
              onChange={handleFileInputChange}
              className="hidden"
              disabled={disabled}
            />

            <svg
              className="w-12 h-12 text-stone-400 mx-auto mb-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>

            <p className="text-sm text-stone-600 mb-1">
              <span className="text-indigo-600 font-medium">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-stone-500">
              PNG, JPG, WEBP up to {(maxSize / 1024 / 1024).toFixed(1)}MB
            </p>
          </div>

          {error && (
            <p className="mt-2 text-xs text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
