/**
 * Reusable form field component
 * 
 * Provides consistent styling, validation display, and accessibility
 * following industry best practices.
 */

import React from 'react';

export interface FormFieldProps {
  label: string;
  id: string;
  name?: string;
  type?: 'text' | 'email' | 'url' | 'password' | 'textarea';
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  maxLength?: number;
  pattern?: string;
  rows?: number;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  id,
  name,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  maxLength,
  pattern,
  rows = 4,
  className = '',
}) => {
  const baseInputClasses = `
    w-full px-4 py-2 border rounded-lg
    focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
    outline-none transition
    disabled:bg-stone-50 disabled:text-stone-500 disabled:cursor-not-allowed
    ${error ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : 'border-stone-300'}
    ${className}
  `.trim().replace(/\s+/g, ' ');

  return (
    <div className="mb-6">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-stone-700 mb-2"
      >
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>

      {type === 'textarea' ? (
        <textarea
          id={id}
          name={name || id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          maxLength={maxLength}
          rows={rows}
          className={baseInputClasses + ' resize-none'}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={
            error ? `${id}-error` : helperText ? `${id}-helper` : undefined
          }
        />
      ) : (
        <input
          id={id}
          name={name || id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          maxLength={maxLength}
          pattern={pattern}
          className={baseInputClasses}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={
            error ? `${id}-error` : helperText ? `${id}-helper` : undefined
          }
        />
      )}

      {error && (
        <p
          id={`${id}-error`}
          className="mt-1 text-xs text-red-600"
          role="alert"
        >
          {error}
        </p>
      )}

      {!error && helperText && (
        <p id={`${id}-helper`} className="mt-1 text-xs text-stone-500">
          {helperText}
        </p>
      )}
    </div>
  );
};
