// /scripts/test-temp-storage.js - Test the temporary storage system
const fs = require('fs');
const path = require('path');

async function testTempStorage() {
  console.log('🧪 Testing Temporary Storage System...\n');
  
  try {
    // Test 1: Check if temp directory exists
    const tempDir = path.join('IMAGES', '.temp');
    console.log('1. Checking temp directory...');
    
    try {
      await fs.promises.access(tempDir);
      console.log('   ✅ Temp directory exists');
    } catch {
      console.log('   ⚠️  Temp directory does not exist - will be created on first use');
    }
    
    // Test 2: Check if temp-file API endpoint exists
    const tempFileRoute = 'app/api/temp-file/route.ts';
    console.log('\n2. Checking temp-file API endpoint...');
    
    try {
      await fs.promises.access(tempFileRoute);
      console.log('   ✅ Temp-file API endpoint exists');
    } catch {
      console.log('   ❌ Temp-file API endpoint missing');
    }
    
    // Test 3: Check if cleanup API endpoint exists
    const cleanupRoute = 'app/api/cleanup-temp/route.ts';
    console.log('\n3. Checking cleanup API endpoint...');
    
    try {
      await fs.promises.access(cleanupRoute);
      console.log('   ✅ Cleanup API endpoint exists');
    } catch {
      console.log('   ❌ Cleanup API endpoint missing');
    }
    
    // Test 4: Check if VariationCard component has temp indicators
    const variationCardPath = 'components/VariationCard.tsx';
    console.log('\n4. Checking VariationCard component...');
    
    try {
      const content = await fs.promises.readFile(variationCardPath, 'utf8');
      if (content.includes('isTemporary')) {
        console.log('   ✅ VariationCard has temporary indicators');
      } else {
        console.log('   ❌ VariationCard missing temporary indicators');
      }
    } catch {
      console.log('   ❌ VariationCard component not found');
    }
    
    // Test 5: Check if core.ts has temp storage imports
    const corePath = 'lib/core.ts';
    console.log('\n5. Checking core.ts temp storage integration...');
    
    try {
      const content = await fs.promises.readFile(corePath, 'utf8');
      if (content.includes('saveVariationToTemp') && content.includes('isTemporary')) {
        console.log('   ✅ Core.ts has temp storage integration');
      } else {
        console.log('   ❌ Core.ts missing temp storage integration');
      }
    } catch {
      console.log('   ❌ Core.ts not found');
    }
    
    console.log('\n🎉 Temporary Storage System Test Complete!');
    console.log('\n📋 Next Steps:');
    console.log('   1. Start the development server: npm run dev');
    console.log('   2. Generate some variations in the lab');
    console.log('   3. Check that variations show "T" badge (temporary)');
    console.log('   4. Click save button to move to permanent storage');
    console.log('   5. Verify "✓" badge appears (saved)');
    console.log('   6. Check IMAGES/.temp directory for temp files');
    console.log('   7. Check IMAGES/variations/[parentId]/ for saved files');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testTempStorage();
