'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ProgressDisplay } from '@/components/ui/ProgressDisplay';
import { Header } from '@/components/Header';
import { Button } from '@/components/Button';
import { FormField } from '@/components/forms/FormField';
import { ImageUpload } from '@/components/forms/ImageUpload';
import { Alert } from '@/components/forms/Alert';
import { Avatar } from '@/components/ui/Avatar';
import { updateProfileAction } from '@/app/actions/profile';
import { uploadAvatarAction } from '@/app/actions/avatar';
import { useProfileForm } from '@/hooks/useProfileForm';

/**
 * Profile Settings Page
 * 
 * Allows users to update their profile information with comprehensive
 * validation and user feedback following industry best practices.
 */
export default function SettingsPageClient() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(null);

  // Memoize initial data to prevent recreating object on every render
  const initialData = useMemo(
    () => ({
      fullName: profile?.full_name || '',
      username: profile?.username || '',
      bio: profile?.bio || '',
      avatarUrl: profile?.avatar_url || '',
    }),
    [profile?.full_name, profile?.username, profile?.bio, profile?.avatar_url]
  );

  // Initialize form with current profile data
  const {
    formData,
    errors,
    isSubmitting,
    submitError,
    success,
    updateField,
    validateField,
    handleSubmit,
    clearErrors,
  } = useProfileForm({
    initialData,
    onSubmit: async (data) => {
      const result = await updateProfileAction(data);
      return { error: result.error };
    },
    onSuccess: () => {
      // Redirect to profile page after a short delay
      setTimeout(() => {
        if (user?.id) {
          router.push(`/profile/${user.id}`);
        }
      }, 1500);
    },
  });

  // Redirect if not authenticated (only after loading completes)
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace('/auth?mode=login&returnTo=/profile/settings');
      }
    }
  }, [user, authLoading, router]);

  // Show loading state while auth is initializing
  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <ProgressDisplay status="Loading..." variant="spinner" size="lg" />
      </div>
    );
  }

  // Show nothing while redirecting (prevents flash of content)
  if (!user) {
    return null;
  }

  const displayName = profile?.full_name || profile?.username || user.email?.split('@')[0] || 'User';
  
  // Create object URL for preview and clean up on unmount
  useEffect(() => {
    if (avatarFile) {
      const objectUrl = URL.createObjectURL(avatarFile);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    }
  }, [avatarFile]);

  // Handle avatar file upload
  const handleAvatarUpload = useCallback(async (file: File | null) => {
    setAvatarFile(file);
    setAvatarUploadError(null);

    if (file) {
      setIsUploadingAvatar(true);
      try {
        const uploadFormData = new FormData();
        uploadFormData.append('avatar', file);

        const { avatarUrl, error } = await uploadAvatarAction(uploadFormData);

        if (error) {
          setAvatarUploadError(error);
          setAvatarFile(null);
        } else if (avatarUrl) {
          // Update form data with the uploaded URL
          updateField('avatarUrl', avatarUrl);
          // Keep the file for preview until form is submitted
        }
      } catch (err: any) {
        setAvatarUploadError(err.message || 'Failed to upload avatar');
        setAvatarFile(null);
      } finally {
        setIsUploadingAvatar(false);
      }
    } else {
      // Clear avatar URL when file is removed
      updateField('avatarUrl', '');
    }
  }, [updateField]);

  return (
    <div className="min-h-screen bg-stone-50">
      <Header />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">
            Profile Settings
          </h1>
          <p className="text-stone-600">
            Update your profile information
          </p>
        </div>

        {/* Success Alert */}
        {success && (
          <Alert
            variant="success"
            message="Profile updated successfully! Redirecting..."
            onDismiss={clearErrors}
          />
        )}

        {/* Error Alert */}
        {submitError && (
          <Alert
            variant="error"
            message={submitError}
            onDismiss={clearErrors}
          />
        )}

        {/* Profile Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-stone-200 p-8">
          {/* Avatar Upload Section */}
          <ImageUpload
            id="avatar"
            label="Profile Picture"
            value={avatarFile ? undefined : (formData.avatarUrl || undefined)}
            onChange={handleAvatarUpload}
            onError={(error) => setAvatarUploadError(error)}
            disabled={isUploadingAvatar || isSubmitting}
            previewSize="xl"
          />

          {avatarUploadError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {avatarUploadError}
            </div>
          )}

          {isUploadingAvatar && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
              Uploading avatar...
            </div>
          )}

          {/* Alternative: Avatar URL (optional) */}
          <div className="mb-6">
            <FormField
              id="avatarUrl"
              label="Or enter avatar URL (optional)"
              type="url"
              value={formData.avatarUrl || ''}
              onChange={(value) => {
                updateField('avatarUrl', value);
                setAvatarFile(null); // Clear file when URL is entered
              }}
              onBlur={() => validateField('avatarUrl')}
              placeholder="https://example.com/avatar.jpg"
              error={errors.avatarUrl}
              helperText="Enter a URL to your profile picture instead of uploading"
              disabled={isUploadingAvatar || isSubmitting}
            />
          </div>

          {/* Full Name */}
          <FormField
            id="fullName"
            label="Full Name"
            type="text"
            value={formData.fullName || ''}
            onChange={(value) => updateField('fullName', value)}
            onBlur={() => validateField('fullName')}
            placeholder="Your full name"
            error={errors.fullName}
            maxLength={100}
          />

          {/* Username */}
          <FormField
            id="username"
            label="Username"
            type="text"
            value={formData.username || ''}
            onChange={(value) => updateField('username', value)}
            onBlur={() => validateField('username')}
            placeholder="your-username"
            error={errors.username}
            helperText="3-30 characters, letters, numbers, underscores, and hyphens. Must contain at least one letter."
            maxLength={30}
            pattern="[a-zA-Z0-9_-]+"
          />

          {/* Bio */}
          <FormField
            id="bio"
            label="Bio"
            type="textarea"
            value={formData.bio || ''}
            onChange={(value) => updateField('bio', value)}
            onBlur={() => validateField('bio')}
            placeholder="Tell us about yourself..."
            error={errors.bio}
            helperText={`${(formData.bio || '').length}/500 characters`}
            maxLength={500}
            rows={4}
          />

          {/* Email (read-only) */}
          <FormField
            id="email"
            label="Email"
            type="email"
            value={user.email || ''}
            onChange={() => {}} // No-op for read-only
            disabled
            helperText="Email cannot be changed here"
          />

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-4 pt-4 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
