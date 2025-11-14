import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  Input,
  Output,
  EventEmitter,
  PLATFORM_ID,
  Inject,
  OnDestroy,
  OnChanges,
  SimpleChanges,
} from '@angular/core';

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { EditorState, Transaction } from '@codemirror/state';
import { 
  EditorView, 
  keymap, 
  highlightActiveLine, 
  lineNumbers,
  ViewUpdate, 
  ViewPlugin, 
  DecorationSet,
  Decoration,
} from '@codemirror/view';
import { defaultKeymap } from '@codemirror/commands';
import { basicSetup } from 'codemirror';
import { Subject, takeUntil, throttleTime, debounceTime, filter } from 'rxjs';

import { CollaborationService, CodeChangeEvent, CursorPosition } from '../../services/collaboration.service';
import { AiCompletionService } from '../../services/ai-completion.service';

@Component({
  selector: 'app-code-editor',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './code-editor.html',
  styleUrls: ['./code-editor.scss'],
})
export class CodeEditorComponent implements AfterViewInit, OnDestroy, OnChanges {
  @ViewChild('editor') editorElement!: ElementRef;
  @Input() code: string = '';
  @Input() language: string = 'javascript';
  @Input() sessionId: string = 'default';
  @Output() codeChange = new EventEmitter<string>();

  private view: EditorView | null = null;
  private destroy$ = new Subject<void>();
  private lastCursorPos = { line: 0, ch: 0 };
  private remoteCursors: Map<string, CursorPosition> = new Map();
  private ignoreNextUpdate = false;

  activeUsers: string[] = [];

  // AI completion states
  isGeneratingCompletion = false;
  showCompletionButton = true; // Show AI completion button by default

  private codeChangeSubject = new Subject<string>();

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private collaborationService: CollaborationService,
    private aiCompletionService: AiCompletionService
  ) {}

  ngAfterViewInit() {
    // Only initialize CodeMirror in the browser environment
    if (isPlatformBrowser(this.platformId)) {
      this.initEditor();
      this.subscribeToCollaboration();
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    // Handle external code changes (e.g., when selecting a different file)
    if (changes['code'] && !changes['code'].firstChange && this.view) {
      this.updateEditorContent(changes['code'].currentValue);
    }

    // Handle session changes
    if (changes['sessionId'] && !changes['sessionId'].firstChange) {
      this.collaborationService.joinSession(this.sessionId);
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private updateEditorContent(newCode: string) {
    // Avoid infinite loops by ignoring the next update
    this.ignoreNextUpdate = true;
    
    if (this.view) {
      const currentCode = this.view.state.doc.toString();
      if (currentCode !== newCode) {
        const transaction = this.view.state.update({
          changes: { from: 0, to: currentCode.length, insert: newCode }
        });
        this.view.dispatch(transaction);
      }
    }
  }

  private async initEditor() {
    // Dynamically import CodeMirror modules
    const [{ javascript }, { html }, { css }] = await Promise.all([
      import('@codemirror/lang-javascript'),
      import('@codemirror/lang-html'),
      import('@codemirror/lang-css'),
    ]);

    // Create remote cursor plugin
    const remoteCursorPlugin = ViewPlugin.fromClass(
      class {
        decorations: DecorationSet;
        
        constructor(view: EditorView) {
          this.decorations = Decoration.none;
          this.updateDecorations(view);
        }
        
        update(update: ViewUpdate) {
          if (update.docChanged || update.viewportChanged) {
            this.updateDecorations(update.view);
          }
        }
        
        updateDecorations(view: EditorView) {
          // Implementation would go here to display remote cursors
          // This is a simplified version
        }
      },
      {
        decorations: v => v.decorations
      }
    );

    const extensions = [
      basicSetup, 
      keymap.of(defaultKeymap), 
      lineNumbers(), 
      highlightActiveLine(),
      remoteCursorPlugin,
      EditorView.updateListener.of((update: ViewUpdate) => {
        if (update.docChanged && !this.ignoreNextUpdate) {
          const newCode = update.state.doc.toString();
          this.codeChange.emit(newCode);
          this.collaborationService.sendCodeChange(newCode);
        } else if (this.ignoreNextUpdate) {
          this.ignoreNextUpdate = false;
        }
        
        if (update.selectionSet) {
          // Track cursor position
          const selection = update.state.selection.main;
          const from = selection.from;
          const line = update.state.doc.lineAt(from);
          
          this.lastCursorPos = {
            line: line.number - 1, // Convert to 0-indexed
            ch: from - line.from    // Column in the line
          };
          
          this.collaborationService.sendCursorPosition(this.lastCursorPos.line, this.lastCursorPos.ch);
        }
      })
    ];

    // Add language support based on the language prop
    switch (this.language) {
      case 'javascript':
      case 'typescript':
        extensions.push(javascript());
        break;
      case 'html':
         extensions.push(html());
        break;
      case 'css':
        extensions.push(css());
        break;
      default:
        extensions.push(javascript());
    }

    const state = EditorState.create({
      doc: this.code,
      extensions,
    });

    this.view = new EditorView({
      state,
      parent: this.editorElement.nativeElement,
      dispatch: (transaction: Transaction) => {
        if (this.view) {
          this.view.update([transaction]);
        }
      },
    });
  }

  private subscribeToCollaboration() {
    // Join the collaboration session
    this.collaborationService.joinSession(this.sessionId);

    // Subscribe to code changes from other users
    this.collaborationService.codeChanges$
      .pipe(takeUntil(this.destroy$))
      .subscribe((event: CodeChangeEvent) => {
        this.updateEditorContent(event.code);
      });

    // Subscribe to cursor position updates from other users
    this.collaborationService.cursorPositions$
      .pipe(takeUntil(this.destroy$))
      .subscribe((position: CursorPosition) => {
        this.remoteCursors.set(position.userId, position);
        this.updateRemoteCursors();
      });

    // Subscribe to active users updates
    this.collaborationService.activeUsers$
      .pipe(takeUntil(this.destroy$))
      .subscribe((users: string[]) => {
        this.activeUsers = users;
      });
  }

  private updateRemoteCursors() {
    // In a real implementation, this would update the remote cursor decorations
    // This is a simplified version
    if (this.view) {
      this.view.requestMeasure();
    }
  }

  // Request AI code completion at the current cursor position
  async requestCompletion() {
    if (!this.view || this.isGeneratingCompletion) return;
    
    this.isGeneratingCompletion = true;
    
    try {
      // Get current code and cursor position
      const code = this.view.state.doc.toString();
      const cursor = this.view.state.selection.main.head;
      
      // Calculate the code before the cursor (this is what we'll use as the prompt)
      const codeBeforeCursor = code.substring(0, cursor);
      
      // Make sure we have enough context (at least 10 chars)
      if (codeBeforeCursor.length < 10) {
        console.warn('Not enough context for AI completion');
        return;
      }
      
      // Request AI completion
      console.log('Requesting AI completion for', this.language, 'code with prompt length:', codeBeforeCursor.length);
      
      const response = await new Promise<any>(resolve => {
        this.aiCompletionService.getCompletion({
          prompt: codeBeforeCursor,
          language: this.language
        }).subscribe(result => {
          console.log('AI completion response received:', result.success ? 'Success' : 'Failed');
          resolve(result);
        });
      });
      
      // Insert the completion if successful
      if (response?.success && response.completion) {
        this.insertCompletion(cursor, response.completion);
      } else {
        console.error('Failed to get completion:', response?.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Error during AI completion:', error);
    } finally {
      this.isGeneratingCompletion = false;
    }
  }
  
  // Insert AI-generated completion at the specified position
  private insertCompletion(position: number, completion: string) {
    if (!this.view) return;
    
    // Create a transaction to insert the completion
    const transaction = this.view.state.update({
      changes: { from: position, insert: completion }
    });
    
    // Dispatch the transaction
    this.view.dispatch(transaction);
    
    // Notify collaborators about the change
    const newCode = this.view.state.doc.toString();
    this.collaborationService.sendCodeChange(newCode);
    this.codeChange.emit(newCode);
  }
}
