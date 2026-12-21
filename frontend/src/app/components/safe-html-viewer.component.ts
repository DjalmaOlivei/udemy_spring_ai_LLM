import { Component, ElementRef, effect, input, viewChild } from '@angular/core';
import { safeSetHTML } from '../utils/safe-html';

@Component({
  selector: 'app-safe-html-viewer',
  standalone: true,
  template: `<div #container class="rendered-html"></div>`,
  styles: [
    `
      .rendered-html {
        line-height: 1.65;
        color: var(--text-primary);
      }

      .rendered-html :is(h1, h2, h3, h4) {
        margin: 0 0 0.5rem;
        font-size: 1.05rem;
      }

      .rendered-html p {
        margin: 0 0 0.65rem;
      }

      .rendered-html p:last-child {
        margin-bottom: 0;
      }
    `
  ]
})
export class SafeHtmlViewerComponent {
  readonly html = input<string>('');
  private readonly container = viewChild<ElementRef<HTMLElement>>('container');

  constructor() {
    effect(() => {
      const target = this.container()?.nativeElement;
      const content = this.html();
      if (!target) {
        return;
      }
      if (!content) {
        target.replaceChildren();
        return;
      }
      void safeSetHTML(target, content);
    });
  }
}
