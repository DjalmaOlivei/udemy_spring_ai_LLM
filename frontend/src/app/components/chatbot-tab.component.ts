import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ChatMessage } from '../models/joke.model';
import { LmchatApiService } from '../services/lmchat-api.service';

@Component({
  selector: 'app-chatbot-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section
      id="panel-chatbot"
      class="card chatbot-section"
      role="tabpanel"
      aria-labelledby="tab-chatbot"
    >
      <div class="card-header">
        <div>
          <h2>Chatbot com Memória</h2>
          <p class="card-subtitle">
            Crie uma nova conversa, selecione uma sessão salva no banco ou continue o histórico.
          </p>
        </div>
        <span class="endpoint-tag">/chat/sendmessage &middot; /chat/sessoes</span>
      </div>

      <div class="chatbot-layout">
        <aside class="chatbot-sidebar" aria-label="Conversas salvas">
          <div class="chatbot-sidebar-header">
            <h3>Conversas</h3>
            <button
              type="button"
              class="btn btn-secondary btn-compact"
              [disabled]="sessionsLoading()"
              (click)="loadSessions()"
              title="Atualizar lista de conversas"
            >
              Atualizar
            </button>
          </div>

          <button
            type="button"
            class="btn btn-primary btn-new-chat"
            [disabled]="sending()"
            (click)="startNewConversation()"
          >
            + Nova conversa
          </button>

          @if (sessionsLoading()) {
            <p class="sidebar-status">Carregando sessões...</p>
          } @else if (sessionsError()) {
            <div class="alert-error sidebar-error" role="alert">
              {{ sessionsError() }}
            </div>
          } @else if (sessions().length === 0) {
            <p class="sidebar-status">Nenhuma conversa salva ainda.</p>
          } @else {
            <ul class="session-list" role="listbox" aria-label="IDs de conversas salvas">
              @for (id of sessions(); track id) {
                <li class="session-row">
                  <button
                    type="button"
                    role="option"
                    class="session-item"
                    [class.active]="selectedSessionId() === id"
                    [attr.aria-selected]="selectedSessionId() === id"
                    [disabled]="sending() || deletingSessionId() === id"
                    (click)="selectSession(id)"
                    [title]="id"
                  >
                    <span class="session-id">{{ id }}</span>
                  </button>
                  <button
                    type="button"
                    class="btn-delete-session"
                    [disabled]="sending() || deletingSessionId() !== null"
                    (click)="deleteSession(id)"
                    [attr.aria-label]="'Excluir conversa ' + id"
                    title="Excluir conversa"
                  >
                    {{ deletingSessionId() === id ? '...' : '✕' }}
                  </button>
                </li>
              }
            </ul>
          }
        </aside>

        <div class="chatbot-main">
          <div class="chatbot-session-bar">
            <span class="session-label">
              Sessão ativa:
              <code>{{ activeSessionId() }}</code>
            </span>
            @if (isNewSession()) {
              <span class="session-badge new">Nova conversa</span>
            } @else {
              <span class="session-badge saved">Salva no banco</span>
            }
          </div>

          @if (messagesError()) {
            <div class="alert-error" role="alert">
              <strong>Erro ao carregar mensagens:</strong> {{ messagesError() }}
            </div>
          }

          <div class="chat-messages" aria-live="polite" aria-label="Mensagens da conversa">
            @if (messagesLoading()) {
              <div class="chat-empty">Carregando histórico da conversa...</div>
            } @else if (messages().length === 0) {
              <div class="chat-empty">
                @if (isNewSession()) {
                  Envie uma mensagem abaixo para iniciar uma nova conversa.
                } @else {
                  Esta sessão ainda não possui mensagens retornadas.
                }
              </div>
            } @else {
              @for (msg of messages(); track msg.id) {
                <article
                  class="chat-bubble"
                  [class.user]="isUserRole(msg.role)"
                  [class.assistant]="!isUserRole(msg.role)"
                >
                  <header class="chat-bubble-header">
                    <span class="chat-role">{{ formatRole(msg.role) }}</span>
                    @if (msg.timestamp) {
                      <time [attr.datetime]="msg.timestamp">
                        {{ msg.timestamp | date: 'dd/MM/yyyy HH:mm:ss' }}
                      </time>
                    }
                  </header>
                  <div class="chat-content">{{ msg.content }}</div>
                </article>
              }
            }

            @if (sending()) {
              <div class="chat-bubble assistant typing">
                <span class="chat-role">Assistente</span>
                <div class="chat-content">Pensando...</div>
              </div>
            }
          </div>

          @if (sendError()) {
            <div class="alert-error" role="alert">
              <strong>Erro ao enviar mensagem:</strong> {{ sendError() }}
            </div>
          }

          <form class="chat-form" (ngSubmit)="sendMessage()">
            <div class="field chat-input-field">
              <label for="chatbot-message" class="sr-only">Mensagem</label>
              <textarea
                id="chatbot-message"
                name="draftMessage"
                rows="2"
                [(ngModel)]="draftMessage"
                placeholder="Digite sua mensagem para o chatbot..."
                [disabled]="sending()"
                (keydown)="onKeyDown($event)"
                required
              ></textarea>
            </div>
            <button
              type="submit"
              class="btn btn-primary chat-send-btn"
              [disabled]="sending() || !draftMessage.trim()"
            >
              {{ sending() ? 'Enviando...' : 'Enviar' }}
            </button>
          </form>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .chatbot-layout {
        display: grid;
        grid-template-columns: 260px minmax(0, 1fr);
        gap: 1rem;
        margin-top: 0.75rem;
      }

      @media (max-width: 780px) {
        .chatbot-layout {
          grid-template-columns: 1fr;
        }
      }

      .chatbot-sidebar {
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
        padding: 0.85rem;
        border-radius: 10px;
        background: var(--bg);
        border: 1px solid var(--border);
        max-height: 540px;
      }

      .chatbot-sidebar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .chatbot-sidebar-header h3 {
        margin: 0;
        font-size: 0.95rem;
      }

      .btn-compact {
        padding: 0.3rem 0.6rem;
        font-size: 0.78rem;
      }

      .btn-new-chat {
        width: 100%;
      }

      .sidebar-status {
        margin: 0.25rem 0;
        color: var(--text-muted);
        font-size: 0.84rem;
      }

      .sidebar-error {
        margin-top: 0;
        padding: 0.55rem 0.7rem;
        font-size: 0.8rem;
      }

      .session-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        overflow-y: auto;
      }

      .session-row {
        display: flex;
        align-items: center;
        gap: 0.35rem;
      }

      .session-item {
        flex: 1;
        min-width: 0;
        text-align: left;
        padding: 0.55rem 0.7rem;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text-muted);
        cursor: pointer;
        font-family: var(--font-mono);
        font-size: 0.78rem;
        transition: border-color 0.15s, color 0.15s, background 0.15s;
      }

      .btn-delete-session {
        flex-shrink: 0;
        width: 30px;
        height: 30px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--danger);
        cursor: pointer;
        font-size: 0.8rem;
        transition: border-color 0.15s, background 0.15s;
      }

      .btn-delete-session:hover:not(:disabled) {
        border-color: var(--danger);
        background: rgba(248, 113, 113, 0.14);
      }

      .btn-delete-session:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .session-item:hover:not(:disabled) {
        border-color: var(--accent);
        color: var(--text-primary);
      }

      .session-item.active {
        border-color: var(--accent);
        background: rgba(56, 189, 248, 0.14);
        color: var(--text-primary);
      }

      .session-id {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .chatbot-main {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        min-height: 460px;
      }

      .chatbot-session-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.55rem 0.85rem;
        border-radius: 8px;
        background: var(--bg);
        border: 1px solid var(--border);
        font-size: 0.82rem;
        color: var(--text-muted);
      }

      .chatbot-session-bar code {
        color: var(--text-primary);
        font-family: var(--font-mono);
      }

      .session-badge {
        padding: 0.18rem 0.55rem;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 600;
      }

      .session-badge.new {
        background: rgba(56, 189, 248, 0.14);
        border: 1px solid var(--accent);
        color: var(--accent);
      }

      .session-badge.saved {
        background: rgba(52, 211, 153, 0.14);
        border: 1px solid var(--success);
        color: var(--success);
      }

      .chat-messages {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        min-height: 300px;
        max-height: 420px;
        overflow-y: auto;
        padding: 0.9rem;
        border-radius: 10px;
        background: var(--bg);
        border: 1px solid var(--border);
      }

      .chat-empty {
        margin: auto;
        color: var(--text-muted);
        font-size: 0.9rem;
        text-align: center;
      }

      .chat-bubble {
        max-width: 85%;
        padding: 0.7rem 0.9rem;
        border-radius: 10px;
        border: 1px solid var(--border);
      }

      .chat-bubble.user {
        align-self: flex-end;
        background: rgba(2, 132, 199, 0.25);
        border-color: var(--accent-strong);
      }

      .chat-bubble.assistant {
        align-self: flex-start;
        background: var(--surface);
      }

      .chat-bubble.typing {
        opacity: 0.78;
        font-style: italic;
      }

      .chat-bubble-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 0.3rem;
        font-size: 0.74rem;
        color: var(--text-muted);
      }

      .chat-role {
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }

      .chat-content {
        white-space: pre-wrap;
        line-height: 1.5;
        font-size: 0.92rem;
      }

      .chat-form {
        display: flex;
        gap: 0.65rem;
        align-items: flex-end;
      }

      .chat-input-field {
        flex: 1;
        margin-bottom: 0;
      }

      .chat-send-btn {
        white-space: nowrap;
        height: 44px;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
    `
  ]
})
export class ChatbotTabComponent implements OnInit {
  private readonly api = inject(LmchatApiService);

  readonly sessions = signal<string[]>([]);
  readonly sessionsLoading = signal(false);
  readonly sessionsError = signal('');

  readonly selectedSessionId = signal<string | null>(null);
  readonly activeSessionId = signal<string>(this.generateSessionId());
  readonly isNewSession = signal(true);

  readonly messages = signal<ChatMessage[]>([]);
  readonly messagesLoading = signal(false);
  readonly messagesError = signal('');

  readonly sending = signal(false);
  readonly sendError = signal('');
  readonly deletingSessionId = signal<string | null>(null);
  draftMessage = '';

  ngOnInit(): void {
    this.loadSessions();
  }

  loadSessions(): void {
    this.sessionsLoading.set(true);
    this.sessionsError.set('');

    this.api
      .listChatSessions()
      .pipe(finalize(() => this.sessionsLoading.set(false)))
      .subscribe({
        next: (ids) => {
          this.sessions.set(ids ?? []);
        },
        error: (err) => {
          this.sessionsError.set(
            err?.message || 'Não foi possível carregar as sessões do chatbot.'
          );
        }
      });
  }

  startNewConversation(): void {
    const newId = this.generateSessionId();
    this.selectedSessionId.set(null);
    this.activeSessionId.set(newId);
    this.isNewSession.set(true);
    this.messages.set([]);
    this.messagesError.set('');
    this.sendError.set('');
    this.draftMessage = '';
  }

  selectSession(sessionId: string): void {
    if (this.sending() || this.deletingSessionId() === sessionId) {
      return;
    }

    this.selectedSessionId.set(sessionId);
    this.activeSessionId.set(sessionId);
    this.isNewSession.set(false);
    this.messagesError.set('');
    this.sendError.set('');
    this.messagesLoading.set(true);

    this.api
      .getChatMessages(sessionId)
      .pipe(finalize(() => this.messagesLoading.set(false)))
      .subscribe({
        next: (msgs) => {
          this.messages.set(msgs ?? []);
        },
        error: (err) => {
          this.messages.set([]);
          this.messagesError.set(
            err?.message || 'Não foi possível carregar as mensagens desta sessão.'
          );
        }
      });
  }

  deleteSession(sessionId: string): void {
    if (this.sending() || this.deletingSessionId() !== null) {
      return;
    }

    this.deletingSessionId.set(sessionId);
    this.sessionsError.set('');

    this.api
      .deleteChatSession(sessionId)
      .pipe(finalize(() => this.deletingSessionId.set(null)))
      .subscribe({
        next: () => {
          this.sessions.update((list) => list.filter((id) => id !== sessionId));
          if (this.selectedSessionId() === sessionId) {
            this.startNewConversation();
          }
        },
        error: (err) => {
          this.sessionsError.set(
            err?.message || 'Não foi possível excluir a conversa selecionada.'
          );
        }
      });
  }

  sendMessage(): void {
    const text = this.draftMessage.trim();
    if (!text || this.sending()) {
      return;
    }

    const sessionId = this.activeSessionId();
    const wasNew = this.isNewSession();

    const optimisticUserMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      role: 'USER',
      content: text,
      timestamp: new Date().toISOString()
    };

    this.messages.update((list) => [...list, optimisticUserMsg]);
    this.draftMessage = '';
    this.sendError.set('');
    this.sending.set(true);

    this.api
      .sendChatMessage(sessionId, text)
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (reply) => {
          const assistantMsg: ChatMessage = {
            id: `local-assistant-${Date.now()}`,
            role: 'ASSISTANT',
            content: reply,
            timestamp: new Date().toISOString()
          };
          this.messages.update((list) => [...list, assistantMsg]);

          if (wasNew) {
            this.isNewSession.set(false);
            this.selectedSessionId.set(sessionId);
            this.loadSessions();
          }
        },
        error: (err) => {
          if (err?.name === 'TimeoutError') {
            this.sendError.set(
              'A resposta do chatbot excedeu o tempo limite de 5 minutos. Tente novamente.'
            );
            return;
          }
          this.sendError.set(
            err?.message || 'Falha ao enviar mensagem para o chatbot.'
          );
        }
      });
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  isUserRole(role: string): boolean {
    return role?.toUpperCase() === 'USER';
  }

  formatRole(role: string): string {
    const upper = role?.toUpperCase();
    if (upper === 'USER') {
      return 'Você';
    }
    if (upper === 'ASSISTANT') {
      return 'Assistente';
    }
    return role || 'Sistema';
  }

  private generateSessionId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
