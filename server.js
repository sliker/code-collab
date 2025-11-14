const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const PORT = process.env.PORT || 3000;

// Create Express app
const app = express();

// Middleware
app.use(cors({
  origin: ['http://localhost:4200'], // Angular dev server
  methods: ['GET', 'POST'],
  credentials: true
}));
app.use(bodyParser.json());

// Create HTTP server with Express
const server = http.createServer(app);

// Initialize Socket.io server with CORS configuration
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:4200'], // Angular dev server
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Initialize Google Generative AI with API key
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(geminiApiKey);

// API endpoint for code completions
app.post('/api/completion', async (req, res) => {
  try {
    console.log('AI Completion API request received:', req.body);
    // Validate API key
    if (!geminiApiKey) {
      return res.status(500).json({
        success: false,
        error: 'Gemini API key not configured'
      });
    }

    const { prompt, language, maxTokens = 800, temperature = 0.7, context = '' } = req.body;

    // Prepare model
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Create code completion prompt based on language
    const codePrompt = `${context ? `Context: ${context}\n\n` : ''}
${prompt}
Please provide code completion for the above ${language} code.
Only return the code completion without any explanations, comments, or markdown formatting.`;

    // Generate completion
    const result = await model.generateContent(codePrompt);
    const response = await result.response;
    const text = response.text();

    return res.json({
      success: true,
      completion: text
    });
  } catch (error) {
    console.error('Error generating AI completion:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate completion'
    });
  }
});

// Store active sessions and users
const sessions = new Map();

// Socket.io connection handler
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);
  let currentSessionId = null;
  let userId = null;
  let username = null;

  // Handle joining a session
  socket.on('joinSession', async ({ sessionId, userId: uid, username: uname }) => {
    // Store user data
    userId = uid;
    username = uname;
    currentSessionId = sessionId;

    // Join the socket room for this session
    await socket.join(sessionId);

    // Add user to session
    if (!sessions.has(sessionId)) {
      sessions.set(sessionId, {
        users: new Map(),
        code: '' // Latest code state
      });
    }

    const session = sessions.get(sessionId);
    session.users.set(userId, {
      socketId: socket.id,
      username
    });

    // Send latest code to the new user
    socket.emit('codeChange', {
      code: session.code,
      userId: 'server',
      timestamp: Date.now()
    });

    // Notify all users about active participants
    const usernames = Array.from(session.users.values()).map(u => u.username);
    io.to(sessionId).emit('activeUsers', usernames);

    console.log(`User ${username} (${userId}) joined session ${sessionId}`);
  });

  // Handle code changes
  socket.on('codeChange', (event) => {
    if (!currentSessionId) return;

    // Update the stored code
    const session = sessions.get(currentSessionId);
    if (session) {
      session.code = event.code;
    }

    // Broadcast to all clients in the session
    io.to(currentSessionId).emit('codeChange', event);
  });

  // Handle cursor position updates
  socket.on('cursorPosition', (position) => {
    if (!currentSessionId) return;

    // Broadcast to all other clients in the session
    socket.to(currentSessionId).emit('cursorPosition', position);
  });

  // Handle username updates
  socket.on('updateUsername', ({ userId: uid, username: newUsername }) => {
    if (!currentSessionId || !uid) return;

    username = newUsername;

    const session = sessions.get(currentSessionId);
    if (session && session.users.has(uid)) {
      const user = session.users.get(uid);
      user.username = newUsername;
      session.users.set(uid, user);

      // Notify all users about updated participants
      const usernames = Array.from(session.users.values()).map(u => u.username);
      io.to(currentSessionId).emit('activeUsers', usernames);
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);

    if (currentSessionId && userId) {
      const session = sessions.get(currentSessionId);
      if (session) {
        session.users.delete(userId);

        // Clean up empty sessions
        if (session.users.size === 0) {
          sessions.delete(currentSessionId);
          console.log(`Session ${currentSessionId} removed (no users)`);
        } else {
          // Notify remaining users
          const usernames = Array.from(session.users.values()).map(u => u.username);
          io.to(currentSessionId).emit('activeUsers', usernames);
        }
      }
    }
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`Collaboration server running on port ${PORT}`);
});
