#!/bin/bash
# =============================================================================
# ttyd Entrypoint Script
# =============================================================================
#
# Starts ttyd web terminal with token-based authentication (via arguments).
#
# Authentication Flow:
# 1. ttyd passes URL arguments to the command (ttyd-startup.sh) via -a parameter.
# 2. URL format: ?arg=TOKEN&arg=SESSION_ID
# 3. ttyd-startup.sh validates the first argument (TOKEN) against TTYD_ACCESS_TOKEN env var.
#
# Required Environment Variables:
#   TTYD_ACCESS_TOKEN - Secret token for authentication
#
# Optional URL Parameters (via -a flag):
#   arg=TOKEN - Authentication token (must match TTYD_ACCESS_TOKEN)
#   arg=SESSION_ID - Terminal session ID for file upload directory tracking
#
# =============================================================================

set -euo pipefail

# -----------------------------------------------------------------------------
# Validate required environment variables
# -----------------------------------------------------------------------------
if [ -z "$TTYD_ACCESS_TOKEN" ]; then
    echo "ERROR: TTYD_ACCESS_TOKEN environment variable is not set"
    echo "This is required for terminal authentication"
    exit 1
fi

# -----------------------------------------------------------------------------
# Terminal theme configuration
# ttyd expects theme in JSON format via -t parameter
# -----------------------------------------------------------------------------
THEME='theme={
 "background":"#262626",
 "foreground":"#BCBCBC",
 "cursor":"#BCBCBC",
 "black":"#1C1C1C",
 "red":"#AF5F5F",
 "green":"#5F875F",
 "yellow":"#87875F",
 "blue":"#5F87AF",
 "magenta":"#5F5F87",
 "cyan":"#5F8787",
 "white":"#6C6C6C",
 "brightBlack":"#444444",
 "brightRed":"#FF8700",
 "brightGreen":"#87AF87",
 "brightYellow":"#FFFFAF",
 "brightBlue":"#8FAFD7",
 "brightMagenta":"#8787AF",
 "brightCyan":"#5FAFAF",
 "brightWhite":"#FFFFFF"
}'

# -----------------------------------------------------------------------------
# Verify startup script exists
# -----------------------------------------------------------------------------
if [ ! -f /usr/local/bin/ttyd-startup.sh ]; then
    echo "ERROR: ttyd-startup.sh not found at /usr/local/bin/ttyd-startup.sh"
    exit 1
fi

# -----------------------------------------------------------------------------
# Start ttyd with authentication
# -----------------------------------------------------------------------------
# Parameters:
#   -T xterm-256color  : Terminal type (widely supported)
#   -W                 : Enable WebSocket compression
#   -a                 : Allow URL arguments (?arg=SESSION_ID) to be passed to command
#   -c credential      : HTTP Basic Auth (user:password)
#   -t theme           : Terminal color theme
#
# The command (ttyd-startup.sh) receives URL arguments:
#   $1 = SESSION_ID (from ?arg=...)
#
# Authentication happens in ttyd-startup.sh by checking the first argument.
# -----------------------------------------------------------------------------
echo "Starting ttyd..."
exec ttyd \
    -T xterm-256color \
    -W \
    -a \
    -t "$THEME" \
    /usr/local/bin/ttyd-startup.sh