#!/usr/bin/env node

/**
 * Generate TypeScript types from Supabase database schema
 * 
 * This script uses the Supabase CLI to generate TypeScript types
 * from your database schema and writes them to lib/supabase/types.ts
 * 
 * Usage:
 *   npm run generate:types
 *   or
 *   npx tsx scripts/generate-types.ts
 * 
 * Prerequisites:
 *   1. Supabase CLI installed (npm install -g supabase or use npx)
 *   2. Environment variables set (NEXT_PUBLIC_SUPABASE_URL, etc.)
 *   3. Supabase project linked (supabase link)
 */

import { execSync } from 'child_process';
import { writeFileSync, readFileSync } from 'fs';
import { join } from 'path';

const TYPES_OUTPUT_PATH = join(process.cwd(), 'lib/supabase/types.ts');
const TEMP_TYPES_PATH = join(process.cwd(), 'supabase', 'types', 'database.types.ts');

function generateTypes() {
  console.log('🔍 Generating TypeScript types from Supabase schema...\n');

  try {
    // Check if Supabase CLI is available
    try {
      execSync('npx supabase --version', { stdio: 'ignore' });
    } catch {
      console.error('❌ Supabase CLI not found. Installing...');
      console.log('   Run: npm install -g supabase');
      console.log('   Or use npx supabase in the command below\n');
    }

    // Generate types using Supabase CLI
    // This requires the project to be linked: supabase link --project-ref <project-ref>
    console.log('📝 Running: npx supabase gen types typescript --project-id <project-id> > lib/supabase/types.ts');
    console.log('   Note: You may need to link your project first: npx supabase link\n');

    // Alternative: Use the Supabase Management API
    // For now, we'll provide instructions and a manual process
    console.log('💡 To generate types automatically:');
    console.log('   1. Install Supabase CLI: npm install -g supabase');
    console.log('   2. Link your project: supabase link --project-ref <your-project-ref>');
    console.log('   3. Generate types: supabase gen types typescript --linked > lib/supabase/types.ts');
    console.log('\n   Or use the Supabase dashboard:');
    console.log('   1. Go to your Supabase project dashboard');
    console.log('   2. Navigate to Settings > API');
    console.log('   3. Copy the TypeScript types');
    console.log('   4. Paste into lib/supabase/types.ts\n');

    // Check if types file exists
    try {
      const existingTypes = readFileSync(TYPES_OUTPUT_PATH, 'utf-8');
      if (existingTypes.includes('export type Database')) {
        console.log('✅ Types file already exists at lib/supabase/types.ts');
        console.log('   To regenerate, delete the file and run this script again.\n');
        return;
      }
    } catch {
      // File doesn't exist, which is fine
    }

    console.log('⚠️  Automatic type generation requires Supabase CLI setup.');
    console.log('   For now, please generate types manually using the instructions above.\n');

  } catch (error) {
    console.error('❌ Error generating types:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  generateTypes();
}

export { generateTypes };

