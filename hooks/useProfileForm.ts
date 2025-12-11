/**
 * Custom hook for profile form state management
 * 
 * Provides form state, validation, and submission logic
 * following DRY principles and best practices.
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { ProfileFormData, ProfileValidationErrors } from '@/lib/validation/profile';
import { validateProfileForm } from '@/lib/validation/profile';
import { sanitizeProfileForm } from '@/lib/sanitization/form';

export interface UseProfileFormOptions {
  initialData?: ProfileFormData;
  onSubmit: (data: ProfileFormData) => Promise<{ error: string | null }>;
  onSuccess?: () => void;
}

export interface UseProfileFormReturn {
  // Form state
  formData: ProfileFormData;
  errors: ProfileValidationErrors;
  isSubmitting: boolean;
  submitError: string | null;
  success: boolean;

  // Actions
  updateField: (field: keyof ProfileFormData, value: string) => void;
  validateField: (field: keyof ProfileFormData) => void;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
  reset: () => void;
  clearErrors: () => void;
}

export function useProfileForm({
  initialData = {},
  onSubmit,
  onSuccess,
}: UseProfileFormOptions): UseProfileFormReturn {
  // Memoize initial data to prevent unnecessary re-renders
  const memoizedInitialData = useMemo(() => initialData, [
    initialData.fullName,
    initialData.username,
    initialData.bio,
    initialData.avatarUrl,
  ]);

  const [formData, setFormData] = useState<ProfileFormData>(memoizedInitialData);
  const [errors, setErrors] = useState<ProfileValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  
  // Track previous initialData values to detect actual changes
  const prevInitialDataRef = useRef<string>(
    JSON.stringify({
      fullName: memoizedInitialData.fullName,
      username: memoizedInitialData.username,
      bio: memoizedInitialData.bio,
      avatarUrl: memoizedInitialData.avatarUrl,
    })
  );

  // Update form data only when initialData actually changes (not on every render)
  useEffect(() => {
    const currentInitialData = JSON.stringify({
      fullName: memoizedInitialData.fullName,
      username: memoizedInitialData.username,
      bio: memoizedInitialData.bio,
      avatarUrl: memoizedInitialData.avatarUrl,
    });

    // Only update if initialData has actually changed
    if (currentInitialData !== prevInitialDataRef.current) {
      setFormData(memoizedInitialData);
      prevInitialDataRef.current = currentInitialData;
    }
  }, [
    memoizedInitialData.fullName,
    memoizedInitialData.username,
    memoizedInitialData.bio,
    memoizedInitialData.avatarUrl,
  ]);

  // Update a single field with client-side sanitization
  const updateField = useCallback((field: keyof ProfileFormData, value: string) => {
    // Sanitize input on change to provide immediate feedback
    const sanitized = sanitizeProfileForm({ [field]: value });
    const sanitizedValue = sanitized[field] || '';

    setFormData((prev) => ({
      ...prev,
      [field]: sanitizedValue,
    }));

    // Clear error for this field when user starts typing
    setErrors((prev) => {
      if (prev[field]) {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      }
      return prev;
    });

    // Clear submit error and success state when user makes changes
    // Using functional updates to read current state without dependencies
    setSubmitError((prev) => prev ? null : prev);
    setSuccess((prev) => prev ? false : prev);
  }, []); // No dependencies - using functional updates to avoid stale closures

  // Validate a single field
  const validateField = useCallback((field: keyof ProfileFormData) => {
    const fieldValue = formData[field];
    if (fieldValue === undefined) return;

    const validation = validateProfileForm({ [field]: fieldValue });
    setErrors((prev) => ({
      ...prev,
      ...validation.errors,
    }));
  }, [formData]);

  // Validate all fields
  const validateAll = useCallback((): boolean => {
    const validation = validateProfileForm(formData);
    setErrors(validation.errors);
    return validation.isValid;
  }, [formData]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    // Clear previous errors
    setSubmitError(null);
    setSuccess(false);

    // Validate all fields
    if (!validateAll()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Sanitize all form data before submission
      // (Additional sanitization happens server-side for security)
      const sanitized = sanitizeProfileForm(formData);

      // Convert empty strings to undefined
      const cleanedData: ProfileFormData = {
        fullName: sanitized.fullName || undefined,
        username: sanitized.username || undefined,
        bio: sanitized.bio || undefined,
        avatarUrl: sanitized.avatarUrl || undefined,
      };

      const { error } = await onSubmit(cleanedData);

      if (error) {
        setSubmitError(error);
      } else {
        setSuccess(true);
        onSuccess?.();
      }
    } catch (err: any) {
      setSubmitError(err.message || 'An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  }, [formData, validateAll, onSubmit, onSuccess]);

  // Reset form to initial state
  const reset = useCallback(() => {
    setFormData(memoizedInitialData);
    setErrors({});
    setSubmitError(null);
    setSuccess(false);
  }, [memoizedInitialData]);

  // Clear all errors and success state
  const clearErrors = useCallback(() => {
    setErrors({});
    setSubmitError(null);
    setSuccess(false);
  }, []);

  return {
    formData,
    errors,
    isSubmitting,
    submitError,
    success,
    updateField,
    validateField,
    handleSubmit,
    reset,
    clearErrors,
  };
}
