#!/bin/bash

# AI Art Minimal - Development Server Startup Script
# This script ensures a clean startup by killing any existing processes

echo "🎨 Starting AI Art Minimal Development Server..."

# Kill any existing processes on port 3000
echo "🔄 Checking for existing processes on port 3000..."
if lsof -ti:3000 > /dev/null 2>&1; then
    echo "⚠️  Found existing process on port 3000, killing..."
    lsof -ti:3000 | xargs kill -9 2>/dev/null || true
    sleep 2
    echo "✅ Port 3000 cleared"
else
    echo "✅ Port 3000 is available"
fi

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Start the development server
echo "🚀 Starting Next.js development server..."
echo "📍 Server will be available at: http://localhost:3000"
echo "🛑 Press Ctrl+C to stop the server"
echo ""

npm run dev
