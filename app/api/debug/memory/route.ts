import { NextResponse } from "next/server";

/**
 * Memory Diagnostics Endpoint
 * 
 * Provides detailed memory analysis for debugging VAE encoding issues
 */

export async function GET(req: Request) {
  try {
    const sharp = require('sharp');
    const fs = require('fs');
    const path = require('path');
    
    const diagnostics = {
      timestamp: new Date().toISOString(),
      system: {
        platform: process.platform,
        nodeVersion: process.version,
        memoryUsage: process.memoryUsage(),
        archive: process.env.ARCH
      },
      sharp: {
        version: sharp.versions,
        availableMemory: process.memoryUsage().heapTotal,
        heapUsed: process.memoryUsage().heapUsed,
        external: process.memoryUsage().external
      },
      images: await analyzeImages(),
      recommendations: []
    };
    
    // Analyze memory patterns and provide recommendations
    const heapUsagePercent = (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100;
    if (heapUsagePercent > 80) {
      diagnostics.recommendations.push('⚠️ High memory usage detected - recommend restart');
    }
    
    if (sharp.format.png?.output.buffer && sharp.format.png.output.buffer > 50000000) {
      diagnostics.recommendations.push('📷 Large PNG processing detected - use smaller image dimensions');
    }
    
    diagnostics.recommendations.push('💡 Use tiled VAE operations for images > 512px');
    diagnostics.recommendations.push('🔧 Process images in 256x256 tiles maximum');
    diagnostics.recommendations.push('⚡ Start ComfyUI with --lowvram --cpu-vae flags');
    
    return NextResponse.json(diagnostics, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
      }
    });
    
  } catch (error) {
    return NextResponse.json({
      error: 'Memory diagnostic failed',
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

async function analyzeImages() {
  try {
    const sharp = require('sharp');
    const fs = require('fs');
    const path = require('path');
    
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    const imagesDir = path.join(process.cwd(), 'public', 'IMAGES');
    const comfyInputDir = path.join(process.cwd(), 'ComfyUI', 'input');
    const comfyOutputDir = path.join(process.cwd(), 'ComfyUI', 'output');
    
    const results = {
      uploads: await analyzeDirectory(uploadsDir),
      images: await analyzeDirectory(imagesDir),
      comfyInput: await analyzeDirectory(comfyInputDir),
      comfyOutput: await analyzeDirectory(comfyOutputDir)
    };
    
    // Find largest images
    const allImages = [];
    Object.entries(results).forEach(([category, data]) => {
      if (data.largestFile) {
        allImages.push({
          category,
          name: data.largestFile.name,
          size: data.largestFile.size,
          dimensions: data.largestFile.dimensions,
          estimatedMemory: data.largestFile.estimatedMemory
        });
      }
    });
    
    allImages.sort((a, b) => b.estimatedMemory - a.estimatedMemory);
    
    return {
      directories: results,
      largestImages: allImages.slice(0, 5), // Top 5 largest images
      recommendations: generateImageRecommendations(allImages)
    };
    
  } catch (error) {
    return { error: `Analysis failed: ${error.message}` };
  }
}

async function analyzeDirectory(dirPath: string) {
  try {
    const fs = require('fs');
    const path = require('path');
    const sharp = require('sharp');
    
    if (!fs.existsSync(dirPath)) {
      return { exists: false };
    }
    
    const files = fs.readdirSync(dirPath);
    const imageFiles = files.filter((file: string) => 
      /\.(jpg|jpeg|png|webp)$/i.test(file)
    );
    
    const results = [];
    let largestFile = null;
    let totalSize = 0;
    
    for (const file of imageFiles.slice(0, 10)) { // Analyze first 10 files
      const filePath = path.join(dirPath, file);
      const stats = fs.statSync(filePath);
      
      try {
        const metadata = await sharp(filePath).metadata();
        const fileData = {
          name: file,
          size: stats.size,
          dimensions: `${metadata.width}x${metadata.height}`,
          estimatedMemory: estimateVAEMemory(metadata.width || 0, metadata.height || 0),
          format: metadata.format
        };
        
        results.push(fileData);
        totalSize += stats.size;
        
        if (!largestFile || fileData.estimatedMemory > largestFile.estimatedMemory) {
          largestFile = fileData;
        }
      } catch (error) {
        console.warn(`Failed to analyze ${file}:`, error.message);
      }
    }
    
    return {
      exists: true,
      count: imageFiles.length,
      analyzed: results.length,
      totalSize,
      largestFile,
      files: results
    };
    
  } catch (error) {
    return { error: `Directory analysis failed: ${error.message}` };
  }
}

function estimateVAEMemory(width: number, height: number): number {
  // VAE encodes images to latents which are roughly 1/8 the size
  // FP16 encoding uses 2 bytes per pixel, plus attention overhead
  const pixels = width * height;
  const latentPixels = pixels / 64; // 1/8 reduction in each dimension
  
  // Memory estimation: latent space + attention mechanism overhead
  const baseMemory = latentPixels * 2; // FP16 base memory
  const attentionOverhead = pixels * 0.1; // Rough attention overhead
  const safetyMultiplier = 2.5; // Safety buffer for intermediate tensors
  
  return (baseMemory + attentionOverhead) * safetyMultiplier;
}

function generateImageRecommendations(images: any[]) {
  const recommendations = [];
  
  const largeImages = images.filter(img => img.estimatedMemory > 100000000); // > 100MB estimated
  
  if (largeImages.length > 0) {
    recommendations.push(`🚨 ${largeImages.length} images found that may cause memory explosion (>100MB estimated)`);
    recommendations.push('💡 Largest images:', largeImages.slice(0, 3).map(img => 
      `${img.name} (${img.dimensions}, ~${Math.round(img.estimatedMemory / 1000000)}MB est.)`
    ));
  }
  
  const oversizedImages = images.filter(img => {
    const [w, h] = img.dimensions.split('x').map(Number);
    return Math.max(w, h) > 1024;
  });
  
  if (oversizedImages.length > 0) {
    recommendations.push(`⚠️ ${oversizedImages.length} images exceed 1024px in either dimension`);
    recommendations.push('🔧 Resize oversized images to 512x512 or smaller before processing');
  }
  
  return recommendations;
}
