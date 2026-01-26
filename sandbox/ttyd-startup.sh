#!/bin/bash
# =============================================================================
# ttyd Session Handler Script
# =============================================================================
#
# This script handles authentication and terminal session setup.
#
# Arguments (passed via URL ?arg=TOKEN&arg=SESSION_ID):
#   $1 - AUTH_TOKEN (Required, must match TTYD_ACCESS_TOKEN env var)
#   $2 - TERMINAL_SESSION_ID (Optional, for file upload directory tracking)
#
# Authentication:
#   - Validates $1 against TTYD_ACCESS_TOKEN environment variable
#
# Session Tracking:
#   - Stores shell PID in /tmp/.terminal-session-{SESSION_ID}
#   - Backend reads PID to detect current working directory via /proc/{PID}/cwd
#   - Used for file uploads to go to the terminal's current directory
#
# =============================================================================

# -----------------------------------------------------------------------------
# Authentication Check
# -----------------------------------------------------------------------------
if [ -z "$TTYD_ACCESS_TOKEN" ]; then
    echo "ERROR: TTYD_ACCESS_TOKEN environment variable is not set."
    echo "Server configuration error."
    exit 1
fi

if [ "$#" -lt 1 ] || [ "$1" != "$TTYD_ACCESS_TOKEN" ]; then
    echo "🚫 Authentication failed."
    echo "Invalid or missing access token."
    # Sleep to prevent brute-force attacks and keep the window open so user sees error
    sleep 5
    exit 1
fi

# Shift arguments so $2 becomes $1 (SESSION_ID)
shift

# -----------------------------------------------------------------------------
# Handle terminal session ID for file upload directory tracking
# -----------------------------------------------------------------------------
if [ "$#" -ge 1 ] && [ -n "$1" ]; then
    # Validate format: only allow alphanumeric, hyphens, and underscores
    # This prevents path traversal and injection attacks
    if [[ ! "$1" =~ ^[a-zA-Z0-9_-]+$ ]]; then
        echo "ERROR: Invalid session ID format"
        echo "Session ID must contain only letters, numbers, hyphens, and underscores"
        exit 1
    fi

    TERMINAL_SESSION_ID="$1"
    export TERMINAL_SESSION_ID

    # Store shell PID in session file
    # This allows backend to find the shell's working directory via /proc/$$/cwd
    SESSION_FILE="/tmp/.terminal-session-${TERMINAL_SESSION_ID}"
    echo "$$" > "$SESSION_FILE"
fi

# -----------------------------------------------------------------------------
# Welcome message
# -----------------------------------------------------------------------------
echo ""
echo "👋 Welcome to your FullstackAgent Sandbox!"
echo "========================================"
echo ""
echo "🚀 Getting Started:"
echo "   Your Next.js project is ready in this directory."
echo ""
echo "📦 1. Install dependencies:"
echo "      pnpm install"
echo ""
echo "▶️  2. Start the development server:"
echo "      pnpm dev"
echo ""
echo "🤖 3. Use AI assistance:"
echo "      claude"
echo ""
echo "📎 4. Upload files:"
echo "      • Drag and drop files to the terminal"
echo "      • Paste images to upload"
echo "      • Files will be uploaded to the current directory"
echo ""
echo "Happy coding!"
echo ""

# -----------------------------------------------------------------------------
# Start interactive bash shell
# -----------------------------------------------------------------------------
exec /bin/bash
