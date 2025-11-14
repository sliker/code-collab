import { Injectable, inject } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

export interface CodeChangeEvent {
  code: string;
  userId: string;
  timestamp: number;
}

export interface CursorPosition {
  userId: string;
  username: string;
  line: number;
  ch: number;
}

@Injectable({
  providedIn: 'root'
})
export class CollaborationService {
  private socket: Socket | null = null;
  private codeChangeSubject = new Subject<CodeChangeEvent>();
  private cursorPositionSubject = new Subject<CursorPosition>();
  private usersSubject = new Subject<string[]>();

  private userId = crypto.randomUUID();
  private username = `User-${this.userId.substring(0, 5)}`;

  // Expose observables for components to subscribe
  codeChanges$ = this.codeChangeSubject.asObservable();
  cursorPositions$ = this.cursorPositionSubject.asObservable();
  activeUsers$ = this.usersSubject.asObservable();

  constructor() {
    // Initialize on service creation
    this.initSocket();
  }

  private initSocket(): void {
    // Connect to server - use environment variable in production
    const serverUrl = 'http://localhost:3000';
    this.socket = io(serverUrl);

    // Setup event listeners
    this.socket.on('connect', () => {
      console.log('Connected to collaboration server');
      this.joinSession();
    });

    this.socket.on('codeChange', (event: CodeChangeEvent) => {
      // Don't process our own events coming back from server
      if (event.userId !== this.userId) {
        this.codeChangeSubject.next(event);
      }
    });

    this.socket.on('cursorPosition', (position: CursorPosition) => {
      if (position.userId !== this.userId) {
        this.cursorPositionSubject.next(position);
      }
    });

    this.socket.on('activeUsers', (users: string[]) => {
      this.usersSubject.next(users);
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from collaboration server');
    });
  }

  // Public methods
  joinSession(sessionId: string = 'default'): void {
    if (!this.socket) return;
    
    this.socket.emit('joinSession', {
      sessionId,
      userId: this.userId,
      username: this.username
    });
  }

  sendCodeChange(code: string): void {
    if (!this.socket) return;
    
    const changeEvent: CodeChangeEvent = {
      code,
      userId: this.userId,
      timestamp: Date.now()
    };
    
    this.socket.emit('codeChange', changeEvent);
  }

  sendCursorPosition(line: number, ch: number): void {
    if (!this.socket) return;
    
    const position: CursorPosition = {
      userId: this.userId,
      username: this.username,
      line,
      ch
    };
    
    this.socket.emit('cursorPosition', position);
  }

  setUsername(username: string): void {
    this.username = username;
    // Notify others of the username change
    if (this.socket) {
      this.socket.emit('updateUsername', {
        userId: this.userId,
        username
      });
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getUserId(): string {
    return this.userId;
  }

  getUsername(): string {
    return this.username;
  }
}