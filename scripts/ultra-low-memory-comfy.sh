#!/bin/bash

# Ultra-Low-Memory ComfyUI Startup Script
# This script uses maximum memory optimization for macOS

echo "🚀 Starting ComfyUI with ULTRA memory-safe settings..."

# Get ComfyUI path
COMFY_PATH=${COMFY_PATH:-"./ComfyUI"}
cd "$COMFY_PATH" || { echo "❌ Error: ComfyUI path not found"; exit 1; }

# Check and activate conda environment properly
if command -v conda &> /dev/null; then
    echo "🐍 Activating conda comfyui environment..."
    source /Users/tjgalloway/opt/anaconda3/etc/profile.d/conda.sh
    conda activate comfyui
    echo "✅ Conda environment activated"
else
    echo "❌ Error: Conda not found. Please install conda first."
    exit 1
fi

# Ultra-aggressive memory flags for macOS
MEMORY_FLAGS="
--listen 127.0.0.1
--port 8188
--cpu
--force-fp16
--dont-upcast-attention
--disable-auto-launch
--preview-method none
--disable-smart-memory
--disable-xformers
--use-split-cross-attention
"

echo "🔧 Ultra memory-safe flags: $MEMORY_FLAGS"

# Set environment variables for maximum memory optimization
export CUDA_VISIBLE_DEVICES=""
export PYTORCH_CUDA_ALLOC_CONF=max_split_size_mb:64,garbage_collection_threshold:0.8
export CUDA_LAUNCH_BLOCKING=1
export OMP_NUM_THREADS=4
export MKL_NUM_THREADS=4

# Reduce Python memory usage
export PYTHONHASHSEED=0
export PYTHONUNBUFFERED=1

echo "⏳ Starting ComfyUI with CPU-only mode..."
exec python main.py $MEMORY_FLAGS "$@"
