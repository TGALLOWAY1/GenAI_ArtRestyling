#!/usr/bin/env node

/**
 * Memory-Safe Generation Test
 * Tests image processing with strict memory constraints
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testMemorySafeGeneration() {
  console.log('🧪 Testing Memory-Safe Generation...\n');

  // Wait for servers to be ready
  console.log('⏳ Waiting for servers to be ready...');
  await sleep(5000);

  try {
    // Test memory diagnostics endpoint
    console.log('📊 Testing memory diagnostics...');
    const diagnosticResponse = await fetch('http://localhost:3000/api/debug/memory');
    if (diagnosticResponse.ok) {
      const diagnostics = await diagnosticResponse.json();
      console.log('✅ Memory diagnostics working');
      console.log(`   Largest images: ${diagnostics.images.largestImages.length} found`);
      
      if (diagnostics.images.largestImages.length > 0) {
        const largest = diagnostics.images.largestImages[0];
        console.log(`   Largest image: ${largest.name} (${largest.dimensions})`);
        console.log(`   Estimated VAE memory: ${Math.round(largest.estimatedMemory / 1024)}KB`);
        
        if (largest.estimatedMemory > 100000000) {
          console.log('⚠️  Warning: Images may cause memory explosion (>100MB estimated)');
        }
      }
    } else {
      console.log('❌ Memory diagnostics endpoint not available');
    }
  } catch (error) {
    console.log('❌ Memory diagnostics failed:', error.message);
  }

  // Test image processing with safe dimensions
  console.log('\n🖼️ Testing image processing with safe dimensions...');
  
  try {
    // Find a test image
    const imagesDir = path.join(__dirname, '..', 'public', 'IMAGES');
    const imageFiles = fs.readdirSync(imagesDir).filter(f => f.match(/\.(jpg|jpeg|png)$/i));
    
    if (imageFiles.length === 0) {
      console.log('❌ No test images found');
      return;
    }
    
    const testImage = path.join(imagesDir, imageFiles[0]);
    console.log(`📷 Using test image: ${imageFiles[0]}`);
    
    // Test small generation with safe dimensions
    const testPayload = JSON.stringify({
      sourceId: 'test-image-id',
      prompt: 'test safe generation',
      batch: 1,
      params: {
        prompt: 'test safe generation',
        negative_prompt: 'blurry, low quality',
        width: 512,    // Safe dimensions
        height: 512,   // Safe dimensions  
        steps: 4,      // Low steps for speed
        guidance_scale: 3,
        denoise_strength: 0.5,
        seed: 42
      }
    });

    console.log('🚀 Testing generation with 512x512 dimensions...');
    
    const startTime = Date.now();
    const response = await fetch('http://localhost:3000/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: testPayload
    });
    
    if (response.ok) {
      console.log('✅ Generation request accepted');
      console.log(`⏱️  Response time: ${Date.now() - startTime}ms`);
      
      // Monitor for memory usage
      const memoryBefore = process.memoryUsage();
      console.log(`📊 Memory before generation:\n${JSON.stringify(memoryBefore, null, 2)}`);
      
    } else {
      console.log('❌ Generation request failed:', await response.text());
    }
    
  } catch (error) {
    console.log('❌ Generation test failed:', error.message);
    
    // Check if it's a memory issue
    if (error.message.includes('memory') || error.message.includes('buffer')) {
      console.log('💡 This appears to be a memory-related error');
      console.log('🔧 Recommendations:');
      console.log('   1. Use smaller image dimensions (≤ 512px)');
      console.log('   2. Ensure ComfyUI is running with --lowvram --cpu-vae');
      console.log('   3. Use tiled VAE operations');
      console.log('   4. Process one image at a time');
    }
  }

  console.log('\n✅ Memory-safe generation test completed');
}

// Auto-run if called directly
if (require.main === module) {
  testMemorySafeGeneration().catch(console.error);
}

module.exports = { testMemorySafeGeneration };
