import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/services/toast.service';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="toast-stack" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast-item" [attr.data-type]="t.type" (click)="toast.dismiss(t.id)">
          <span>{{ t.text }}</span>
          <button type="button" class="toast-close" aria-label="Fechar">×</button>
        </div>
      }
    </div>
  `
})
export class AppComponent {
  toast = inject(ToastService);
  private _theme = inject(ThemeService);
}
