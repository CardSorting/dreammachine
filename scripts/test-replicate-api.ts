/**
 * Standalone Replicate API Test Script
 * Can be run directly with: tsx scripts/test-replicate-api.ts
 * 
 * This script tests the Replicate API integration without running the full test suite
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { getReplicateClient } from '../services/imageBufferService/core/ReplicateClientService';
import { generateImageWithReplicate } from '../services/imageBufferService/core/ReplicateImageGenerationCore';
import { extractImageUrl } from '../services/imageBufferService/core/ImageGenerationCore';
import { buildReplicateInput } from '../services/imageBufferService/core/ImageGenerationCore';
import type { ImageFormat } from '../services/imageBufferService/types';

// Load environment variables from .env.local
function loadEnvFile() {
  try {
    const envPath = join(process.cwd(), '.env.local');
    const envContent = readFileSync(envPath, 'utf-8');
    const lines = envContent.split('\n');
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...valueParts] = trimmed.split('=');
        if (key && valueParts.length > 0) {
          const value = valueParts.join('=').replace(/^["']|["']$/g, '');
          if (!process.env[key]) {
            process.env[key] = value;
          }
        }
      }
    }
  } catch (error) {
    // .env.local might not exist, that's okay
    console.warn('⚠️  Could not load .env.local file (this is okay if env vars are set another way)');
  }
}

// Load environment variables before anything else
loadEnvFile();

async function testReplicateAPI() {
  console.log('🧪 Testing Replicate API Integration\n');
  console.log('=' .repeat(60));

  // Step 1: Check environment
  console.log('\n📋 Step 1: Checking environment...');
  const apiToken = process.env.NEXT_PUBLIC_REPLICATE_API_TOKEN || process.env.REPLICATE_API_TOKEN;
  if (!apiToken) {
    console.error('❌ ERROR: REPLICATE_API_TOKEN or NEXT_PUBLIC_REPLICATE_API_TOKEN not found');
    console.error('   Please set the environment variable in .env.local');
    process.exit(1);
  }
  console.log(`✅ API token found: ${apiToken.substring(0, 10)}...${apiToken.substring(apiToken.length - 4)}`);

  // Step 2: Initialize client
  console.log('\n📋 Step 2: Initializing Replicate client...');
  let replicate;
  try {
    replicate = getReplicateClient();
    console.log('✅ Client initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize client:', error);
    process.exit(1);
  }

  // Step 3: Test direct API call
  console.log('\n📋 Step 3: Testing direct API call...');
  const testInput = buildReplicateInput(
    'A beautiful sunset over mountains, digital art style',
    'square'
  );
  
  console.log('   Input parameters:', JSON.stringify(testInput, null, 2));
  
  try {
    console.log('   Calling replicate.run("prunaai/z-image-turbo")...');
    const startTime = Date.now();
    const output = await replicate.run('prunaai/z-image-turbo', {
      input: testInput,
    });
    const duration = Date.now() - startTime;
    
    console.log(`✅ API call completed in ${duration}ms`);
    console.log(`   Output type: ${typeof output}`);
    console.log(`   Output is array: ${Array.isArray(output)}`);
    
    if (output && typeof output === 'object') {
      const keys = Object.keys(output);
      console.log(`   Output keys: ${keys.join(', ')}`);
      
      if ('url' in output) {
        const urlProp = (output as { url?: unknown }).url;
        console.log(`   url property type: ${typeof urlProp}`);
        
        if (typeof urlProp === 'function') {
          try {
            const url = urlProp();
            console.log(`   url() returned: ${typeof url}`);
            if (typeof url === 'string') {
              console.log(`   URL: ${url.substring(0, 60)}...`);
            }
          } catch (e) {
            console.error(`   Error calling url():`, e);
          }
        }
      }
    }
    
    // Step 4: Test URL extraction
    console.log('\n📋 Step 4: Testing URL extraction...');
    const imageUrl = extractImageUrl(output);
    
    if (imageUrl) {
      console.log(`✅ URL extracted successfully:`);
      console.log(`   ${imageUrl}`);
      
      // Step 5: Verify URL is accessible
      console.log('\n📋 Step 5: Verifying URL is accessible...');
      try {
        const response = await fetch(imageUrl, { method: 'HEAD' });
        if (response.ok) {
          console.log(`✅ URL is accessible (Status: ${response.status})`);
          console.log(`   Content-Type: ${response.headers.get('content-type')}`);
          console.log(`   Content-Length: ${response.headers.get('content-length')} bytes`);
        } else {
          console.warn(`⚠️  URL returned status: ${response.status}`);
        }
      } catch (fetchError) {
        console.warn(`⚠️  Could not verify URL accessibility:`, fetchError);
      }
    } else {
      console.error('❌ Failed to extract URL from output');
      console.error('   Output structure:', JSON.stringify(output, null, 2).substring(0, 1000));
    }
    
    // Step 6: Test generateImageWithReplicate function
    console.log('\n📋 Step 6: Testing generateImageWithReplicate function...');
    try {
      const generatedUrl = await generateImageWithReplicate({
        imagePrompt: 'A magical forest with glowing mushrooms',
        styleModifier: '',
        format: 'square' as ImageFormat,
      });
      
      if (generatedUrl && generatedUrl.startsWith('http')) {
        console.log(`✅ generateImageWithReplicate successful:`);
        console.log(`   ${generatedUrl.substring(0, 60)}...`);
      } else {
        console.error('❌ generateImageWithReplicate returned invalid URL:', generatedUrl);
      }
    } catch (error) {
      console.error('❌ generateImageWithReplicate failed:', error);
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ All tests completed!');
    
  } catch (error) {
    console.error('\n❌ API call failed:', error);
    if (error instanceof Error) {
      console.error('   Error message:', error.message);
      console.error('   Error stack:', error.stack);
    }
    process.exit(1);
  }
}

// Run the test
testReplicateAPI().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
