#!/usr/bin/env node

/**
 * Script to download a Stable Diffusion model checkpoint for ComfyUI
 * Usage: node scripts/download-model.js [model-name]
 * 
 * Available models:
 * - sdxl-base: Stable Diffusion XL Base 1.0 (recommended)
 * - sd15: Stable Diffusion 1.5
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

const models = {
  'sdxl-base': {
    name: 'sd_xl_base_1.0.safetensors',
    url: 'https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors',
    size: '6.6GB'
  },
  'sd15': {
    name: 'v1-5-pruned-emaonly.safetensors',
    url: 'https://huggingface.co/runwayml/stable-diffusion-v1-5/resolve/main/v1-5-pruned-emaonly.safetensors',
    size: '4.3GB'
  }
};

async function downloadWithCurl(url, filepath) {
  console.log('Using curl for download (handles redirects better)...');
  try {
    await execAsync(`curl -L -o "${filepath}" "${url}"`);
    console.log('✅ Download completed!');
    return true;
  } catch (error) {
    console.error('❌ Curl download failed:', error.message);
    return false;
  }
}

async function downloadFile(url, filepath) {
  // Try curl first (better redirect handling)
  const curlSuccess = await downloadWithCurl(url, filepath);
  if (curlSuccess) {
    return;
  }
  
  console.log('Falling back to Node.js HTTPS...');
  
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(filepath);
    
    const request = https.get(url, (response) => {
      // Handle redirects
      if (response.statusCode === 302 || response.statusCode === 301) {
        const redirectUrl = response.headers.location;
        console.log(`Following redirect to: ${redirectUrl}`);
        file.close();
        fs.unlink(filepath, () => {}); // Clean up partial file
        return downloadFile(redirectUrl, filepath).then(resolve).catch(reject);
      }
      
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: ${response.statusCode}`));
        return;
      }
      
      const totalSize = parseInt(response.headers['content-length'], 10);
      let downloadedSize = 0;
      
      response.on('data', (chunk) => {
        downloadedSize += chunk.length;
        const progress = totalSize ? ((downloadedSize / totalSize) * 100).toFixed(1) : 'Unknown';
        const downloadedMB = (downloadedSize / 1024 / 1024).toFixed(1);
        const totalMB = totalSize ? (totalSize / 1024 / 1024).toFixed(1) : 'Unknown';
        process.stdout.write(`\rDownloading... ${progress}% (${downloadedMB}MB / ${totalMB}MB)`);
      });
      
      response.pipe(file);
      
      file.on('finish', () => {
        file.close();
        console.log('\n✅ Download completed!');
        resolve();
      });
      
      file.on('error', (err) => {
        fs.unlink(filepath, () => {}); // Delete the file on error
        reject(err);
      });
    });
    
    request.on('error', reject);
  });
}

async function main() {
  const modelName = process.argv[2] || 'sdxl-base';
  
  if (!models[modelName]) {
    console.error(`❌ Unknown model: ${modelName}`);
    console.log('Available models:');
    Object.keys(models).forEach(key => {
      console.log(`  - ${key}: ${models[key].name} (${models[key].size})`);
    });
    process.exit(1);
  }
  
  const model = models[modelName];
  const comfyPath = path.join(process.cwd(), 'ComfyUI', 'models', 'checkpoints');
  const filepath = path.join(comfyPath, model.name);
  
  // Ensure directory exists
  if (!fs.existsSync(comfyPath)) {
    fs.mkdirSync(comfyPath, { recursive: true });
  }
  
  // Check if file already exists
  if (fs.existsSync(filepath)) {
    console.log(`✅ Model ${model.name} already exists at ${filepath}`);
    return;
  }
  
  console.log(`📥 Downloading ${model.name} (${model.size})...`);
  console.log(`📍 Saving to: ${filepath}`);
  console.log('');
  
  try {
    await downloadFile(model.url, filepath);
    console.log(`🎉 Successfully downloaded ${model.name}!`);
    console.log('');
    console.log('Next steps:');
    console.log('1. Restart ComfyUI if it\'s running');
    console.log('2. Try generating variations again');
    console.log('');
    console.log('If you want to use this model by default, set the environment variable:');
    console.log(`export SDXL_CKPT="${model.name}"`);
  } catch (error) {
    console.error(`❌ Download failed: ${error.message}`);
    process.exit(1);
  }
}

main().catch(console.error);
