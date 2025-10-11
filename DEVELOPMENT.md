# Development Guide

This guide covers all aspects of development workflow, troubleshooting, and server management for the AI Art Minimal project.

## Quick Start

### Start Development Server (with ComfyUI)
```bash
# Standard start (kills existing processes and starts both servers)
npm run dev

# Clean start (same as above)
npm run dev:clean
```

### Start Lab Server (with ComfyUI)
```bash
# Standard start
npm run dev:lab

# Clean start
npm run dev:lab:clean
```

### Start Next.js Only (without ComfyUI)
```bash
# If you want to run Next.js without ComfyUI management
npm run dev:nextjs
npm run dev:lab:nextjs
```

## ComfyUI Management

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

### ComfyUI Setup

#### Quick Fix for "No model checkpoints found" Error

If you're getting an error when trying to generate variations, it's likely because ComfyUI doesn't have any AI models installed.

**Option 1: Automatic Download (Recommended)**
```bash
node scripts/download-model.js sdxl-base
```

**Option 2: Manual Download**
1. Download a Stable Diffusion model from Hugging Face:
   - **SDXL Base** (recommended): https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
   - **SD 1.5** (smaller): https://huggingface.co/runwayml/stable-diffusion-v1-5

2. Place the `.safetensors` file in `ComfyUI/models/checkpoints/`

3. Restart ComfyUI if it's running

**Option 3: Use Different Model**
```bash
export SDXL_CKPT="your-model-name.safetensors"
```

### Health Check
```bash
curl http://localhost:3000/api/comfy-health
```

This will tell you:
- If ComfyUI is running
- What models are available
- Any setup issues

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

## Troubleshooting

### "Generate 4" Not Working

**Issue: "ComfyUI is not reachable" Error**

Symptoms:
- Generate 4 button fails immediately
- Error message: "ComfyUI is not reachable at http://127.0.0.1:8188"
- No images are generated

**Solutions (in order):**
1. **Quick Fix**: Run `npm run dev:comfy`
2. **Verify**: Run `npm run health:comfy`
3. **Full Restart**: Run `npm run kill:all && npm run dev`
4. **Check Port**: Ensure port 8188 is not used by other services

### ComfyUI Starts But Generation Fails

**Check these in order:**
1. **Models**: Verify SDXL checkpoint is in `ComfyUI/models/checkpoints/`
2. **IP-Adapter**: Ensure IP-Adapter weights are in `ComfyUI/models/ipadapter/`
3. **Memory**: Check GPU memory usage, reduce batch size if needed
4. **Logs**: Check ComfyUI console output for specific errors

### ComfyUI Generation Errors

**Current Issue: "Broken pipe" Error**

The generation is failing with a "Broken pipe" error in the progress bar (tqdm) during the sampling process. This is a common issue with ComfyUI in certain environments.

**Solutions Implemented:**
- **EXIF Data Stripping**: Removes problematic metadata from JPEG files
- **Image Resizing**: Automatically resizes large images to 1024x1024 max
- **Format Conversion**: Converts to PNG for better ComfyUI compatibility
- **Progress Bar Error Detection**: Detects broken pipe errors
- **Output Checking**: Checks if generation completed despite error
- **Graceful Fallback**: Attempts to extract images even with progress bar errors
- **Changed Sampler**: Switched from "euler" to "dpmpp_2m" for better stability
- **Reduced Steps**: Using 4 steps for faster generation

**Manual Solutions:**
```bash
# Option 1: Restart ComfyUI
pkill -f "python.*main.py"
cd ComfyUI
python main.py --listen 127.0.0.1 --port 8188

# Option 2: Use Different Environment
cd ComfyUI
python main.py --listen 127.0.0.1 --port 8188 --disable-auto-launch

# Option 3: Check System Resources
free -h
nvidia-smi
```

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

### ComfyUI Won't Start
1. Check if conda environment exists: `conda env list`
2. Verify ComfyUI directory exists: `ls ComfyUI/`
3. Check Python dependencies: `pip list | grep torch`
4. Try ultra-low memory mode: `npm run dev:comfy:ultra`

### Server Won't Start
1. Ensure no other processes are using the ports
2. Check for any Node.js processes that might be stuck
3. Try restarting your terminal
4. Use the server manager script for better error handling
5. Verify ComfyUI is properly installed and accessible

## Environment Variables

Ensure these are set in `.env.local`:
```
COMFY_URL=http://127.0.0.1:8188
UPLOAD_DIR=public/uploads
MAX_SIZE_MB=8
MAX_DIM=2048
DRAFT_STEPS=4
REFINE_STEPS=24
COMFY_PATH=/path/to/ComfyUI
```

## Common Commands Reference

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start both Next.js and ComfyUI |
| `npm run dev:comfy` | Start ComfyUI only |
| `npm run dev:nextjs` | Start Next.js only |
| `npm run health:comfy` | Check ComfyUI status |
| `npm run kill:all` | Stop all services |
| `npm run dev:comfy:ultra` | Start ComfyUI with ultra-low memory settings |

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

## Error Prevention Rules

### Rule 1: Always Use `npm run dev`
- This ensures both services start together
- Prevents the most common "Generate 4" failure

### Rule 2: Check Health Before Testing
- Run `npm run health:comfy` before testing generation
- Verify ComfyUI responds with HTML content

### Rule 3: Handle Port Conflicts
- If port 8188 is busy, ComfyUI won't start
- Use `npm run kill:all` to free up ports
- Check for other ComfyUI instances running

### Rule 4: Monitor Resource Usage
- ComfyUI requires significant GPU memory
- Reduce batch size if generation fails
- Use `npm run dev:comfy:ultra` for low-memory systems

## Port Configuration

- **Main Gallery**: http://127.0.0.1:3000
- **Lab Interface**: http://127.0.0.1:3001
- **ComfyUI**: http://127.0.0.1:8188

All servers can run simultaneously. The server manager script ensures ComfyUI starts before Next.js to avoid connection issues.

## Testing

### Test Generation Workflow
```bash
npm run test:workflow
```

### Test ComfyUI Health
```bash
npm run health:comfy
```

### Test Memory-Safe Generation
```bash
node scripts/test-memory-safe-generation.js
```

## Model Recommendations

- **SDXL Base**: Best quality, larger file size (6.6GB)
- **SD 1.5**: Good quality, smaller file size (4.3GB)
- **SDXL Lightning**: Fast generation, requires LoRA setup

For this project, SDXL Base is recommended as it provides the best results for style-consistent variations.

## Debug Mode

### Environment Variables for Debug
```env
THUMB_DEBUG=1              # Enable verbose thumbnail logs
THUMB_REPAIR=1             # Auto-repair black thumbnails  
CACHE_BUSTING=true         # Always append ?v=mtime to URLs
NODE_ENV=development       # Enables cache busting by default
DEBUG=1                    # Enable debug logging
```

### Debug Commands
```bash
# Check memory diagnostics
curl http://localhost:3000/api/debug/memory

# Test temp variations
npm run test:temp-variations

# Regenerate thumbnails
node scripts/regenerate-thumbnails.js --check-black
```

Remember: **Always use `npm run dev` to prevent "Generate 4" issues!**
