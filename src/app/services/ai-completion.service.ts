import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

export interface CompletionRequest {
  prompt: string;
  language: string;
  maxTokens?: number;
  temperature?: number;
  context?: string;
}

export interface CompletionResponse {
  completion: string;
  success: boolean;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AiCompletionService {
  private apiUrl = 'http://localhost:3000/api/completion'; // Connect to our backend server

  constructor(private http: HttpClient) {}

  /**
   * Get code completion suggestions from Gemini API
   */
  getCompletion(request: CompletionRequest): Observable<CompletionResponse> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    
    return this.http.post<CompletionResponse>(this.apiUrl, request, { headers }).pipe(
      map(response => response),
      catchError(error => {
        console.error('Error fetching AI completion:', error);
        return of({
          completion: '',
          success: false,
          error: error.message || 'Failed to fetch AI completion'
        });
      })
    );
  }
}