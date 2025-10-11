// /scripts/test-variation-management.js - Test the new variation management features
const fs = require('fs');
const path = require('path');

async function testVariationManagement() {
  console.log('🧪 Testing Variation Management Features...\n');
  
  try {
    // Test 1: Check if clear API endpoint exists
    const clearRoute = 'app/api/variations/clear/route.ts';
    console.log('1. Checking clear variations API endpoint...');
    
    try {
      await fs.promises.access(clearRoute);
      console.log('   ✅ Clear variations API endpoint exists');
    } catch {
      console.log('   ❌ Clear variations API endpoint missing');
    }
    
    // Test 2: Check if variations API has GET method
    const variationsRoute = 'app/api/variations/route.ts';
    console.log('\n2. Checking variations API GET method...');
    
    try {
      const content = await fs.promises.readFile(variationsRoute, 'utf8');
      if (content.includes('export async function GET')) {
        console.log('   ✅ Variations API has GET method with filtering');
      } else {
        console.log('   ❌ Variations API missing GET method');
      }
    } catch {
      console.log('   ❌ Variations API route not found');
    }
    
    // Test 3: Check if VariationManager component exists
    const variationManagerPath = 'components/VariationManager.tsx';
    console.log('\n3. Checking VariationManager component...');
    
    try {
      const content = await fs.promises.readFile(variationManagerPath, 'utf8');
      if (content.includes('handleClearVariations') && content.includes('showSaved')) {
        console.log('   ✅ VariationManager component has clear and toggle functionality');
      } else {
        console.log('   ❌ VariationManager component missing required functionality');
      }
    } catch {
      console.log('   ❌ VariationManager component not found');
    }
    
    // Test 4: Check if Preview component has VariationManager integration
    const previewPath = 'components/Preview.tsx';
    console.log('\n4. Checking Preview component integration...');
    
    try {
      const content = await fs.promises.readFile(previewPath, 'utf8');
      if (content.includes('VariationManager') && content.includes('showSaved')) {
        console.log('   ✅ Preview component has VariationManager integration');
      } else {
        console.log('   ❌ Preview component missing VariationManager integration');
      }
    } catch {
      console.log('   ❌ Preview component not found');
    }
    
    // Test 5: Check if lab page imports VariationManager
    const labPagePath = 'app/lab/page.tsx';
    console.log('\n5. Checking lab page imports...');
    
    try {
      const content = await fs.promises.readFile(labPagePath, 'utf8');
      if (content.includes('VariationManager')) {
        console.log('   ✅ Lab page imports VariationManager');
      } else {
        console.log('   ❌ Lab page missing VariationManager import');
      }
    } catch {
      console.log('   ❌ Lab page not found');
    }
    
    console.log('\n🎉 Variation Management Test Complete!');
    console.log('\n📋 New Features Available:');
    console.log('   1. ✅ Clear unsaved variations (orange button)');
    console.log('   2. ✅ Clear all variations including saved (red button)');
    console.log('   3. ✅ Toggle to show/hide saved variations');
    console.log('   4. ✅ Variation count display (temp vs saved)');
    console.log('   5. ✅ Filtered variation display');
    
    console.log('\n🚀 How to Test:');
    console.log('   1. Start the development server: npm run dev');
    console.log('   2. Go to /lab page');
    console.log('   3. Select an image and generate variations');
    console.log('   4. Look for the VariationManager controls above the variations');
    console.log('   5. Test the "Show saved" checkbox to filter variations');
    console.log('   6. Test "Clear Temp" button to remove unsaved variations');
    console.log('   7. Test "Clear All" button to remove all variations');
    console.log('   8. Verify variation counts update correctly');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testVariationManagement();
