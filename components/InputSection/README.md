# InputSection Component

A comprehensive, refactored form component for story generation input following industry best practices.

## Architecture

This component follows a modular, maintainable architecture:

```
InputSection/
├── components/          # Reusable sub-components
│   ├── TabButton.tsx
│   ├── TextInput.tsx
│   ├── AudioUpload.tsx
│   ├── ContextSection.tsx
│   └── ValidationError.tsx
├── hooks/              # Custom hooks
│   └── useInputForm.ts # Form state management
├── constants.ts        # Configuration and constants
├── utils.ts           # Utility functions
├── InputSection.tsx   # Main component
├── index.ts          # Public exports
└── README.md         # Documentation
```

## Features

- ✅ **Separation of Concerns**: Logic, presentation, and utilities are separated
- ✅ **DRY Principles**: No duplicate code, reusable components and utilities
- ✅ **Type Safety**: Full TypeScript support with proper types
- ✅ **Accessibility**: ARIA labels, keyboard navigation, semantic HTML
- ✅ **Error Handling**: User-friendly validation feedback
- ✅ **Performance**: Memoization with useMemo and useCallback
- ✅ **Maintainability**: Clear structure, documented code, single responsibility

## Usage

```tsx
import { InputSection } from '@/components/InputSection';
import type { StoryGenerationInput } from '@/app/create/types';

function MyComponent() {
  const handleSubmit = async (input: StoryGenerationInput) => {
    // Handle form submission
  };

  return (
    <InputSection 
      onSubmit={handleSubmit} 
      isLoading={false} 
    />
  );
}
```

## Component Structure

### Main Component (`InputSection.tsx`)
- Orchestrates sub-components
- Uses custom hook for state management
- Handles form structure and layout

### Custom Hook (`useInputForm.ts`)
- Manages all form state
- Handles validation logic
- Processes form submission
- Computes derived state (isSubmitDisabled)

### Sub-Components
- **TabButton**: Reusable tab navigation
- **TextInput**: Text area for essay input
- **AudioUpload**: File upload with drag & drop support
- **ContextSection**: Collapsible optional context input
- **ValidationError**: Error message display

## Best Practices Implemented

1. **Single Responsibility**: Each component/hook has one clear purpose
2. **Composition**: Complex UI built from simple, reusable pieces
3. **Custom Hooks**: Business logic separated from UI
4. **Constants**: Centralized configuration prevents magic strings
5. **Error Boundaries**: Proper error handling and user feedback
6. **Type Safety**: Strong typing throughout
7. **Accessibility**: WCAG compliance considerations
8. **Performance**: Memoization where appropriate
