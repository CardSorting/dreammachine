# Internationalization (i18n) Setup

This document describes the internationalization implementation for Storybook Weaver.

## Overview

The application uses [next-intl](https://next-intl-docs.vercel.app/) for internationalization, supporting 12 languages:

- English (en) - Default
- Spanish (es)
- French (fr)
- German (de)
- Italian (it)
- Portuguese (pt)
- Japanese (ja)
- Chinese Simplified (zh-CN)
- Korean (ko)
- Arabic (ar) - RTL support
- Russian (ru)
- Hindi (hi)

## Architecture

### File Structure

```
storybook-weaver/
├── app/
│   ├── [locale]/          # Locale-specific routes
│   │   ├── layout.tsx     # Locale layout with NextIntlClientProvider
│   │   └── page.tsx       # Home page
│   └── layout.tsx         # Root layout
├── messages/              # Translation files
│   ├── en.json
│   ├── es.json
│   ├── fr.json
│   └── ...
├── i18n.ts               # i18n configuration
├── i18n/
│   └── routing.ts        # Navigation helpers
└── middleware.ts          # Locale routing middleware
```

### Key Components

1. **i18n.ts**: Main configuration file that loads translation messages
2. **i18n/routing.ts**: Provides locale-aware navigation helpers (Link, useRouter, etc.)
3. **middleware.ts**: Handles locale detection and routing
4. **app/[locale]/layout.tsx**: Wraps pages with NextIntlClientProvider and handles RTL

## Usage

### In Components

Use the `useTranslations` hook to access translations:

```tsx
'use client';

import { useTranslations } from 'next-intl';

export const MyComponent = () => {
  const t = useTranslations('hero');
  
  return (
    <h1>{t('headline.primary')}</h1>
  );
};
```

### Translation Keys

Translation keys follow a nested structure:

```json
{
  "hero": {
    "headline": {
      "primary": "Turn Your Music Into",
      "highlight": "Stunning Visual Stories"
    },
    "ctaPrimary": "Start Creating Free"
  }
}
```

Access with: `t('hero.headline.primary')`

### Language Switcher

The `LanguageSwitcher` component is integrated into the Header:

```tsx
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

<LanguageSwitcher />
```

### Locale-Aware Navigation

Use the locale-aware navigation helpers:

```tsx
import { Link, useRouter } from '@/i18n/routing';

// Links automatically include locale
<Link href="/feed">Feed</Link>

// Router automatically preserves locale
const router = useRouter();
router.push('/create');
```

## URL Structure

All routes include the locale prefix:

- `/en` - English
- `/es` - Spanish
- `/fr` - French
- `/de` - German
- etc.

The middleware automatically:
- Redirects `/` to `/en` (or detected locale)
- Validates locale and returns 404 for invalid locales
- Preserves locale when navigating

## RTL Support

Arabic (ar) has RTL (Right-to-Left) support enabled automatically. The locale layout wraps content in a `div` with `dir="rtl"` for RTL languages.

To add more RTL languages, update the `rtlLocales` array in `app/[locale]/layout.tsx`.

## Adding New Languages

1. Add locale to `i18n.ts`:
```ts
export const locales = ['en', 'es', 'fr', 'de', 'it', 'pt', 'ja', 'zh-CN', 'ko', 'ar', 'ru', 'hi', 'new-locale'] as const;
```

2. Create translation file:
```bash
cp messages/en.json messages/new-locale.json
```

3. Translate the content in `messages/new-locale.json`

4. Update `LanguageSwitcher.tsx` to include the new language name

5. If RTL, add to `rtlLocales` in `app/[locale]/layout.tsx`

## Translation Management

### Using the Translation Script

A helper script is available to manage translations:

```bash
node scripts/generate-translations.js
```

This script can be extended to:
- Validate translation completeness
- Generate missing keys
- Update translations from external sources

### Best Practices

1. **Keep keys organized**: Group related translations under logical namespaces
2. **Use descriptive keys**: `hero.headline.primary` is better than `h1`
3. **Avoid hardcoded strings**: Always use translation keys
4. **Test all locales**: Verify translations don't break layouts
5. **Consider text length**: Some languages are longer/shorter than English

## Current Status

### ✅ Completed
- All landing page components use translations
- Language switcher integrated
- Middleware handles locale routing
- RTL support for Arabic
- 12 language files created

### 🔄 In Progress
- Complete translations for ja, zh-CN, ko, ar, ru, hi (currently have hero sections translated)
- Add translations for other app pages (create, feed, profile, etc.)

### 📝 Future Enhancements
- Add more languages
- Implement locale detection from browser
- Add translation management UI
- Integrate with professional translation services
- Add pluralization support where needed

## Testing

To test different locales:

1. Start the dev server:
```bash
npm run dev
```

2. Visit different locale URLs:
- http://localhost:3000/en
- http://localhost:3000/es
- http://localhost:3000/fr
- etc.

3. Use the language switcher in the header to switch languages

## Troubleshooting

### Translations not showing
- Check that the locale is in the `locales` array
- Verify the translation file exists in `messages/`
- Ensure the component uses `useTranslations()` hook

### 404 errors on locale routes
- Check middleware configuration
- Verify locale is in the `locales` array
- Check that `app/[locale]/` directory structure is correct

### RTL not working
- Verify locale is in `rtlLocales` array
- Check that `dir` attribute is set in locale layout
- Test with Arabic locale: `/ar`

## Resources

- [next-intl Documentation](https://next-intl-docs.vercel.app/)
- [Next.js Internationalization](https://nextjs.org/docs/app/building-your-application/routing/internationalization)

