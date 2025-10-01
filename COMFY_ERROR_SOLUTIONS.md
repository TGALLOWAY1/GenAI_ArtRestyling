# ComfyUI Generation Error Solutions

## Current Issue: "Broken pipe" Error

The generation is failing with a "Broken pipe" error in the progress bar (tqdm) during the sampling process. This is a common issue with ComfyUI in certain environments.

## Solutions Implemented

### 1. Image Preprocessing ✅
- **EXIF Data Stripping**: Removes problematic metadata from JPEG files
- **Image Resizing**: Automatically resizes large images to 1024x1024 max
- **Format Conversion**: Converts to PNG for better ComfyUI compatibility

### 2. Error Recovery ✅
- **Progress Bar Error Detection**: Detects broken pipe errors
- **Output Checking**: Checks if generation completed despite error
- **Graceful Fallback**: Attempts to extract images even with progress bar errors

### 3. Sampler Optimization ✅
- **Changed Sampler**: Switched from "euler" to "dpmpp_2m" for better stability
- **Reduced Steps**: Using 4 steps for faster generation

## Manual Solutions

### Option 1: Restart ComfyUI
```bash
# Kill current ComfyUI process
pkill -f "python.*main.py"

# Start ComfyUI fresh
cd ComfyUI
python main.py --listen 127.0.0.1 --port 8188
```

### Option 2: Use Different Environment
```bash
# Start ComfyUI with different settings
cd ComfyUI
python main.py --listen 127.0.0.1 --port 8188 --disable-auto-launch
```

### Option 3: Check System Resources
```bash
# Check available memory
free -h

# Check GPU memory (if using CUDA)
nvidia-smi
```

## Testing the Fix

1. **Test Image Processing**:
   ```bash
   curl -X POST http://localhost:3001/api/generate \
     -H "Content-Type: application/json" \
     -d '{"sourceId": "burnt 1", "params": {...}}'
   ```

2. **Check ComfyUI Health**:
   ```bash
   curl http://localhost:3001/api/comfy-health
   ```

3. **Monitor Logs**: Watch the console for detailed error information

## Expected Behavior

With the implemented fixes:
- ✅ Images are automatically cleaned and resized
- ✅ EXIF data is stripped to prevent TIFF errors
- ✅ Progress bar errors are detected and handled gracefully
- ✅ Generation should complete successfully

## Troubleshooting

If generation still fails:
1. Check ComfyUI logs for specific errors
2. Verify model is loaded correctly
3. Test with simpler parameters (fewer steps, lower resolution)
4. Consider restarting ComfyUI with different flags
