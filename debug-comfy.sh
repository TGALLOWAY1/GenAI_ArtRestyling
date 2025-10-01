#!/bin/bash
# Debug ComfyUI connection
echo "=== ComfyUI Debug Script ==="
echo ""

echo "1. Checking if port 8188 is open:"
lsof -iTCP:8188 -sTCP:LISTEN || echo "No listener on 8188"
echo ""

echo "2. Testing ComfyUI connection:"
curl -s http://127.0.0.1:8188 | head -c 120; echo
echo ""

echo "3. Testing health endpoint:"
curl -s http://127.0.0.1:3000/api/health/comfy | jq . 2>/dev/null || curl -s http://127.0.0.1:3000/api/health/comfy
echo ""

echo "4. Environment check:"
echo "COMFY_URL: ${COMFY_URL:-http://127.0.0.1:8188}"
echo "Python version: $(python3 --version)"
echo "ComfyUI directory: $(ls -d ComfyUI 2>/dev/null || echo 'Not found')"
echo ""

echo "5. Python version warning fix:"
echo "Current: $(python3 --version)"
echo "Recommended: Python 3.10+ (3.12+ preferred)"
echo "To upgrade: brew install python@3.12"
echo ""

echo "6. To kill any stale processes:"
echo "npx kill-port 8188"
echo "npm run kill:comfy"

