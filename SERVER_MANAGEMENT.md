# Server Management Guide

This guide explains how to manage the development servers for the AI Art Minimal project, including ComfyUI integration.

## Quick Start

### Start Development Server (with ComfyUI)
```bash
# Standard start (kills existing processes and starts both servers)
npm run dev

# Clean start (same as above)
npm run dev:clean

# Using the server manager script directly
npm run server
```

### Start Lab Server (with ComfyUI)
```bash
# Standard start
npm run dev:lab

# Clean start
npm run dev:lab:clean

# Using the server manager script directly
npm run server:lab
```

### Start Next.js Only (without ComfyUI)
```bash
# If you want to run Next.js without ComfyUI management
npm run dev:nextjs
npm run dev:lab:nextjs
```

## Server Management Commands

### Kill Processes
```bash
# Kill main dev server (port 3000)
npm run kill:dev

# Kill lab server (port 3001)
npm run kill:lab

# Kill ComfyUI server (port 8188)
npm run kill:comfy

# Kill all servers (Next.js + ComfyUI)
npm run kill:all
```

### Manual Port Cleanup
```bash
# Kill process on specific port
lsof -ti:3000 | xargs kill -9

# Kill process on lab port
lsof -ti:3001 | xargs kill -9

# Kill ComfyUI process
lsof -ti:8188 | xargs kill -9
```

## ComfyUI Setup

### Prerequisites
1. **Install ComfyUI** in a directory of your choice
2. **Set the COMFY_PATH environment variable** to point to your ComfyUI directory

```bash
# Example: Set ComfyUI path
export COMFY_PATH=/path/to/ComfyUI

# Or add to your shell profile (.bashrc, .zshrc, etc.)
echo 'export COMFY_PATH=/path/to/ComfyUI' >> ~/.bashrc
```

### ComfyUI Requirements
Make sure ComfyUI dependencies are installed:
```bash
cd $COMFY_PATH
pip install -r requirements.txt
```

## Server Manager Script

The `scripts/server.js` script provides enhanced server management with ComfyUI integration:

```bash
# Start main server with ComfyUI auto-cleanup
node scripts/server.js

# Start lab server with ComfyUI auto-cleanup
node scripts/server.js 3001 lab

# Make script executable (one-time setup)
chmod +x scripts/server.js
```

### Features
- Automatically kills existing processes on target ports (3000, 3001, 8188)
- Starts ComfyUI on port 8188 before starting Next.js
- Handles graceful shutdown on Ctrl+C (kills both servers)
- Provides clear status messages
- Works with both main and lab servers
- Validates ComfyUI installation and dependencies

## Troubleshooting

### Port Already in Use
If you see `EADDRINUSE` errors:

1. **Quick fix**: Use the clean start commands
   ```bash
   npm run dev:clean
   ```

2. **Manual cleanup**: Kill processes manually
   ```bash
   npm run kill:all
   ```

3. **Check what's using the ports**:
   ```bash
   lsof -i:3000
   lsof -i:3001
   lsof -i:8188
   ```

### ComfyUI Issues
If ComfyUI fails to start:

1. **Check ComfyUI path**:
   ```bash
   echo $COMFY_PATH
   ls -la $COMFY_PATH
   ```

2. **Verify ComfyUI installation**:
   ```bash
   cd $COMFY_PATH
   python main.py --help
   ```

3. **Install missing dependencies**:
   ```bash
   cd $COMFY_PATH
   pip install -r requirements.txt
   ```

4. **Check Python version** (ComfyUI requires Python 3.8+):
   ```bash
   python --version
   ```

### Server Won't Start
1. Ensure no other processes are using the ports
2. Check for any Node.js processes that might be stuck
3. Try restarting your terminal
4. Use the server manager script for better error handling
5. Verify ComfyUI is properly installed and accessible

## Development Workflow

### Recommended Workflow
1. **First time setup**:
   ```bash
   # Set ComfyUI path
   export COMFY_PATH=/path/to/ComfyUI
   
   # Install dependencies
   npm install
   
   # Start both servers
   npm run dev:clean
   ```

2. **Daily development**:
   ```bash
   # Start with clean slate (kills all processes and restarts)
   npm run dev:clean
   ```

3. **When switching between main and lab**:
   ```bash
   # Stop all servers
   npm run kill:all
   
   # Start desired server
   npm run dev:clean        # for main gallery
   npm run dev:lab:clean    # for lab interface
   ```

4. **When ComfyUI needs restart**:
   ```bash
   # Kill just ComfyUI
   npm run kill:comfy
   
   # Restart everything
   npm run dev:clean
   ```

### PhotoSwipe Testing
After implementing PhotoSwipe, test the gallery functionality:

1. Start the server: `npm run dev:clean`
2. Open http://127.0.0.1:3000
3. Upload a hero image in the lab interface
4. Generate variants
5. Test PhotoSwipe lightbox by clicking images in the gallery

## Port Configuration

- **Main Gallery**: http://127.0.0.1:3000
- **Lab Interface**: http://127.0.0.1:3001
- **ComfyUI**: http://127.0.0.1:8188

All servers can run simultaneously. The server manager script ensures ComfyUI starts before Next.js to avoid connection issues.
