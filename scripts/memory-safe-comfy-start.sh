#!/bin/bash

# Memory-Safe ComfyUI Startup Script
# This script ensures ComfyUI starts with optimal memory settings

echo "🚀 Starting ComfyUI with memory-safe settings..."

# Get ComfyUI path
COMFY_PATH=${COMFY_PATH:-"./ComfyUI"}
cd "$COMFY_PATH" || { echo "❌ Error: ComfyUI path not found"; exit 1; }

# Check and activate conda environment properly
if command -v conda &> /dev/null; then
    echo "🐍 Activating conda comfyui environment..."
    # Explicitly activate conda environment
    source /Users/tjgalloway/opt/anaconda3/etc/profile.d/conda.sh
    conda activate comfyui
    echo "✅ Conda environment activated"
else
    echo "❌ Error: Conda not found. Please install conda first."
    exit 1
fi

# Verify Python version for ComfyUI compatibility
python_version=$(python --version 2>&1 | sed -n 's/Python \([0-9]\+\.[0-9]\+\).*/\1/p')
echo "🐍 Python version: $python_version"

if [[ $(echo "$python_version < 3.8" | bc -l 2>/dev/null || echo "0") -ne 0 ]]; then
    echo "❌ Error: ComfyUI requires Python 3.8+. Current version: $python_version"
    echo "💡 Try updating your conda environment:"
    echo "   conda activate comfyui"
    echo "   conda install python=3.10"
    exit 1
fi

# Log current memory info
echo "📊 System Memory Info:"
if command -v vm_stat &> /dev/null; then
    # macOS memory info
    vm_stat | head -5
elif command -v free &> /dev/null; then
    # Linux memory info
    free -h | grep -E "(Mem|Swap)"
else
    echo "Memory info command not available"
fi

# Memory-safe ComfyUI flags
MEMORY_FLAGS="
--listen 127.0.0.1
--port 8188
--force-fp16
--dont-upcast-attention
--lowvram
--cpu-vae
--disable-auto-launch
--preview-method none
"

echo "🔧 Memory-safe flags: $MEMORY_FLAGS"

# Set environment variables for memory optimization
export CUDA_VISIBLE_DEVICES=0
export PYTORCH_CUDA_ALLOC_CONF=max_split_size_mb:128,garbage_collection_threshold:0.6
export CUDA_LAUNCH_BLOCKING=1

# Start ComfyUI with memory optimization
echo "⏳ Starting ComfyUI..."
exec python main.py $MEMORY_FLAGS "$@"
