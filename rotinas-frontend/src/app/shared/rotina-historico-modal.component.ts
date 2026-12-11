import { Component, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RotinaService } from '../core/services/rotina.service';
import { ToastService } from '../core/services/toast.service';
import { RotinaVersaoResponse } from '../core/models/api.models';
import { formatarDataBr } from '../core/utils/date.util';

@Component({
  selector: 'app-rotina-historico-modal',
  standalone: true,
  imports: [CommonModule, DatePipe],
  template: `
    @if (rotinaId()) {
      <div class="modal-backdrop no-print" (click)="fechar.emit()">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">HISTÓRICO DE ALTERAÇÕES E VERSÕES ANTERIORES</span>
              <h3>{{ titulo() || 'Versões da Rotina' }}</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="fechar.emit()">Fechar</button>
          </div>

          @if (carregando()) {
            <div class="empty-state-card">
              <p class="muted">Carregando histórico de versões...</p>
            </div>
          } @else if (versoes().length === 0) {
            <div class="empty-state-card">
              <p class="muted">Nenhuma edição registrada para esta rotina até o momento.</p>
            </div>
          } @else {
            <div class="versions-stack">
              @for (v of versoes(); track v.id) {
                <article class="version-card">
                  <div class="version-head">
                    <div>
                      <div class="version-badges">
                        <span class="edited-badge">Versão v{{ v.numeroVersao }} (Arquivada)</span>
                        <span class="status-badge" [attr.data-status]="v.statusNoMomento">
                          {{ v.statusNoMomentoLabel }}
                        </span>
                      </div>
                      <p class="muted" style="margin:0.35rem 0 0;font-size:0.8rem;">
                        Editada em <strong>{{ v.criadoEm | date:'dd/MM/yyyy HH:mm' }}</strong>
                        @if (v.alteradoPorNome) { · por <strong>{{ v.alteradoPorNome }}</strong> }
                        @if (v.aprovadoPorNome) { · aprovada por <strong>{{ v.aprovadoPorNome }}</strong> }
                      </p>
                    </div>
                    <button type="button" class="btn-xs btn-ghost" (click)="alternarItens(v.id)">
                      {{ aberta(v.id) ? 'Ocultar rotina v' + v.numeroVersao : 'Ver rotina v' + v.numeroVersao + ' completa' }}
                    </button>
                  </div>

                  @if (v.motivoEdicao) {
                    <div class="justificativa-quote" style="margin-top:0.65rem;">
                      <strong>Motivo da edição:</strong> {{ v.motivoEdicao }}
                    </div>
                  }

                  <!-- Registro de Alterações (Diff campo a campo) -->
                  @if (v.alteracoes.length > 0) {
                    <div style="margin-top:0.85rem;">
                      <strong class="diff-title">Registro de Alterações ({{ v.alteracoes.length }})</strong>
                      <div class="table-wrap" style="margin-top:0.4rem;">
                        <table class="diff-table">
                          <thead>
                            <tr>
                              <th>Dia / Turno</th>
                              <th>Campo</th>
                              <th>Antes (v{{ v.numeroVersao }})</th>
                              <th>Depois (v{{ v.numeroVersao + 1 }})</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (a of v.alteracoes; track $index) {
                              <tr>
                                <td><strong>{{ a.diaSemana }}</strong> · {{ a.turno === 'MATUTINO' ? 'Matutino' : 'Vespertino' }}</td>
                                <td>{{ a.campo }}</td>
                                <td><span class="diff-old">{{ a.valorAnterior || '—' }}</span></td>
                                <td><span class="diff-new">{{ a.valorNovo || '—' }}</span></td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    </div>
                  }

                  <!-- Snapshot completo da versão antiga -->
                  @if (aberta(v.id)) {
                    <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--border);">
                      <strong class="diff-title">Rotina Completa Arquivada — Versão v{{ v.numeroVersao }}</strong>
                      <div class="table-wrap" style="margin-top:0.45rem;">
                        <table>
                          <thead>
                            <tr>
                              <th>Dia / Data</th>
                              <th>Turno</th>
                              <th>Ação</th>
                              <th>Local</th>
                              <th>Desloc.</th>
                              <th>Descrição</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (it of v.itens; track it.diaSemana + it.turno) {
                              <tr>
                                <td>{{ it.diaSemana }} ({{ formatarDataBr(it.dataAtividade) }})</td>
                                <td>{{ it.turno === 'MATUTINO' ? 'Matutino' : 'Vespertino' }}</td>
                                <td>{{ it.acao }}</td>
                                <td>{{ it.localDescricao }}</td>
                                <td>{{ it.deslocamento === 'APLICA' ? 'APLICA' : 'NÃO SE APLICA' }}</td>
                                <td>{{ it.descricao }}</td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    </div>
                  }
                </article>
              }
            </div>
          }
        </div>
      </div>
    }
  `
})
export class RotinaHistoricoModalComponent {
  private rotinaService = inject(RotinaService);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;

  rotinaId = input<string | null>(null);
  titulo = input<string | null>(null);
  fechar = output<void>();

  carregando = signal(false);
  versoes = signal<RotinaVersaoResponse[]>([]);
  expandidas = signal<Set<string>>(new Set());

  constructor() {
    effect(() => {
      const id = this.rotinaId();
      this.versoes.set([]);
      this.expandidas.set(new Set());
      if (!id) return;

      this.carregando.set(true);
      this.rotinaService.listarVersoes(id).subscribe({
        next: (list) => {
          this.versoes.set(list);
          this.carregando.set(false);
        },
        error: () => {
          this.carregando.set(false);
          this.toast.error('Erro ao carregar histórico de versões.');
          this.fechar.emit();
        }
      });
    });
  }

  aberta(id: string): boolean {
    return this.expandidas().has(id);
  }

  alternarItens(id: string): void {
    const next = new Set(this.expandidas());
    next.has(id) ? next.delete(id) : next.add(id);
    this.expandidas.set(next);
  }
}
