#!/usr/bin/env node

const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const PORT = process.argv[2] || '3000';
const COMMAND = process.argv[3] || 'dev';

// ComfyUI configuration
const COMFY_PORT = '8188';
const COMFY_PATH = process.env.COMFY_PATH || './ComfyUI'; // Default path, can be overridden

// Function to kill processes on a specific port
function killPort(port) {
  return new Promise((resolve) => {
    exec(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`, (error) => {
      // Ignore errors - port might not be in use
      console.log(`Cleaned up port ${port}`);
      resolve();
    });
  });
}

// Function to check if ComfyUI is running
function isComfyUIRunning() {
  return new Promise((resolve) => {
    exec(`lsof -ti:${COMFY_PORT}`, (error) => {
      resolve(!error); // If no error, process is running
    });
  });
}

// Function to start ComfyUI
function startComfyUI() {
  return new Promise((resolve, reject) => {
    // Check if ComfyUI directory exists
    if (!fs.existsSync(COMFY_PATH)) {
      console.log(`⚠️  ComfyUI not found at ${COMFY_PATH}`);
      console.log(`   Set COMFY_PATH environment variable to your ComfyUI directory`);
      console.log(`   Example: export COMFY_PATH=/path/to/ComfyUI`);
      resolve(false);
      return;
    }

    console.log(`Starting ComfyUI on port ${COMFY_PORT}...`);
    
    const comfyProcess = spawn('/usr/bin/python3', ['main.py', '--listen', '127.0.0.1', '--port', COMFY_PORT], {
      cwd: COMFY_PATH,
      stdio: 'pipe',
      shell: false
    });

    // Store reference for cleanup
    global.comfyProcess = comfyProcess;

    comfyProcess.stdout.on('data', (data) => {
      const output = data.toString();
      console.log(`ComfyUI: ${output.trim()}`);
      if (output.includes('Starting server') || output.includes('To see the GUI go to')) {
        console.log(`✅ ComfyUI started on http://127.0.0.1:${COMFY_PORT}`);
        resolve(true);
      }
    });

    comfyProcess.stderr.on('data', (data) => {
      const error = data.toString();
      console.log(`ComfyUI Error: ${error.trim()}`);
      if (error.includes('Address already in use')) {
        console.log(`⚠️  ComfyUI already running on port ${COMFY_PORT}`);
        resolve(true);
      } else if (error.includes('No module named')) {
        console.log(`❌ ComfyUI dependencies not installed. Run: pip install -r requirements.txt`);
        resolve(false);
      }
    });

    comfyProcess.on('error', (error) => {
      console.log(`❌ Failed to start ComfyUI: ${error.message}`);
      resolve(false);
    });

    // Timeout after 30 seconds (increased for slower startup)
    setTimeout(() => {
      console.log(`⚠️  ComfyUI startup timeout - may still be starting`);
      resolve(true);
    }, 30000);
  });
}

// Function to start the server
function startServer(port, command) {
  const nextCommand = command === 'lab' ? 'dev:lab' : 'dev';
  const nextPort = command === 'lab' ? '3001' : port;
  
  console.log(`Starting Next.js server on port ${nextPort}...`);
  
  const child = spawn('npm', ['run', nextCommand], {
    stdio: 'inherit',
    shell: true,
    cwd: path.join(__dirname, '..')
  });

  // Store reference for cleanup
  global.nextProcess = child;

  // Handle process termination
  process.on('SIGINT', () => {
    console.log('\nShutting down servers...');
    
    // Kill Next.js process
    if (global.nextProcess) {
      global.nextProcess.kill('SIGINT');
    }
    
    // Kill ComfyUI process
    if (global.comfyProcess) {
      global.comfyProcess.kill('SIGINT');
    }
    
    // Clean up ports
    killPort(COMFY_PORT);
    killPort(nextPort);
    
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\nShutting down servers...');
    
    if (global.nextProcess) {
      global.nextProcess.kill('SIGTERM');
    }
    
    if (global.comfyProcess) {
      global.comfyProcess.kill('SIGTERM');
    }
    
    killPort(COMFY_PORT);
    killPort(nextPort);
    
    process.exit(0);
  });

  child.on('close', (code) => {
    console.log(`Next.js server process exited with code ${code}`);
    
    // Clean up ComfyUI when Next.js exits
    if (global.comfyProcess) {
      global.comfyProcess.kill('SIGINT');
    }
    
    process.exit(code);
  });
}

// Main execution
async function main() {
  console.log('AI Art Minimal - Server Manager');
  console.log('================================');
  
  // Kill existing processes
  console.log('Cleaning up existing processes...');
  await killPort(PORT);
  await killPort(COMFY_PORT);
  if (COMMAND === 'lab') {
    await killPort('3001');
  }
  
  // Start ComfyUI first
  console.log('\nStarting ComfyUI...');
  const comfyStarted = await startComfyUI();
  
  if (comfyStarted) {
    console.log('\nStarting Next.js server...');
    // Start the Next.js server
    startServer(PORT, COMMAND);
  } else {
    console.log('\n❌ Failed to start ComfyUI. Please check your setup.');
    console.log('   Make sure ComfyUI is installed and dependencies are available.');
    process.exit(1);
  }
}

main().catch(console.error);
