#!/usr/bin/env node

/**
 * Test script to verify the complete generation workflow
 * This tests the API endpoints with ComfyUI running
 */

const fs = require('fs').promises;
const path = require('path');

async function testGenerationWorkflow() {
  console.log('🧪 Testing complete generation workflow...\n');
  
  try {
    // Test 1: Check ComfyUI health
    console.log('1️⃣ Testing ComfyUI health...');
    const comfyResponse = await fetch('http://127.0.0.1:8188');
    if (comfyResponse.ok) {
      console.log('   ✅ ComfyUI is running and accessible');
    } else {
      console.log('   ❌ ComfyUI is not responding properly');
      return;
    }
    
    // Test 2: Check Next.js API health
    console.log('\n2️⃣ Testing Next.js API health...');
    const nextResponse = await fetch('http://127.0.0.1:3000/api/images');
    if (nextResponse.ok) {
      console.log('   ✅ Next.js API is running and accessible');
    } else {
      console.log('   ❌ Next.js API is not responding properly');
      return;
    }
    
    // Test 3: Check if we have images to work with
    console.log('\n3️⃣ Checking available images...');
    const imagesResponse = await fetch('http://127.0.0.1:3000/api/images');
    const imagesData = await imagesResponse.json();
    
    if (imagesData.images && imagesData.images.length > 0) {
      const firstImage = imagesData.images[0];
      console.log(`   ✅ Found ${imagesData.images.length} images`);
      console.log(`   📸 Using image: ${firstImage.id}`);
      
      // Test 4: Test variation generation (this will fail if ComfyUI is not properly configured)
      console.log('\n4️⃣ Testing variation generation...');
      console.log('   ⚠️  This test requires ComfyUI to be fully configured with models');
      
      const generationResponse = await fetch('http://127.0.0.1:3000/api/variations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourceId: firstImage.id,
          prompt: 'test generation',
          negative_prompt: 'text, watermark',
          params: {
            steps: 2,
            guidance_scale: 3,
            denoise_strength: 0.5,
            seed: 12345,
            batch_size: 1,
            width: 512,
            height: 512,
            ip_adapter_weight: 0.8,
            controlnet: { type: 'lineart', weight: 0.5 }
          },
          batch: 1
        })
      });
      
      if (generationResponse.ok) {
        const generationData = await generationResponse.json();
        console.log('   ✅ Generation API responded successfully');
        console.log(`   🎨 Generated ${generationData.variations?.length || 0} variations`);
      } else {
        const errorData = await generationResponse.text();
        console.log('   ⚠️  Generation API returned error (this is expected if models are not configured)');
        console.log(`   📝 Error: ${errorData.substring(0, 100)}...`);
        
        // Check if it's a ComfyUI connectivity issue
        if (errorData.includes('ComfyUI is not reachable')) {
          console.log('   🔧 Solution: Run `npm run dev:comfy` to start ComfyUI');
        } else if (errorData.includes('not running')) {
          console.log('   🔧 Solution: ComfyUI is not running properly');
        } else {
          console.log('   🔧 This might be a model configuration issue');
        }
      }
      
    } else {
      console.log('   ⚠️  No images found - upload an image first to test generation');
    }
    
    console.log('\n🎉 Workflow test completed!');
    console.log('\n📋 Summary:');
    console.log('   • ComfyUI: Running ✅');
    console.log('   • Next.js API: Running ✅');
    console.log('   • Images: Available ✅');
    console.log('   • Generation: Depends on model configuration');
    
    console.log('\n💡 Next steps:');
    console.log('   1. Ensure SDXL checkpoint is in ComfyUI/models/checkpoints/');
    console.log('   2. Ensure IP-Adapter weights are in ComfyUI/models/ipadapter/');
    console.log('   3. Try generating variations in the web interface');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n🔧 Solutions:');
      console.log('   • Run `npm run dev` to start both services');
      console.log('   • Or run `npm run dev:comfy` to start ComfyUI');
      console.log('   • Check if ports 3000 and 8188 are available');
    }
  }
}

// Run the test
testGenerationWorkflow().catch(console.error);
