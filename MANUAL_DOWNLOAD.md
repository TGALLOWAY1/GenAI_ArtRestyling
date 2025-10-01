# Manual Model Download Guide

If the automatic download script fails, here are alternative methods:

## Method 1: Direct Download with Browser

1. **SDXL Base (Recommended)**:
   - Go to: https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
   - Click on `sd_xl_base_1.0.safetensors` (6.6GB)
   - Download the file
   - Place it in `ComfyUI/models/checkpoints/`

2. **SD 1.5 (Smaller)**:
   - Go to: https://huggingface.co/runwayml/stable-diffusion-v1-5
   - Click on `v1-5-pruned-emaonly.safetensors` (4.3GB)
   - Download the file
   - Place it in `ComfyUI/models/checkpoints/`

## Method 2: Command Line Download

```bash
# SDXL Base
curl -L -o ComfyUI/models/checkpoints/sd_xl_base_1.0.safetensors \
  "https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors"

# SD 1.5 (alternative)
curl -L -o ComfyUI/models/checkpoints/v1-5-pruned-emaonly.safetensors \
  "https://huggingface.co/runwayml/stable-diffusion-v1-5/resolve/main/v1-5-pruned-emaonly.safetensors"
```

## Method 3: Using Git LFS

```bash
cd ComfyUI/models/checkpoints/
git lfs install
git clone https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
cp stable-diffusion-xl-base-1.0/sd_xl_base_1.0.safetensors .
rm -rf stable-diffusion-xl-base-1.0
```

## Verification

After downloading, verify the file exists:

```bash
ls -la ComfyUI/models/checkpoints/
```

You should see your `.safetensors` file listed.

## Next Steps

1. Restart ComfyUI if it's running
2. Test the health check: `curl http://localhost:3001/api/comfy-health`
3. Try generating variations again

## Troubleshooting

- **File not found**: Make sure the file is in `ComfyUI/models/checkpoints/` (not in a subdirectory)
- **Permission denied**: Run `chmod 644 ComfyUI/models/checkpoints/*.safetensors`
- **Still getting errors**: Check ComfyUI logs for specific error messages
