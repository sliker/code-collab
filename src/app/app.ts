import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CodeEditorComponent } from './components/code-editor/code-editor';
import { CollaborationService } from './services/collaboration.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CodeEditorComponent, FormsModule, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  title = 'code-collab';
  initialCode = 'function helloWorld() {\n  console.log("Hello, world!");\n}\n\nhelloWorld();';
  selectedLanguage = 'javascript';
  sessionId = 'default';
  username = '';

  constructor(private collaborationService: CollaborationService) {
    this.username = this.collaborationService.getUsername();
  }

  onCodeChange(code: string) {
    console.log('Code updated:', code);
    // Handled by the code editor component
  }

  updateUsername() {
    if (this.username.trim()) {
      this.collaborationService.setUsername(this.username);
    }
  }
}
