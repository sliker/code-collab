# Real-Time Collaborative Code Editor

A real-time collaborative code editing platform built with Angular and Socket.IO.

## Features

- Real-time code collaboration with multiple users
- Syntax highlighting for JavaScript, TypeScript, HTML, and CSS
- User presence indicators
- Session management
- Cursor position tracking
- AI-powered code completion using Google's Gemini API

## Technologies Used

- Angular 20+
- CodeMirror 6
- Socket.IO for real-time communication
- Node.js for the collaboration server

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the root directory with your Gemini API key:

```
GEMINI_API_KEY=your_gemini_api_key_here
```

You can get a Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey).

### Running the Application

To start both the Angular app and the collaboration server together, use:

```bash
./start-dev.sh
```

Or run them separately:

1. Start the collaboration server:

```bash
npm run server
```

2. Start the Angular development server:

```bash
npm run start
```

## How to Use

1. Open the application in your browser at `http://localhost:4200`
2. Enter your name to identify yourself to other collaborators
3. Create or join a session by entering a session ID
4. Share the session ID with others to collaborate in real-time
5. Choose a language for syntax highlighting
6. Start coding together!
7. Use the "AI Complete" button to get AI-powered code suggestions at your cursor position

## Code Structure

- `src/app/components/code-editor`: The CodeMirror editor component
- `src/app/services/collaboration.service.ts`: Handles real-time communication
- `src/app/services/ai-completion.service.ts`: Manages AI code completion requests
- `server.js`: Socket.IO server that manages collaboration sessions and AI integration

## Future Enhancements

- Authentication and user accounts
- Persistent code storage
- Multiple file support
- More language support
- Video/audio chat integration

## License

MIT