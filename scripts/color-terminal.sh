#!/bin/bash

# Terminal Color Script for Server Monitoring
# Colors terminal tabs red when servers are running

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check if a port is in use
check_port() {
    local port=$1
    lsof -i :$port > /dev/null 2>&1
    return $?
}

# Function to check if a process is running
check_process() {
    local process_name=$1
    pgrep -f "$process_name" > /dev/null 2>&1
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
monitor_servers() {
    local nextjs_running=false
    local comfy_running=false
    
    # Check Next.js (port 3000)
    if check_port 3000; then
        nextjs_running=true
        echo -e "${RED}●${NC} Next.js server running on port 3000"
    else
        echo -e "${GREEN}○${NC} Next.js server not running"
    fi
    
    # Check ComfyUI (port 8188)
    if check_port 8188; then
        comfy_running=true
        echo -e "${RED}●${NC} ComfyUI server running on port 8188"
    else
        echo -e "${GREEN}○${NC} ComfyUI server not running"
    fi
    
    # Color terminal based on server status
    if [ "$nextjs_running" = true ] || [ "$comfy_running" = true ]; then
        # Red color for active servers
        color_terminal_tab "65535,0,0" "🚨 SERVERS ACTIVE"
        echo -e "${YELLOW}Terminal tab colored RED - servers are running!${NC}"
    else
        # Reset to default
        reset_terminal_tab
        echo -e "${GREEN}Terminal tab reset - no servers running${NC}"
    fi
}

# Function to show server status
show_status() {
    echo -e "${YELLOW}=== Server Status Monitor ===${NC}"
    echo
    
    # Check Next.js
    if check_port 3000; then
        local nextjs_pid=$(lsof -ti :3000)
        echo -e "${RED}●${NC} Next.js: Running (PID: $nextjs_pid)"
        echo -e "   URL: http://127.0.0.1:3000"
    else
        echo -e "${GREEN}○${NC} Next.js: Not running"
    fi
    
    echo
    
    # Check ComfyUI
    if check_port 8188; then
        local comfy_pid=$(lsof -ti :8188)
        echo -e "${RED}●${NC} ComfyUI: Running (PID: $comfy_pid)"
        echo -e "   URL: http://127.0.0.1:8188"
    else
        echo -e "${GREEN}○${NC} ComfyUI: Not running"
    fi
    
    echo
    monitor_servers
}

# Function to start monitoring loop
start_monitor() {
    echo -e "${YELLOW}Starting server monitor...${NC}"
    echo -e "Press Ctrl+C to stop monitoring"
    echo
    
    while true; do
        clear
        show_status
        sleep 5
    done
}

# Main script logic
case "$1" in
    "monitor")
        start_monitor
        ;;
    "status")
        show_status
        ;;
    "color")
        monitor_servers
        ;;
    "reset")
        reset_terminal_tab
        echo -e "${GREEN}Terminal tab color reset${NC}"
        ;;
    *)
        echo "Usage: $0 {monitor|status|color|reset}"
        echo
        echo "Commands:"
        echo "  monitor  - Start continuous monitoring with terminal coloring"
        echo "  status   - Show current server status and color terminal"
        echo "  color    - Color terminal based on current server status"
        echo "  reset    - Reset terminal tab to default color"
        echo
        echo "Examples:"
        echo "  $0 monitor    # Start monitoring loop"
        echo "  $0 status     # Check status once"
        echo "  $0 color      # Color terminal now"
        echo "  $0 reset      # Reset terminal color"
        ;;
esac
