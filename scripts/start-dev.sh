#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting AI Art Minimal Development Environment${NC}"

# Function to check if a port is in use
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null ; then
        echo -e "${YELLOW}⚠️  Port $1 is already in use${NC}"
        return 1
    else
        return 0
    fi
}

# Function to wait for a service to be ready
wait_for_service() {
    local url=$1
    local max_attempts=30
    local attempt=0
    
    echo -e "${BLUE}⏳ Waiting for service at $url...${NC}"
    while [ $attempt -lt $max_attempts ]; do
        if curl -s "$url" > /dev/null 2>&1; then
            echo -e "${GREEN}✅ Service is ready at $url${NC}"
            return 0
        fi
        sleep 2
        attempt=$((attempt + 1))
        echo -e "${BLUE}   Attempt $((attempt + 1))/${max_attempts}${NC}"
    done
    
    echo -e "${RED}❌ Service at $url failed to start after $max_attempts attempts${NC}"
    return 1
}

# Kill existing processes on our ports
echo -e "${YELLOW}🧹 Cleaning up existing processes...${NC}"
npm run kill:all 2>/dev/null || true
sleep 2

# Check ports
echo -e "${BLUE}🔍 Checking ports...${NC}"
check_port 3000 || { echo -e "${RED}Please free port 3000 first${NC}"; exit 1; }
check_port 8188 || { echo -e "${RED}Please free port 8188 first${NC}"; exit 1; }

echo -e "${BLUE}📦 Starting Next.js development server...${NC}"
npm run dev:nextjs &
NEXTJS_PID=$!

# Wait a bit for Next.js to start
sleep 3

# Wait for Next.js to be ready
if wait_for_service "http://127.0.0.1:3000"; then
    echo -e "${GREEN}✅ Next.js is running on http://127.0.0.1:3000${NC}"
else
    echo -e "${RED}❌ Next.js failed to start${NC}"
    kill $NEXTJS_PID 2>/dev/null || true
    exit 1
fi

echo -e "${BLUE}🤖 Starting ComfyUI with memory optimization...${NC}"
npm run dev:comfy &
COMFY_PID=$!

# Wait for ComfyUI to be ready
if wait_for_service "http://127.0.0.1:8188/system_stats"; then
    echo -e "${GREEN}✅ ComfyUI is running on http://127.0.0.1:8188${NC}"
else
    echo -e "${RED}❌ ComfyUI failed to start${NC}"
    kill $NEXTJS_PID $COMFY_PID 2>/dev/null || true
    exit 1
fi

echo -e "${GREEN}🎉 Development environment is ready!${NC}"
echo -e "${BLUE}📱 Next.js: http://127.0.0.1:3000${NC}"
echo -e "${BLUE}🤖 ComfyUI: http://127.0.0.1:8188${NC}"
echo -e "${BLUE}🔬 Lab: http://127.0.0.1:3000/lab${NC}"
echo ""
echo -e "${YELLOW}💡 Press Ctrl+C to stop all services${NC}"

# Function to cleanup on exit
cleanup() {
    echo -e "\n${YELLOW}🛑 Stopping services...${NC}"
    kill $NEXTJS_PID $COMFY_PID 2>/dev/null || true
    npm run kill:all 2>/dev/null || true
    echo -e "${GREEN}✅ Cleanup complete${NC}"
    exit 0
}

# Set trap to cleanup on script exit
trap cleanup SIGINT SIGTERM

# Keep the script running
wait
