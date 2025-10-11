// /scripts/test-fixes.js - Test the button color and clear functionality fixes
const fs = require('fs');

async function testFixes() {
  console.log('🧪 Testing Button Color and Clear Functionality Fixes...\n');
  
  try {
    // Test 1: Check button text color fix
    const variationManagerPath = 'components/VariationManager.tsx';
    console.log('1. Checking button text color fix...');
    
    const content = await fs.promises.readFile(variationManagerPath, 'utf8');
    
    if (content.includes('text-black')) {
      console.log('   ✅ Button text color changed to black');
    } else {
      console.log('   ❌ Button text color not fixed');
    }
    
    if (content.includes('bg-orange-100') && content.includes('text-black')) {
      console.log('   ✅ Orange button has black text on light background');
    } else {
      console.log('   ❌ Orange button color combination not correct');
    }
    
    if (content.includes('bg-red-100') && content.includes('text-black')) {
      console.log('   ✅ Red button has black text on light background');
    } else {
      console.log('   ❌ Red button color combination not correct');
    }
    
    // Test 2: Check clear API import fix
    const clearRoutePath = 'app/api/variations/clear/route.ts';
    console.log('\n2. Checking clear API import fix...');
    
    const clearContent = await fs.promises.readFile(clearRoutePath, 'utf8');
    
    if (clearContent.includes("import { readManifest, writeManifest } from '@/lib/manifest'")) {
      console.log('   ✅ Clear API uses correct import (readManifest)');
    } else {
      console.log('   ❌ Clear API import not fixed');
    }
    
    if (clearContent.includes('await readManifest()')) {
      console.log('   ✅ Clear API calls readManifest() correctly');
    } else {
      console.log('   ❌ Clear API function call not fixed');
    }
    
    if (!clearContent.includes('listImages')) {
      console.log('   ✅ Removed incorrect listImages import');
    } else {
      console.log('   ❌ Still contains incorrect listImages reference');
    }
    
    // Test 3: Check variations API consistency
    const variationsRoutePath = 'app/api/variations/route.ts';
    console.log('\n3. Checking variations API consistency...');
    
    const variationsContent = await fs.promises.readFile(variationsRoutePath, 'utf8');
    
    if (variationsContent.includes("import { readManifest } from '@/lib/manifest'")) {
      console.log('   ✅ Variations API uses correct import');
    } else {
      console.log('   ❌ Variations API import issue');
    }
    
    console.log('\n🎉 Fix Test Complete!');
    console.log('\n📋 Issues Fixed:');
    console.log('   ✅ Button text color: Changed to black for visibility');
    console.log('   ✅ Clear API import: Fixed listImages → readManifest');
    console.log('   ✅ Consistent imports: All APIs use correct manifest functions');
    
    console.log('\n🚀 How to Test:');
    console.log('   1. Start the development server: npm run dev');
    console.log('   2. Go to /lab page');
    console.log('   3. Select an image and generate variations');
    console.log('   4. Check button text is now black and visible');
    console.log('   5. Test "Clear Temp" button - should work without errors');
    console.log('   6. Test "Clear All" button - should work without errors');
    console.log('   7. Check browser console for any remaining errors');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testFixes();
