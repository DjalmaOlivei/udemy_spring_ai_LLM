import { CommonModule } from '@angular/common';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ChatbotTabComponent } from './components/chatbot-tab.component';
import { SafeHtmlViewerComponent } from './components/safe-html-viewer.component';
import { SavedJokesTabComponent } from './components/saved-jokes-tab.component';
import {
  AppTabId,
  Joke,
  JokeEndpointId,
  StreamEventLog,
  StreamStatus
} from './models/joke.model';
import { LmchatApiService } from './services/lmchat-api.service';

interface JokeEndpointOption {
  id: JokeEndpointId;
  label: string;
  route: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SafeHtmlViewerComponent,
    SavedJokesTabComponent,
    ChatbotTabComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnDestroy {
  private readonly api = inject(LmchatApiService);
  private streamController: AbortController | null = null;
  private streamStartedAt = 0;

  readonly activeTab = signal<AppTabId>('stream');
  readonly activeProxyLabel = computed(() => {
    switch (this.activeTab()) {
      case 'database':
        return '/savejoke-api \u2192 host.docker.internal:8081';
      case 'chatbot':
        return '/chatbot-api \u2192 host.docker.internal:8083';
      default:
        return '/api \u2192 host.docker.internal:8080';
    }
  });

  // --- Estado do endpoint de Stream (/jokeConsulting/consult) ---
  streamPrompt =
    'Why do programmers prefer dark mode? Because light attracts bugs. Can you review this joke?';
  readonly streamSuggestions = [
    'Review this joke: I told my wife she was drawing her eyebrows too high. She looked surprised.',
    'Give me tips to improve timing on a Java vs Python stand-up bit.',
    'Tell me why this pun works: A SQL query walks into a bar, walks up to two tables and asks: Can I join you?'
  ];

  readonly streamStatus = signal<StreamStatus>('idle');
  readonly streamOutput = signal('');
  readonly streamError = signal('');
  readonly streamChunkCount = signal(0);
  readonly streamDurationMs = signal(0);
  readonly streamLogs = signal<StreamEventLog[]>([]);
  readonly showEventLog = signal(false);

  readonly isStreaming = computed(
    () => this.streamStatus() === 'connecting' || this.streamStatus() === 'streaming'
  );

  readonly streamStatusLabel = computed(() => {
    switch (this.streamStatus()) {
      case 'idle':
        return 'Aguardando envio';
      case 'connecting':
        return 'Conectando ao stream SSE...';
      case 'streaming':
        return 'Recebendo stream em tempo real...';
      case 'completed':
        return 'Stream concluído';
      case 'cancelled':
        return 'Stream cancelado pelo usuário';
      case 'error':
        return 'Erro na conexão com o stream';
    }
  });

  // --- Estado dos endpoints /massageGm/* ---
  readonly jokeEndpoints: JokeEndpointOption[] = [
    { id: 'simple_joke', label: 'Simple Joke', route: 'GET /massageGm/simple_joke' },
    { id: 'tehe_joke', label: 'Tehe Joke', route: 'GET /massageGm/tehe_joke' },
    { id: 'feedback_joke', label: 'Feedback Joke', route: 'GET /massageGm/feedback_joke' },
    { id: 'story_joke', label: 'Story Joke', route: 'GET /massageGm/story_joke' },
    { id: 'theme_joke', label: 'Theme Joke', route: 'GET /massageGm/theme_joke' },
    { id: 'rated_joke', label: 'Rated Joke (JSON)', route: 'GET /massageGm/rated_joke' }
  ];

  readonly selectedEndpoint = signal<JokeEndpointId>('simple_joke');
  readonly currentEndpointRoute = computed(
    () => this.jokeEndpoints.find((e) => e.id === this.selectedEndpoint())?.route ?? ''
  );

  // Parâmetros dos endpoints de /massageGm
  jokeMessage = 'coffee and Java developers';
  previousMessage = 'coffee and Java developers';
  previousAnswer = '';
  feedbackText = 'Make it shorter and add a punchline about NullPointerException';
  storyWho = 'a senior backend developer';
  storyGoTo = 'a production deploy on Friday';
  themeName = 'Cyberpunk';
  themeCharOne = 'Ada';
  themeCharTwo = 'Docker';
  themeAction = 'debugging an infinite loop';
  ratedInstructions = 'Tell a clever joke about microservices and Kubernetes';

  readonly jokeLoading = signal(false);
  readonly jokeError = signal('');
  readonly jokeHtmlResult = signal('');
  readonly ratedJokeResult = signal<Joke | null>(null);
  readonly showRawHtml = signal(false);

  ngOnDestroy(): void {
    this.streamController?.abort();
  }

  useSuggestion(prompt: string): void {
    this.streamPrompt = prompt;
  }

  startStream(): void {
    const message = this.streamPrompt.trim();
    if (!message || this.isStreaming()) {
      return;
    }

    this.streamController?.abort();
    this.streamOutput.set('');
    this.streamError.set('');
    this.streamChunkCount.set(0);
    this.streamDurationMs.set(0);
    this.streamLogs.set([]);
    this.streamStatus.set('connecting');
    this.streamStartedAt = performance.now();

    this.streamController = this.api.streamJokeConsulting(message, {
      onChunk: (chunk, rawFrame) => {
        if (this.streamStatus() === 'connecting') {
          this.streamStatus.set('streaming');
        }
        const nextCount = this.streamChunkCount() + 1;
        this.streamChunkCount.set(nextCount);
        this.streamOutput.update((prev) => prev + chunk);
        this.streamDurationMs.set(Math.round(performance.now() - this.streamStartedAt));
        this.streamLogs.update((logs) => [
          ...logs,
          {
            id: nextCount,
            timestamp: new Date().toLocaleTimeString(),
            chunk,
            rawFrame
          }
        ]);
      },
      onComplete: () => {
        this.streamDurationMs.set(Math.round(performance.now() - this.streamStartedAt));
        this.streamStatus.set('completed');
        this.streamController = null;
      },
      onError: (err) => {
        this.streamDurationMs.set(Math.round(performance.now() - this.streamStartedAt));
        this.streamStatus.set('error');
        this.streamError.set(
          `${err.message}. Verifique se o back-end Spring Boot está rodando na porta 8080.`
        );
        this.streamController = null;
      }
    });
  }

  stopStream(): void {
    if (!this.streamController) {
      return;
    }
    this.streamController.abort();
    this.streamController = null;
    this.streamDurationMs.set(Math.round(performance.now() - this.streamStartedAt));
    this.streamStatus.set('cancelled');
  }

  clearStream(): void {
    this.stopStream();
    this.streamOutput.set('');
    this.streamError.set('');
    this.streamChunkCount.set(0);
    this.streamDurationMs.set(0);
    this.streamLogs.set([]);
    this.streamStatus.set('idle');
  }

  selectJokeEndpoint(id: JokeEndpointId): void {
    this.selectedEndpoint.set(id);
    this.jokeError.set('');
  }

  readonly hasJokeResult = computed(
    () => Boolean(this.jokeHtmlResult() || this.ratedJokeResult()?.content)
  );

  sendLastJokeToFeedback(): void {
    const html = this.jokeHtmlResult() || this.ratedJokeResult()?.content || '';
    if (html) {
      this.previousAnswer = html;
      this.previousMessage =
        this.selectedEndpoint() === 'rated_joke'
          ? this.ratedInstructions
          : this.jokeMessage;
    }
    this.selectedEndpoint.set('feedback_joke');
  }

  submitJokeRequest(): void {
    if (this.jokeLoading()) {
      return;
    }

    this.jokeLoading.set(true);
    this.jokeError.set('');
    this.jokeHtmlResult.set('');
    this.ratedJokeResult.set(null);

    const endpoint = this.selectedEndpoint();

    if (endpoint === 'rated_joke') {
      this.api
        .getRatedJoke(this.ratedInstructions)
        .pipe(finalize(() => this.jokeLoading.set(false)))
        .subscribe({
          next: (joke) => this.ratedJokeResult.set(joke),
          error: (err) => this.handleJokeError(err)
        });
      return;
    }

    let request$;
    switch (endpoint) {
      case 'simple_joke':
        request$ = this.api.getSimpleJoke(this.jokeMessage);
        break;
      case 'tehe_joke':
        request$ = this.api.getTeheJoke(this.jokeMessage);
        break;
      case 'feedback_joke':
        request$ = this.api.getFeedbackJoke(
          this.previousMessage,
          this.previousAnswer,
          this.feedbackText
        );
        break;
      case 'story_joke':
        request$ = this.api.getStoryJoke(this.storyWho, this.storyGoTo);
        break;
      case 'theme_joke':
        request$ = this.api.getThemeJoke(
          this.themeName,
          this.themeCharOne,
          this.themeCharTwo,
          this.themeAction
        );
        break;
    }

    request$.pipe(finalize(() => this.jokeLoading.set(false))).subscribe({
      next: (raw) => this.applyJokeTextResponse(raw),
      error: (err) => this.handleJokeError(err)
    });
  }

  private applyJokeTextResponse(raw: string): void {
    const parsed = this.tryParseJokeJson(raw);
    if (parsed) {
      this.ratedJokeResult.set(parsed);
      return;
    }
    this.jokeHtmlResult.set(raw);
  }

  private tryParseJokeJson(raw: string): Joke | null {
    const trimmed = raw.trim();
    const unfenced = /^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed)?.[1].trim() ?? trimmed;
    if (!unfenced.startsWith('{')) {
      return null;
    }
    try {
      const data: unknown = JSON.parse(unfenced);
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const record = data as Record<string, unknown>;
        if (typeof record['content'] === 'string') {
          return {
            title: typeof record['title'] === 'string' ? record['title'] : '',
            content: record['content'],
            rating: typeof record['rating'] === 'string' ? record['rating'] : ''
          };
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  private handleJokeError(err: unknown): void {
    const message =
      err instanceof Error
        ? err.message
        : 'Falha ao consultar o endpoint do back-end.';
    this.jokeError.set(
      `${message} Verifique se o back-end Spring Boot está rodando na porta 8080.`
    );
  }
}
