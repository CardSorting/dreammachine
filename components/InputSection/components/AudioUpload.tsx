/**
 * Audio file upload component
 * Handles file selection and display with drag-and-drop support
 * Includes comprehensive validation for file type and size
 * Features: Audio preview, file duration, remove button, and enhanced UX
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { TAB_CONFIG, INPUT_TABS } from '../constants';
import { formatFileSize } from '../utils';

interface AudioUploadProps {
  file: File | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onError?: (error: string) => void;
  disabled?: boolean;
}

/**
 * Truncates file name if too long, preserving extension
 */
function truncateFileName(fileName: string, maxLength: number = 30): string {
  if (fileName.length <= maxLength) return fileName;
  
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1) {
    return fileName.substring(0, maxLength - 3) + '...';
  }
  
  const extension = fileName.substring(lastDot);
  const nameWithoutExt = fileName.substring(0, lastDot);
  const maxNameLength = maxLength - extension.length - 3;
  
  return nameWithoutExt.substring(0, maxNameLength) + '...' + extension;
}

/**
 * Formats duration in seconds to MM:SS format
 */
function formatDuration(seconds: number): string {
  if (isNaN(seconds) || !isFinite(seconds)) return '--:--';
  
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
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

export const AudioUpload: React.FC<AudioUploadProps> = React.memo(({ 
  file, 
  onFileChange, 
  onError,
  disabled = false 
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioPreviewRef = useRef<HTMLAudioElement>(null);
  const durationAudioRef = useRef<HTMLAudioElement | null>(null);
  const durationHandlersRef = useRef<{
    loadedmetadata: () => void;
    error: () => void;
  } | null>(null);
  const isMountedRef = useRef(true);
  const audioUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [dragCounter, setDragCounter] = useState(0);
  const config = TAB_CONFIG[INPUT_TABS.AUDIO];

  // Track mounted state to prevent state updates after unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Clear error when file changes (e.g., when form is reset or valid file is set)
  useEffect(() => {
    if (file && isMountedRef.current) {
      setError(null);
    }
  }, [file]);

  // Create audio preview URL and load duration with proper cleanup
  useEffect(() => {
    // Cleanup previous resources
    const cleanup = () => {
      // Revoke previous URL if exists
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }

      // Cleanup previous duration audio element
      if (durationAudioRef.current && durationHandlersRef.current) {
        const audio = durationAudioRef.current;
        const handlers = durationHandlersRef.current;
        
        // Remove event listeners
        audio.removeEventListener('loadedmetadata', handlers.loadedmetadata);
        audio.removeEventListener('error', handlers.error);
        
        // Clean up audio element
        audio.pause();
        audio.src = '';
        audio.load();
        
        durationAudioRef.current = null;
        durationHandlersRef.current = null;
      }

      // Abort any pending operations
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };

    if (file) {
      // Cleanup previous resources first
      cleanup();

      // Create new AbortController for this operation
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      setIsLoading(true);
      const url = URL.createObjectURL(file);
      audioUrlRef.current = url;

      // Only update state if component is still mounted
      if (isMountedRef.current) {
        setAudioUrl(url);
      } else {
        // If unmounted, clean up immediately
        URL.revokeObjectURL(url);
        return;
      }

      // Load audio to get duration
      const audio = new Audio(url);
      durationAudioRef.current = audio;

      const handleLoadedMetadata = () => {
        if (abortController.signal.aborted || !isMountedRef.current) {
          return;
        }
        if (audio.duration && isFinite(audio.duration)) {
          setDuration(audio.duration);
        }
        setIsLoading(false);
      };

      const handleError = () => {
        if (abortController.signal.aborted || !isMountedRef.current) {
          return;
        }
        setIsLoading(false);
        // Duration will remain null if loading fails
      };

      // Store handlers for cleanup
      const handlers = {
        loadedmetadata: handleLoadedMetadata,
        error: handleError,
      };
      durationHandlersRef.current = handlers;

      // Add event listeners
      audio.addEventListener('loadedmetadata', handleLoadedMetadata);
      audio.addEventListener('error', handleError);

      // Also listen for abort signal to clean up
      const abortHandler = () => {
        audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
        audio.removeEventListener('error', handleError);
      };
      abortController.signal.addEventListener('abort', abortHandler);

      // Load the audio to trigger metadata loading
      audio.load();

      // Return cleanup function
      return () => {
        // Remove abort handler if it exists
        if (abortController.signal) {
          abortController.signal.removeEventListener('abort', abortHandler);
        }
        
        // Cleanup will be handled by the cleanup function
        cleanup();
      };
    } else {
      cleanup();
      if (isMountedRef.current) {
        setAudioUrl(null);
        setDuration(null);
        setIsPlaying(false);
      }
      return undefined;
    }
  }, [file]);

  // Final cleanup on unmount - ensure all resources are released
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      
      // Stop any playing audio
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
        audioPreviewRef.current.src = '';
        audioPreviewRef.current.load();
      }
      
      // Revoke any remaining URLs
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      
      // Cleanup duration audio
      if (durationAudioRef.current && durationHandlersRef.current) {
        const audio = durationAudioRef.current;
        const handlers = durationHandlersRef.current;
        audio.removeEventListener('loadedmetadata', handlers.loadedmetadata);
        audio.removeEventListener('error', handlers.error);
        audio.pause();
        audio.src = '';
        audio.load();
        durationAudioRef.current = null;
        durationHandlersRef.current = null;
      }
      
      // Abort any pending operations
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  const handleClick = useCallback(() => {
    if (disabled) return;
    fileInputRef.current?.click();
  }, [disabled]);

  const handleRemoveFile = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || !isMountedRef.current) return;
    
    // Stop any playing audio
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
      audioPreviewRef.current.currentTime = 0;
    }
    
    // Clear the file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    // Create a synthetic event with empty files
    const dataTransfer = new DataTransfer();
    const syntheticEvent = {
      target: {
        files: dataTransfer.files,
      },
    } as React.ChangeEvent<HTMLInputElement>;
    
    onFileChange(syntheticEvent);
    if (isMountedRef.current) {
      setError(null);
    }
  }, [disabled, onFileChange]);

  const handlePlayPause = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!audioPreviewRef.current || !audioUrl || !isMountedRef.current) return;

    if (isPlaying) {
      audioPreviewRef.current.pause();
    } else {
      audioPreviewRef.current.play().catch((err) => {
        // Only update state if component is still mounted
        if (isMountedRef.current) {
          console.error('Error playing audio:', err);
          setError('Unable to play audio preview');
        }
      });
    }
  }, [isPlaying, audioUrl]);

  const handleFileSelect = useCallback((selectedFile: File) => {
    if (disabled || !isMountedRef.current) return;

    // Clear previous errors
    setError(null);
    setIsLoading(true);

    // Validate file before processing
    const validationError = validateAudioFile(selectedFile);
    if (validationError) {
      if (isMountedRef.current) {
        setError(validationError);
        setIsLoading(false);
      }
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
  }, [disabled, onFileChange, onError]);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setDragCounter(0);

    if (disabled) return;

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    } else {
      setError('No file was dropped');
      onError?.('No file was dropped');
    }
  }, [disabled, handleFileSelect, onError]);

  const handleDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    
    setDragCounter((prev) => prev + 1);
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragging(true);
    }
  }, [disabled]);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    
    if (e.dataTransfer.types.includes('Files')) {
      e.dataTransfer.dropEffect = 'copy';
      setIsDragging(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    setDragCounter((prev) => {
      const newCount = prev - 1;
      // Only set dragging to false when drag counter reaches 0
      // This handles nested elements causing multiple drag leave events
      if (newCount === 0) {
        setIsDragging(false);
      }
      return newCount;
    });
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
    <div className="w-full">
      <div
        className={`w-full min-h-[12rem] border-2 border-dashed rounded-xl transition-all duration-200 flex flex-col items-center justify-center group relative ${
          disabled
            ? 'opacity-50 cursor-not-allowed bg-stone-50 border-stone-200'
            : isDragging
            ? 'border-indigo-500 bg-indigo-50 scale-[1.02] shadow-lg'
            : 'border-stone-300 bg-stone-50 hover:bg-stone-100 hover:border-stone-400 cursor-pointer'
        } ${file ? 'py-4' : 'py-8'}`}
        onClick={!file ? handleClick : undefined}
        onDrop={handleDrop}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        role={!file ? 'button' : undefined}
        tabIndex={!file && !disabled ? 0 : undefined}
        onKeyDown={(e) => {
          if (!file && !disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleClick();
          }
        }}
        aria-label={file ? undefined : config.placeholder}
        aria-disabled={disabled}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileInputChange}
          accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm"
          className="hidden"
          aria-label="Upload audio file"
          disabled={disabled}
        />

        {/* Hidden audio element for preview */}
        {audioUrl && (
          <audio
            ref={audioPreviewRef}
            src={audioUrl}
            onPlay={() => {
              if (isMountedRef.current) {
                setIsPlaying(true);
              }
            }}
            onPause={() => {
              if (isMountedRef.current) {
                setIsPlaying(false);
              }
            }}
            onEnded={() => {
              if (isMountedRef.current) {
                setIsPlaying(false);
              }
            }}
            onError={() => {
              if (isMountedRef.current) {
                setError('Unable to load audio preview');
                setIsPlaying(false);
              }
            }}
            className="hidden"
          />
        )}

        {file ? (
          // File selected state
          <div className="w-full px-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p 
                  className="font-semibold text-indigo-600 truncate" 
                  title={file.name}
                >
                  {truncateFileName(file.name, 40)}
                </p>
                <div className="flex items-center gap-3 mt-1 text-sm text-stone-500">
                  <span>{formatFileSize(file.size)}</span>
                  {duration !== null && (
                    <>
                      <span>•</span>
                      <span>{formatDuration(duration)}</span>
                    </>
                  )}
                </div>
              </div>
              
              <div className="flex items-center gap-2 flex-shrink-0">
                {audioUrl && (
                  <button
                    type="button"
                    onClick={handlePlayPause}
                    className="p-2 rounded-full bg-indigo-100 hover:bg-indigo-200 text-indigo-600 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                    aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                    disabled={disabled}
                  >
                    {isLoading ? (
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                    ) : isPlaying ? (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    )}
                  </button>
                )}
                
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  className="p-2 rounded-full bg-red-100 hover:bg-red-200 text-red-600 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                  aria-label="Remove file"
                  disabled={disabled}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClick}
              className="text-xs text-indigo-600 hover:text-indigo-700 underline focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 rounded"
              disabled={disabled}
            >
              Click to change file
            </button>
          </div>
        ) : (
          // Empty state
          <div className="text-center px-4">
            <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform mx-auto">
              {isDragging ? (
                <svg className="w-8 h-8 text-indigo-600 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              ) : (
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              )}
            </div>
            
            <p className="font-semibold text-stone-600 text-lg">
              {isDragging ? 'Drop audio file here' : config.placeholder}
            </p>
            <p className="text-sm text-stone-400 mt-1">
              {isDragging ? (
                <span className="text-indigo-600 font-medium">Release to upload</span>
              ) : (
                `${config.acceptedFormats} • Drag and drop or click to upload`
              )}
            </p>
            <p className="text-xs text-stone-400 mt-1">Max size: 50MB</p>
          </div>
        )}

        {/* Error message display */}
        {error && (
          <div className="mt-3 px-4 py-2 bg-red-50 border border-red-200 rounded-lg" role="alert" aria-live="polite">
            <p className="text-sm text-red-600 flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </p>
          </div>
        )}
      </div>
    </div>
  );
});

AudioUpload.displayName = 'AudioUpload';
