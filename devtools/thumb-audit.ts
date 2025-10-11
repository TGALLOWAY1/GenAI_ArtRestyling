#!/usr/bin/env node

// /devtools/thumb-audit.ts
// Scans thumbs directory and prints metadata about image files
// Safe to delete - this tool does not affect core application logic

import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

type ThumbInfo = {
  filename: string;
  size: number;
  width: number;
  height: number;
  format: string;
  meanLuma: number;
  error?: string;
};

async function auditThumbnails(thumbDir: string) {
  try {
    const files = await fs.readdir(thumbDir);
    const imageFiles = files.filter(file => 
      /\.(jpg|jpeg|png|webp|svg)$/i.test(file)
    );

    if (imageFiles.length === 0) {
      console.log('📂 No image files found in:', thumbDir);
      return;
    }

    console.log(`📂 Scanning ${thumbDir}`);
    console.log(`📊 Found ${imageFiles.length} image files`);
    console.log('');

    const auditResults: ThumbInfo[] = [];

    for (const filename of imageFiles) {
      const filePath = path.join(thumbDir, filename);
      const stat = await fs.stat(filePath);
      
      try {
        // Get image metadata
        const metadata = await sharp(filePath).metadata();
        const stats = await sharp(filePath).stats();
        
        auditResults.push({
          filename,
          size: stat.size,
          width: metadata.width || 0,
          height: metadata.height || 0,
          format: metadata.format || 'unknown',
          meanLuma: stats.channels[0]?.mean || 0
        });
      } catch (error) {
        auditResults.push({
          filename,
          size: stat.size,
          width: 0,
          height: 0,
          format: 'unknown',
          meanLuma: 0,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // Print results table
    console.log('📋 Thumbnail Audit Results:');
    console.log('─'.repeat(80));
    console.log(`${'Filename'.padEnd(25)} ${'Size'.padEnd(8)} ${'Dims'.padEnd(12)} ${'Format'.padEnd(8)} ${'Brightness'.padEnd(10)} ${'Status'}`);
    console.log('─'.repeat(80));

    let totalSize = 0;
    let errors = 0;

    for (const result of auditResults) {
      totalSize += result.size;
      
      const dims = result.error ? 'ERROR' : `${result.width}×${result.height}`;
      const format = result.format || 'unknown';
      const brightness = result.error ? 'N/A' : result.meanLuma.toFixed(1);
      const status = result.error ? `❌ ${result.error.slice(0, 20)}` : '✅ OK';
      
      console.log(
        `${result.filename.padEnd(25)} ` +
        `${formatBytes(result.size).padEnd(8)} ` +
        `${dims.padEnd(12)} ` +
        `${format.padEnd(8)} ` +
        `${brightness.padEnd(10)} ` +
        status
      );

      if (result.error) errors++;
    }

    console.log('─'.repeat(80));
    console.log(`📊 Summary: ${imageFiles.length - errors}/${imageFiles.length} files OK`);
    console.log(`💾 Total size: ${formatBytes(totalSize)}`);

    if (errors > 0) {
      console.log(`⚠️  ${errors} files had errors and may cause broken thumbnails`);
    }

  } catch (error) {
    console.error('❌ Failed to audit thumbnails:', error);
    process.exit(1);
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

async function main() {
  const thumbDir = process.argv[2] || 'IMAGES/.thumbs';
  
  console.log('🔍 Thumbnail Audit Tool');
  console.log('');

  try {
    await fs.access(thumbDir);
    await auditThumbnails(thumbDir);
  } catch (error) {
    console.error(`❌ Directory not found: ${thumbDir}`);
    console.log('');
    console.log('Usage:');
    console.log('  node devtools/thumb-audit.ts [directory]');
    console.log('');
    console.log('Examples:');
    console.log('  node devtools/thumb-audit.ts IMAGES/.thumbs');
    console.log('  node devtools/thumb-audit.ts public/variations');
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
