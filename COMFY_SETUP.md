# ComfyUI Setup Guide

## Quick Fix for "No model checkpoints found" Error

If you're getting an error when trying to generate variations, it's likely because ComfyUI doesn't have any AI models installed.

### Option 1: Automatic Download (Recommended)

Run this command to download the SDXL Base model (6.6GB):

```bash
node scripts/download-model.js sdxl-base
```

### Option 2: Manual Download

1. Download a Stable Diffusion model from Hugging Face:
   - **SDXL Base** (recommended): https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
   - **SD 1.5** (smaller): https://huggingface.co/runwayml/stable-diffusion-v1-5

2. Place the `.safetensors` file in `ComfyUI/models/checkpoints/`

3. Restart ComfyUI if it's running

### Option 3: Use Different Model

If you have a different model installed, set the environment variable:

```bash
export SDXL_CKPT="your-model-name.safetensors"
```

## Health Check

Check if ComfyUI is properly set up:

```bash
curl http://localhost:3000/api/comfy-health
```

This will tell you:
- If ComfyUI is running
- What models are available
- Any setup issues

## Troubleshooting

### ComfyUI Not Running
```bash
cd ComfyUI
python main.py --listen 127.0.0.1 --port 8188
```

### Permission Issues
Make sure the ComfyUI directory is writable:
```bash
chmod -R 755 ComfyUI/models/checkpoints/
```

### Out of Disk Space
SDXL Base model is 6.6GB. Make sure you have enough free space.

## Model Recommendations

- **SDXL Base**: Best quality, larger file size (6.6GB)
- **SD 1.5**: Good quality, smaller file size (4.3GB)
- **SDXL Lightning**: Fast generation, requires LoRA setup

For this project, SDXL Base is recommended as it provides the best results for style-consistent variations.
