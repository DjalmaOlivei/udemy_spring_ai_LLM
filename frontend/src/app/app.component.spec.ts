import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { unwrapMarkdownHtmlFence } from './utils/safe-html';

describe('AppComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the main title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('LMChat Frontend');
  });

  it('should render rated_joke HTML through app-safe-html-viewer instead of raw text', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    app.activeTab.set('jokes');
    app.selectedEndpoint.set('rated_joke');
    app.ratedJokeResult.set({
      title: 'Docker Joke',
      content: '<div><p><strong>Setup:</strong> Why did the pod crash?</p></div>',
      rating: 'Funny'
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const viewer = compiled.querySelector('app-safe-html-viewer');
    expect(viewer).not.toBeNull();
    expect(viewer?.textContent).toContain('Setup:');
    expect(viewer?.querySelector('strong')?.textContent).toBe('Setup:');
  });

  it('should open the savejoke database tab, fetch /savejoke-api/jokes, and render HTML', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const dbTabButton = (fixture.nativeElement as HTMLElement).querySelector(
      '#tab-database'
    ) as HTMLButtonElement;
    dbTabButton.click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/savejoke-api/jokes?page=0&size=5');
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [
        {
          id: 1,
          title: 'Java Joke',
          content: '<div><p><em>NullPointerException</em> walks into a bar.</p></div>',
          rating: 'Clever',
          date: '2026-12-20T20:00:00'
        }
      ],
      last: false,
      number: 0
    });

    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.proxy-badge')?.textContent).toContain('/savejoke-api');
    expect(compiled.querySelector('app-saved-jokes-tab app-safe-html-viewer em')?.textContent).toBe(
      'NullPointerException'
    );
    expect(compiled.textContent).toContain('Carregar mais');
  });

  it('should delete a saved joke via DELETE /savejoke-api/jokes/:id and remove it from the list', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const dbTabButton = (fixture.nativeElement as HTMLElement).querySelector(
      '#tab-database'
    ) as HTMLButtonElement;
    dbTabButton.click();
    fixture.detectChanges();

    const listReq = httpMock.expectOne('/savejoke-api/jokes?page=0&size=5');
    listReq.flush({
      content: [
        {
          id: 42,
          title: 'Delete Me',
          content: '<div><p>Temporary joke</p></div>',
          rating: 'Meh',
          date: '2026-12-20T22:00:00'
        }
      ],
      last: true,
      number: 0
    });
    fixture.detectChanges();

    const deleteBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.btn-delete-joke'
    ) as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();
    deleteBtn.click();
    fixture.detectChanges();

    const deleteReq = httpMock.expectOne('/savejoke-api/jokes/42');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.db-joke-card')).toBeNull();
  });

  it('should parse JSON joke responses for non-rated endpoints and render only the sanitized HTML content', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    app.activeTab.set('jokes');
    app.selectedEndpoint.set('simple_joke');
    app.submitJokeRequest();

    const req = httpMock.expectOne((r) => r.url === '/api/massageGm/simple_joke');
    req.flush(
      JSON.stringify({
        title: 'Coffee Joke',
        content: '<div><p><strong>Java:</strong> Needs more coffee.</p></div>',
        rating: 'Good'
      })
    );
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.rated-header h3')?.textContent).toBe('Coffee Joke');
    expect(compiled.querySelector('.rating-badge')?.textContent).toBe('Good');
    expect(compiled.querySelector('app-safe-html-viewer strong')?.textContent).toBe('Java:');
    expect(compiled.textContent).not.toContain('"content":');
  });

  it('should unwrap leading markdown HTML fences even when disclaimer HTML follows', () => {
    const raw = '```html\n<div>Joke</div>\n```<div><p><strong>Disclaimer:</strong> AI</p></div>';
    expect(unwrapMarkdownHtmlFence(raw)).toBe(
      '<div>Joke</div><div><p><strong>Disclaimer:</strong> AI</p></div>'
    );
  });
});
