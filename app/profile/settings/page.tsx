'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { Header } from '@/components/Header';
import { Button } from '@/components/Button';
import { FormField } from '@/components/forms/FormField';
import { Alert } from '@/components/forms/Alert';
import { Avatar } from '@/components/ui';
import { updateProfileAction } from '@/app/actions/profile';
import { useProfileForm } from '@/hooks/useProfileForm';

/**
 * Profile Settings Page
 * 
 * Allows users to update their profile information with comprehensive
 * validation and user feedback following industry best practices.
 */
export default function ProfileSettingsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();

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
    initialData: {
      fullName: profile?.full_name || '',
      username: profile?.username || '',
      bio: profile?.bio || '',
      avatarUrl: profile?.avatar_url || '',
    },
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

  // Update form when profile data loads
  useEffect(() => {
    if (profile) {
      updateField('fullName', profile.full_name || '');
      updateField('username', profile.username || '');
      updateField('bio', profile.bio || '');
      updateField('avatarUrl', profile.avatar_url || '');
    }
  }, [profile, updateField]);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/');
    }
  }, [user, authLoading, router]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const displayName = profile?.full_name || profile?.username || user.email?.split('@')[0] || 'User';
  const currentAvatarUrl = formData.avatarUrl || profile?.avatar_url || undefined;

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
          {/* Avatar Section */}
          <div className="mb-8">
            <label className="block text-sm font-medium text-stone-700 mb-2">
              Profile Picture
            </label>
            <div className="flex items-center gap-6">
              <Avatar
                src={currentAvatarUrl}
                alt={displayName}
                size="xl"
                fallbackInitial={displayName}
                borderColor="border-indigo-100"
                borderWidth={2}
              />
              <div className="flex-1">
                <FormField
                  id="avatarUrl"
                  label=""
                  type="url"
                  value={formData.avatarUrl || ''}
                  onChange={(value) => updateField('avatarUrl', value)}
                  onBlur={() => validateField('avatarUrl')}
                  placeholder="https://example.com/avatar.jpg"
                  error={errors.avatarUrl}
                  helperText="Enter a URL to your profile picture"
                  className="mb-0"
                />
              </div>
            </div>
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
            helperText="3-30 characters, letters, numbers, underscores, and hyphens only"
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
