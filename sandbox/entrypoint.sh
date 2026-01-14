#!/bin/bash
# =============================================================================
# ttyd Entrypoint Script
# =============================================================================
#
# Starts ttyd web terminal with Custom Token Auth.
#
# Authentication Flow:
# 1. Frontend sends token via ?arg=TOKEN
# 2. ttyd passes arguments to the command
# 3. /tmp/ttyd-auth.sh validates the token against TTYD_ACCESS_TOKEN env var
# 4. If valid, execution continues to ttyd-startup.sh
#
# Required Environment Variables:
#   TTYD_ACCESS_TOKEN - The expected token value
#
# Optional URL Parameters (via -a flag):
#   arg=TOKEN      - The access token (MUST be first argument)
#   arg=SESSION_ID - Terminal session ID (optional, second argument)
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
# Create Auth Wrapper Script
# -----------------------------------------------------------------------------
# This script validates the token passed as the first argument ($1)
# and then executes the original startup script with remaining arguments.
# -----------------------------------------------------------------------------
cat > /tmp/ttyd-auth.sh << 'EOF'
#!/bin/bash
set -e

# $1 is the token passed via ?arg=TOKEN
# $2 is the session ID passed via ?arg=SESSION_ID

TOKEN="$1"

if [ -z "$TTYD_ACCESS_TOKEN" ]; then
    echo "Error: TTYD_ACCESS_TOKEN not set in environment"
    exit 1
fi

# Check if token matches
if [ "$TOKEN" != "$TTYD_ACCESS_TOKEN" ]; then
    echo "🚫 Authentication failed"
    # Sleep to prevent brute force
    sleep 2
    exit 1
fi

# Shift arguments so $1 becomes the session ID (if provided)
shift

# Execute the original startup script with remaining arguments
exec /usr/local/bin/ttyd-startup.sh "$@"
EOF

chmod +x /tmp/ttyd-auth.sh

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
# Start ttyd with Custom Authentication
# -----------------------------------------------------------------------------
# Parameters:
#   -T xterm-256color  : Terminal type (widely supported)
#   -W                 : Enable WebSocket compression
#   -a                 : Allow URL arguments (?arg=TOKEN&arg=SESSION_ID) to be passed to command
#   -t theme           : Terminal color theme
#
# The command (/tmp/ttyd-auth.sh) receives URL arguments:
#   $1 = TOKEN
#   $2 = SESSION_ID
# -----------------------------------------------------------------------------
echo "Starting ttyd with Custom Auth..."
exec ttyd \
    -T xterm-256color \
    -W \
    -a \
    -t "$THEME" \
    /tmp/ttyd-auth.sh
