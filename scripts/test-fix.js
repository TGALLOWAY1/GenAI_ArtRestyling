#!/usr/bin/env node

/**
 * Quick test to verify the bulk generation fix
 */

// Using built-in fetch (Node.js 18+)

const BASE_URL = 'http://localhost:3000';

async function testBulkGenerationFix() {
  console.log('🧪 Testing Bulk Generation Fix...\n');

  try {
    // Test with a simple generation to see if the image path issue is fixed
    console.log('Testing single generation first...');
    
    const singleResponse = await fetch(`${BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceId: 'img_1759504157251_sj81ku',
        params: {
          prompt: 'test prompt',
          negative_prompt: 'test negative',
          width: 512,
          height: 512,
          steps: 4, // Quick test
          guidance_scale: 3,
          denoise_strength: 0.5,
          ip_adapter_weight: 0.8,
          controlnet: { type: 'lineart', weight: 0.5 }
        },
        batch: 1
      })
    });

    if (singleResponse.ok) {
      console.log('✅ Single generation is working');
    } else {
      const error = await singleResponse.json();
      console.log('❌ Single generation failed:', error.error);
    }

    // Now test bulk generation
    console.log('\nTesting bulk generation...');
    
    const bulkResponse = await fetch(`${BASE_URL}/api/generate-all-presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceId: 'img_1759504157251_sj81ku',
        params: {
          width: 512,
          height: 512,
          batch_size: 1
        }
      })
    });

    if (bulkResponse.ok) {
      console.log('✅ Bulk generation endpoint is responding');
      
      // Read a few lines to see if there are still errors
      const reader = bulkResponse.body?.getReader();
      if (reader) {
        const decoder = new TextDecoder();
        let buffer = '';
        let linesRead = 0;
        
        while (linesRead < 5) {
          const { done, value } = await reader.read();
          if (done) break;
          
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            if (line.trim()) {
              try {
                const data = JSON.parse(line);
                console.log(`📊 ${data.type}:`, data.presetName || data.message || '');
                linesRead++;
              } catch (e) {
                console.log('Raw line:', line);
              }
            }
          }
        }
      }
    } else {
      const error = await bulkResponse.json();
      console.log('❌ Bulk generation failed:', error.error);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testBulkGenerationFix();
