import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, NgZone, inject } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import { ChatMessage, Joke, SavedJokeSlice } from '../models/joke.model';

export interface StreamHandlers {
  onChunk: (chunk: string, rawFrame: string) => void;
  onComplete: () => void;
  onError: (error: Error) => void;
}

@Injectable({ providedIn: 'root' })
export class LmchatApiService {
  private readonly http = inject(HttpClient);
  private readonly ngZone = inject(NgZone);
  private readonly apiBase = '/api';
  private readonly savejokeApiBase = '/savejoke-api';
  private readonly chatbotApiBase = '/chatbot-api';

  /**
   * Consome o endpoint SSE GET /jokeConsulting/consult?message=... via fetch + ReadableStream.
   * Preferível a EventSource porque:
   * 1. Não reconecta automaticamente quando o Flux<String> encerra normalmente;
   * 2. Permite distinguir erros HTTP (4xx/5xx) do encerramento normal do stream;
   * 3. Suporta cancelamento imediato via AbortController.
   */
  streamJokeConsulting(message: string, handlers: StreamHandlers): AbortController {
    const controller = new AbortController();
    const query = new URLSearchParams({ message });
    const url = `${this.apiBase}/jokeConsulting/consult?${query.toString()}`;

    void this.consumeSseStream(url, controller.signal, handlers);
    return controller;
  }

  private async consumeSseStream(
    url: string,
    signal: AbortSignal,
    handlers: StreamHandlers
  ): Promise<void> {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream'
        },
        cache: 'no-store',
        signal
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        const detail = errorBody ? ` — ${errorBody.slice(0, 200)}` : '';
        throw new Error(`Erro HTTP ${response.status} (${response.statusText})${detail}`);
      }

      if (!response.body) {
        throw new Error('O navegador não retornou um ReadableStream para a resposta.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          this.dispatchSseFrame(frame, handlers.onChunk);
          boundary = buffer.indexOf('\n\n');
        }
      }

      const remainder = (buffer + decoder.decode()).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      if (remainder.trim()) {
        this.dispatchSseFrame(remainder, handlers.onChunk);
      }

      this.ngZone.run(() => handlers.onComplete());
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      const normalized =
        error instanceof Error ? error : new Error('Falha inesperada durante o stream.');
      this.ngZone.run(() => handlers.onError(normalized));
    }
  }

  private dispatchSseFrame(
    frame: string,
    onChunk: (chunk: string, rawFrame: string) => void
  ): void {
    const dataLines: string[] = [];

    for (const line of frame.split('\n')) {
      if (!line || line.startsWith(':')) {
        continue;
      }
      if (line.startsWith('data:')) {
        // Spring WebMVC escreve "data:" diretamente antes do token de Flux<String>,
        // preservando eventuais espaços iniciais do token da LLM.
        dataLines.push(line.slice(5));
      }
    }

    if (dataLines.length === 0) {
      return;
    }

    const chunk = dataLines.join('\n');
    this.ngZone.run(() => onChunk(chunk, frame));
  }

  getSimpleJoke(message: string): Observable<string> {
    const params = new HttpParams().set('message', message);
    return this.http.get(`${this.apiBase}/massageGm/simple_joke`, {
      params,
      responseType: 'text'
    });
  }

  getTeheJoke(message: string): Observable<string> {
    const params = new HttpParams().set('message', message);
    return this.http.get(`${this.apiBase}/massageGm/tehe_joke`, {
      params,
      responseType: 'text'
    });
  }

  getFeedbackJoke(
    previousMessage: string,
    previousAnswer: string,
    feedback: string
  ): Observable<string> {
    const params = new HttpParams()
      .set('previousMessage', previousMessage)
      .set('previousAnswer', previousAnswer)
      .set('feedback', feedback);
    return this.http.get(`${this.apiBase}/massageGm/feedback_joke`, {
      params,
      responseType: 'text'
    });
  }

  getStoryJoke(who: string, goTo: string): Observable<string> {
    const params = new HttpParams().set('who', who).set('goTo', goTo);
    return this.http.get(`${this.apiBase}/massageGm/story_joke`, {
      params,
      responseType: 'text'
    });
  }

  getThemeJoke(
    theme: string,
    charOne: string,
    charTwo: string,
    action: string
  ): Observable<string> {
    const params = new HttpParams()
      .set('theme', theme)
      .set('charOne', charOne)
      .set('charTwo', charTwo)
      .set('action', action);
    return this.http.get(`${this.apiBase}/massageGm/theme_joke`, {
      params,
      responseType: 'text'
    });
  }

  getRatedJoke(instructions: string): Observable<Joke> {
    const params = new HttpParams().set('instructions', instructions);
    return this.http.get<Joke>(`${this.apiBase}/massageGm/rated_joke`, { params });
  }

  getSavedJokes(page: number, size: number): Observable<SavedJokeSlice> {
    const safePage = Math.max(0, Math.floor(page));
    const safeSize = Math.min(20, Math.max(1, Math.floor(size)));
    const params = new HttpParams()
      .set('page', safePage)
      .set('size', safeSize);
    return this.http.get<SavedJokeSlice>(`${this.savejokeApiBase}/jokes`, { params });
  }

  deleteSavedJoke(id: number): Observable<void> {
    return this.http.delete<void>(`${this.savejokeApiBase}/jokes/${encodeURIComponent(id)}`);
  }

  clearSavedJokes(): Observable<void> {
    return this.http.delete<void>(`${this.savejokeApiBase}/jokes/clear-data-base`);
  }

  private readonly chatbotRequestTimeoutMs = 300_000;

  sendChatMessage(sessionId: string, message: string): Observable<string> {
    return this.http
      .post(
        `${this.chatbotApiBase}/chat/sendmessage`,
        { sessionId, message },
        { responseType: 'text' }
      )
      .pipe(timeout(this.chatbotRequestTimeoutMs));
  }

  listChatSessions(): Observable<string[]> {
    return this.http.get<string[]>(`${this.chatbotApiBase}/chat/sessoes`);
  }

  getChatMessages(sessionId: string): Observable<ChatMessage[]> {
    return this.http.get<ChatMessage[]>(
      `${this.chatbotApiBase}/chat/sessoes/${encodeURIComponent(sessionId)}/mensagens`
    );
  }

  deleteChatSession(id: string): Observable<boolean> {
    const params = new HttpParams().set('id', id);
    return this.http.delete<boolean>(`${this.chatbotApiBase}/chat/delete`, { params });
  }
}
