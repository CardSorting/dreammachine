#!/usr/bin/env node

/**
 * Generate TypeScript types from database schema
 * 
 * Note: Types are now manually maintained in lib/db/types.ts
 * based on the PostgreSQL database schema. This script serves as a reminder
 * that types should be kept in sync with the database schema.
 * 
 * Usage:
 *   npm run generate:types
 *   or
 *   npx tsx scripts/generate-types.ts
 * 
 * To update types:
 *   1. Review your PostgreSQL database schema
 *   2. Update lib/db/types.ts to match your schema
 *   3. Ensure types match the actual database columns and constraints
 */

import { readFileSync } from 'fs';
import { join } from 'path';

const TYPES_OUTPUT_PATH = join(process.cwd(), 'lib/db/types.ts');

function generateTypes() {
  console.log('🔍 Checking database types...\n');

  try {
    // Check if types file exists
    try {
      const existingTypes = readFileSync(TYPES_OUTPUT_PATH, 'utf-8');
      if (existingTypes.includes('export type')) {
        console.log('✅ Types file exists at lib/db/types.ts');
        console.log('   Types are manually maintained and should match your database schema.');
        console.log('   To update types, edit lib/db/types.ts directly.\n');
        console.log('💡 To view your database schema:');
        console.log('   1. Connect to your PostgreSQL database');
        console.log('   2. Query information_schema or use a database client');
        console.log('   3. Compare with lib/db/types.ts\n');
        return;
      }
    } catch {
      console.log('⚠️  Types file not found at lib/db/types.ts');
      console.log('   Please create it based on your database schema.\n');
    }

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

