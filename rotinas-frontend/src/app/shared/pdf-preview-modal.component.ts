import { Component, OnDestroy, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RotinaService } from '../core/services/rotina.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-pdf-preview-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (rotinaId()) {
      <div class="modal-backdrop no-print" (click)="fechar.emit()">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">ANEXO DA JUSTIFICATIVA</span>
              <h3>{{ nomeArquivo() || 'justificativa.pdf' }}</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="fechar.emit()">Fechar</button>
          </div>

          @if (carregando()) {
            <div class="empty-state-card">
              <p class="muted">Carregando documento PDF...</p>
            </div>
          } @else if (safeUrl()) {
            <iframe [src]="safeUrl()!" class="pdf-frame" title="Visualização do anexo PDF"></iframe>
            <div class="modal-actions" style="margin-top:1rem;justify-content:flex-end;">
              <button type="button" class="btn-primary" (click)="baixar()">Baixar PDF</button>
            </div>
          } @else {
            <div class="empty-state-card">
              <p class="muted">Não foi possível carregar o PDF.</p>
            </div>
          }
        </div>
      </div>
    }
  `
})
export class PdfPreviewModalComponent implements OnDestroy {
  private rotinaService = inject(RotinaService);
  private sanitizer = inject(DomSanitizer);
  private toast = inject(ToastService);

  rotinaId = input<string | null>(null);
  nomeArquivo = input<string | null>(null);
  fechar = output<void>();

  carregando = signal(false);
  safeUrl = signal<SafeResourceUrl | null>(null);
  private rawUrl: string | null = null;

  constructor() {
    effect(() => {
      const id = this.rotinaId();
      this.limparUrl();
      if (!id) return;

      this.carregando.set(true);
      this.rotinaService.baixarJustificativaPdf(id).subscribe({
        next: (blob) => {
          this.rawUrl = URL.createObjectURL(blob);
          this.safeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.rawUrl));
          this.carregando.set(false);
        },
        error: () => {
          this.carregando.set(false);
          this.toast.error('Não foi possível carregar o PDF anexado.');
          this.fechar.emit();
        }
      });
    });
  }

  baixar(): void {
    if (!this.rawUrl) return;
    const a = document.createElement('a');
    a.href = this.rawUrl;
    a.download = this.nomeArquivo() || 'justificativa.pdf';
    a.click();
  }

  ngOnDestroy(): void {
    this.limparUrl();
  }

  private limparUrl(): void {
    if (this.rawUrl) {
      URL.revokeObjectURL(this.rawUrl);
      this.rawUrl = null;
    }
    this.safeUrl.set(null);
  }
}
