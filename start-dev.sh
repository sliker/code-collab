#!/bin/bash

# Start the collaboration server
echo "Starting collaboration server..."
node server.js &
SERVER_PID=$!

# Start the Angular app
echo "Starting Angular development server..."
npm run start &
ANGULAR_PID=$!

# Handle shutdown
function cleanup() {
    echo "Shutting down servers..."
    kill $SERVER_PID
    kill $ANGULAR_PID
    exit 0
}

trap cleanup SIGINT

# Wait for user to press Ctrl+C
echo "Development environment running. Press Ctrl+C to stop."
wait