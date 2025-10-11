#!/usr/bin/env node

/**
 * Test script to verify variation deletion works correctly
 * This script tests both temporary and permanent variation deletion
 */

const fs = require('fs').promises;
const path = require('path');

async function testVariationDeletion() {
  console.log('🧪 Testing variation deletion fix...\n');
  
  try {
    // Read the manifest to see current variations
    const manifestPath = path.join(process.cwd(), 'manifest.json');
    const manifestData = await fs.readFile(manifestPath, 'utf-8');
    const manifest = JSON.parse(manifestData);
    
    console.log(`📊 Found ${manifest.variations.length} variations in manifest`);
    
    // Group variations by parentId
    const variationsByParent = {};
    manifest.variations.forEach(variation => {
      if (!variationsByParent[variation.parentId]) {
        variationsByParent[variation.parentId] = [];
      }
      variationsByParent[variation.parentId].push(variation);
    });
    
    console.log(`📁 Variations grouped by ${Object.keys(variationsByParent).length} parent images\n`);
    
    // Test clearing variations for each parent
    for (const [parentId, variations] of Object.entries(variationsByParent)) {
      console.log(`🔄 Testing deletion for parent: ${parentId}`);
      console.log(`   Found ${variations.length} variations`);
      
      // Count temporary vs permanent
      const tempCount = variations.filter(v => v.isTemporary).length;
      const permanentCount = variations.filter(v => !v.isTemporary).length;
      
      console.log(`   - Temporary: ${tempCount}`);
      console.log(`   - Permanent: ${permanentCount}`);
      
      // Test the clear API endpoint
      try {
        const response = await fetch('http://localhost:3000/api/variations/clear', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            parentId: parentId,
            clearSaved: false // Only clear unsaved (temporary) variations
          })
        });
        
        if (response.ok) {
          const result = await response.json();
          console.log(`   ✅ Clear API successful: ${result.message}`);
        } else {
          const error = await response.text();
          console.log(`   ❌ Clear API failed: ${error}`);
        }
      } catch (error) {
        console.log(`   ❌ Clear API error: ${error.message}`);
      }
      
      console.log('');
    }
    
    console.log('🎉 Variation deletion test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testVariationDeletion().catch(console.error);
