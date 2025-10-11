#!/usr/bin/env node

/**
 * Script to regenerate thumbnails for existing variations
 * Usage: node scripts/regenerate-thumbnails.js [pattern]
 * 
 * Examples:
 * - node scripts/regenerate-thumbnails.js                          # Regenerate all
 * - node scripts/regenerate-thumbnails.js fire-3                   # Only fire-3 variations
 * - node scripts/regenerate-thumbnails.js --check-black            # Check for black thumbnails only
 */

const fs = require('fs/promises');
const path = require('path');

// Import the imaging functions we just created
async function importImaging() {
  try {
    // Try ES modules import
    const imaging = await import('../lib/imaging.js');
    return imaging;
  } catch {
    try {
      // Try CommonJS require for older setups
      return require('../lib/imaging.ts');
    } catch (error) {
      console.error('Could not import imaging library:', error.message);
      process.exit(1);
    }
  }
}

async function regenerateThumbnails(pattern = null, checkOnly = false) {
  const imaging = await importImaging();
  const imagesDir = path.join(process.cwd(), 'IMAGES');
  const variationsDir = path.join(imagesDir, 'variations');
  
  if (!fs.access(variationsDir).then(() => true, () => false)) {
    console.log('No variations directory found');
    return;
  }
  
  let processed = 0;
  let regenerated = 0;
  let blackFound = 0;
  let errors = 0;
  
  // Find all variation files
  const variationFiles = [];
  
  async function scanDir(dirPath) {
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          // Check if this matches our pattern
          if (!pattern || entry.name.includes(pattern)) {
            await scanDir(fullPath);
          }
        } else if (entry.isFile() && /\.(png|jpg|jpeg|webp)$/i.test(entry.name)) {
          // This is a variation file
          variationFiles.push(fullPath);
        }
      }
    } catch (error) {
      console.error(`Error scanning ${dirPath}:`, error.message);
    }
  }
  
  console.log('Scanning for variation files...');
  await scanDir(variationsDir);
  
  console.log(`Found ${variationFiles.length} variation files`);
  
  for (const variationFile of variationFiles) {
    try {
      processed++;
      
      const relativePath = path.relative(imagesDir, variationFile);
      const fileName = path.basename(variationFile, path.extname(variationFile));
      const baseNameNoExt = fileName;
      
      console.log(`Processing [${processed}/${variationFiles.length}]: ${relativePath}`);
      
      if (checkOnly) {
        // Just check if thumbnail exists and analyze it
        try {
          const thumbResult = await imaging.ensureThumbnail(variationFile, baseNameNoExt);
          
          // Try to analyze the existing thumbnail for darkness
          const thumbBuffer = await fs.readFile(thumbResult.thumbAbs);
          const sharp = await import('sharp');
          const stats = await sharp.default(thumbBuffer).stats();
          const meanLuma = stats.channels?.[0]?.mean ?? 0;
          
          if (meanLuma < 1.0) {
            console.log(`  ⚠️  BLACK THUMBNAIL detected: meanLuma=${meanLuma.toFixed(2)}`);
            blackFound++;
          } else {
            console.log(`  ✅ Thumbnail OK: meanLuma=${meanLuma.toFixed(2)}`);
          }
        } catch (thumbError) {
          console.log(`  📝 No thumbnail found yet`);
        }
      } else {
        // Generate/regenerate thumbnail
        const thumbResult = await imaging.ensureThumbnail(variationFile, baseNameNoExt);
        
        // Validate the generated thumbnail
        const thumbBuffer = await fs.readFile(thumbResult.thumbAbs);
        const sharp = await import('sharp');
        const stats = await sharp.default(thumbBuffer).stats();
        const meanLuma = stats.channels?.[0]?.mean ?? 0;
        
        console.log(`  Generated: ${thumbResult.thumbRel} (meanLuma: ${meanLuma.toFixed(2)})`);
        
        if (meanLuma < 1.0) {
          console.log(`    ⚠️  Warning: Thumbnail appears dark`);
          
          // Attempt repair
          console.log(`    🔧 Attempting auto-repair...`);
          const repairedThumbBuffer = await sharp.default(variationFile)
            .rotate()
            .toColourspace('srgb')
            .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
            .flatten({ background: '#ffffff' })
            .webp({ effort: 4, quality: 85 })
            .toBuffer();
          
          await fs.writeFile(thumbResult.thumbAbs, repairedThumbBuffer);
          
          const repairStats = await sharp.default(repairedThumbBuffer).stats();
          const repairMeanLuma = repairStats.channels?.[0]?.mean ?? 0;
          
          console.log(`    🎯 Repaired: meanLuma=${repairMeanLuma.toFixed(2)}`);
        }
        
        regenerated++;
      }
      
    } catch (error) {
      console.error(`  ❌ Error processing ${variationFile}:`, error.message);
      errors++;
    }
  }
  
  console.log('\n--- Summary ---');
  console.log(`Processed: ${processed} files`);
  if (checkOnly) {
    console.log(`Black thumbnails found: ${blackFound}`);
  } else {
    console.log(`Regenerated: ${regenerated} thumbnails`);
  }
  if (errors > 0) {
    console.log(`Errors: ${errors}`);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const checkOnly = args.includes('--check-black');
const pattern = args.find(arg => !arg.startsWith('--')) || null;

regenerateThumbnails(pattern, checkOnly).catch(error => {
  console.error('Script failed:', error);
  process.exit(1);
});
