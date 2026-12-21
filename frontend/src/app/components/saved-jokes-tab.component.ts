import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize } from 'rxjs';
import { SavedJoke } from '../models/joke.model';
import { LmchatApiService } from '../services/lmchat-api.service';
import { SafeHtmlViewerComponent } from './safe-html-viewer.component';

@Component({
  selector: 'app-saved-jokes-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, SafeHtmlViewerComponent],
  template: `
    <section
      id="panel-database"
      class="card db-section"
      role="tabpanel"
      aria-labelledby="tab-database"
    >
      <div class="card-header">
        <div>
          <h2 id="database-heading">Banco de Dados de Piadas (savejoke)</h2>
          <p class="card-subtitle">
            Consulta paginada ao MySQL através do serviço <code>savejoke</code> (proxy
            <code>/savejoke-api</code>).
          </p>
        </div>
        <span class="endpoint-tag">GET /jokes</span>
      </div>

      <div class="db-toolbar">
        <div class="db-controls">
          <label for="db-page-size">Itens por página</label>
          <select
            id="db-page-size"
            [ngModel]="pageSize()"
            (ngModelChange)="changePageSize($event)"
            [disabled]="loading()"
          >
            @for (option of pageSizeOptions; track option) {
              <option [ngValue]="option">{{ option }}</option>
            }
          </select>

          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="loading()"
            (click)="refresh()"
          >
            {{ loading() && jokes().length === 0 ? 'Carregando...' : 'Atualizar' }}
          </button>

          <button
            type="button"
            class="btn btn-danger"
            [disabled]="loading() || clearing()"
            (click)="clearDatabase()"
          >
            {{ clearing() ? 'Esvaziando...' : 'Esvaziar banco' }}
          </button>
        </div>

        <div class="db-meta">
          <span>{{ jokes().length }} carregada(s)</span>
          @if (loadedPages() > 0) {
            <span>• página {{ loadedPages() }}</span>
          }
        </div>
      </div>

      @if (error()) {
        <div class="alert-error" role="alert">{{ error() }}</div>
      }

      @if (jokes().length === 0 && !loading() && !error()) {
        <div class="db-empty">
          Nenhuma piada encontrada no banco de dados ainda. Gere uma piada em
          <strong>Rated Joke</strong> para enviá-la à fila do <code>savejoke</code>.
        </div>
      }

      @if (jokes().length > 0) {
        <div class="db-list">
          @for (joke of jokes(); track joke.id) {
            <article class="db-joke-card">
              <div class="db-joke-header">
                <h3>{{ joke.title || 'Piada sem título' }}</h3>
                <div class="db-joke-badges">
                  @if (joke.rating) {
                    <span class="rating-badge">{{ joke.rating }}</span>
                  }
                  <span class="id-badge">#{{ joke.id }}</span>
                </div>
              </div>

              <div class="db-joke-content">
                <app-safe-html-viewer [html]="joke.content" />
              </div>

              <div class="db-joke-footer">
                @if (joke.date) {
                  <time [attr.datetime]="joke.date">
                    {{ joke.date | date: 'dd/MM/yyyy HH:mm' }}
                  </time>
                } @else {
                  <span></span>
                }

                <div class="db-joke-actions">
                  <button
                    type="button"
                    class="btn-link"
                    (click)="toggleRawHtml(joke.id)"
                  >
                    {{ isRawVisible(joke.id) ? 'Ocultar HTML bruto' : 'Ver HTML bruto' }}
                  </button>

                  <button
                    type="button"
                    class="btn-delete-joke"
                    [disabled]="isDeleting(joke.id)"
                    (click)="deleteJoke(joke.id)"
                  >
                    {{ isDeleting(joke.id) ? 'Excluindo...' : 'Excluir' }}
                  </button>
                </div>
              </div>

              @if (isRawVisible(joke.id)) {
                <pre class="raw-code">{{ joke.content }}</pre>
              }
            </article>
          }
        </div>
      }

      <div class="db-footer">
        @if (loading()) {
          <div class="db-status">Carregando registros do serviço savejoke...</div>
        } @else if (!exhausted() && jokes().length > 0) {
          <button
            type="button"
            class="btn btn-primary"
            (click)="loadNextPage()"
          >
            Carregar mais
          </button>
        } @else if (exhausted() && jokes().length > 0) {
          <div class="db-status">Todos os registros disponíveis foram carregados.</div>
        }
      </div>
    </section>
  `
})
export class SavedJokesTabComponent implements OnInit {
  private readonly api = inject(LmchatApiService);
  private readonly destroyRef = inject(DestroyRef);
  private activeRequest: Subscription | null = null;

  readonly pageSizeOptions = [5, 10, 20];
  readonly pageSize = signal(5);
  readonly jokes = signal<SavedJoke[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly exhausted = signal(false);
  readonly loadedPages = signal(0);
  readonly clearing = signal(false);
  private readonly rawHtmlIds = signal<ReadonlySet<number>>(new Set());
  private readonly deletingIds = signal<ReadonlySet<number>>(new Set());

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.activeRequest?.unsubscribe();
    });
  }

  ngOnInit(): void {
    this.refresh();
  }

  changePageSize(size: number): void {
    const parsed = Number(size);
    if (!Number.isFinite(parsed) || parsed === this.pageSize()) {
      return;
    }
    this.pageSize.set(Math.min(20, Math.max(1, parsed)));
    this.refresh();
  }

  refresh(): void {
    this.activeRequest?.unsubscribe();
    this.activeRequest = null;
    this.loading.set(false);
    this.jokes.set([]);
    this.error.set('');
    this.exhausted.set(false);
    this.loadedPages.set(0);
    this.rawHtmlIds.set(new Set());
    this.loadNextPage();
  }

  clearDatabase(): void {
    if (this.clearing() || !window.confirm('Esvaziar todas as piadas salvas no banco?')) {
      return;
    }

    this.clearing.set(true);
    this.error.set('');
    this.api.clearSavedJokes()
      .pipe(finalize(() => this.clearing.set(false)))
      .subscribe({
        next: () => this.refresh(),
        error: (err) => {
          this.error.set(this.formatError(err));
        }
      });
  }

  loadNextPage(): void {
    if (this.loading() || this.exhausted()) {
      return;
    }

    const nextPage = this.loadedPages();
    this.loading.set(true);
    this.error.set('');

    this.activeRequest = this.api
      .getSavedJokes(nextPage, this.pageSize())
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.activeRequest = null;
        })
      )
      .subscribe({
        next: (slice) => {
          const incoming = Array.isArray(slice.content) ? slice.content : [];
          this.jokes.update((current) => {
            const seen = new Set(current.map((item) => item.id));
            const unique = incoming.filter((item) => !seen.has(item.id));
            return [...current, ...unique];
          });
          this.loadedPages.set(nextPage + 1);
          this.exhausted.set(Boolean(slice.last) || incoming.length === 0);
        },
        error: (err) => {
          this.error.set(this.formatError(err));
        }
      });
  }

  toggleRawHtml(id: number): void {
    this.rawHtmlIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  isRawVisible(id: number): boolean {
    return this.rawHtmlIds().has(id);
  }

  isDeleting(id: number): boolean {
    return this.deletingIds().has(id);
  }

  deleteJoke(id: number): void {
    if (this.isDeleting(id)) {
      return;
    }

    this.error.set('');
    this.deletingIds.update((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    this.api
      .deleteSavedJoke(id)
      .pipe(
        finalize(() => {
          this.deletingIds.update((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        })
      )
      .subscribe({
        next: () => {
          this.jokes.update((current) => current.filter((item) => item.id !== id));
          this.rawHtmlIds.update((prev) => {
            if (!prev.has(id)) {
              return prev;
            }
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        },
        error: (err) => {
          this.error.set(this.formatError(err));
        }
      });
  }

  private formatError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'Não foi possível conectar ao serviço savejoke. Verifique se ele está ativo na porta 8081.';
      }
      const detail =
        typeof err.error === 'object' && err.error && 'message' in err.error
          ? ` — ${String((err.error as { message?: unknown }).message ?? '')}`
          : '';
      return `Erro HTTP ${err.status} (${err.statusText || 'Erro'})${detail}. Verifique o serviço savejoke (porta 8081) e o banco MySQL.`;
    }
    const message =
      err instanceof Error ? err.message : 'Falha ao consultar as piadas salvas.';
    return `${message}. Verifique se o serviço savejoke está ativo na porta 8081.`;
  }
}
