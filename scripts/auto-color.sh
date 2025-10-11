#!/bin/bash

# Auto-color script that runs in background
# Monitors servers and colors terminal tabs automatically

# Get the directory of this script
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Function to check if a port is in use
check_port() {
    local port=$1
    lsof -i :$port > /dev/null 2>&1
    return $?
}

# Function to color terminal tab (macOS Terminal.app)
color_terminal_tab() {
    local color=$1
    local title=$2
    
    # AppleScript to change terminal tab color
    osascript << EOF
tell application "Terminal"
    set currentTab to selected tab of front window
    set background color of currentTab to {$color}
    set custom title of currentTab to "$title"
end tell
EOF
}

# Function to reset terminal tab color
reset_terminal_tab() {
    osascript << EOF
tell application "Terminal"
    set currentTab to selected tab of front window
    set background color of currentTab to {0, 0, 0}
    set custom title of currentTab to "Terminal"
end tell
EOF
}

# Main monitoring function
monitor_and_color() {
    local nextjs_running=false
    local comfy_running=false
    
    # Check Next.js (port 3000)
    if check_port 3000; then
        nextjs_running=true
    fi
    
    # Check ComfyUI (port 8188)
    if check_port 8188; then
        comfy_running=true
    fi
    
    # Color terminal based on server status
    if [ "$nextjs_running" = true ] || [ "$comfy_running" = true ]; then
        # Red color for active servers
        color_terminal_tab "65535,0,0" "🚨 SERVERS ACTIVE"
    else
        # Reset to default
        reset_terminal_tab
    fi
}

# Check if we're in a terminal window
if [ -t 1 ]; then
    # We're in a terminal, start monitoring
    echo "Starting auto-color monitor..."
    echo "This will color your terminal tab red when servers are running."
    echo "Press Ctrl+C to stop."
    
    while true; do
        monitor_and_color
        sleep 2
    done
else
    # Not in a terminal, just run once
    monitor_and_color
fi
