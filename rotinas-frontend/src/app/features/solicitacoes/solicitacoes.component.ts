import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ToastService } from '../../core/services/toast.service';
import { ResumoEntregaSemanal, StatusRotina } from '../../core/models/api.models';
import { formatarDataBr, obterSegundaFeira } from '../../core/utils/date.util';

@Component({
  selector: 'app-solicitacoes',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">CONTROLE DE PRAZOS</span>
        <h2>Solicitações de Atraso</h2>
        <p class="subtitle">Pedidos de reabertura de prazo e histórico de liberações da semana de {{ formatarDataBr(semana()) }}</p>
      </div>

      <div class="toolbar">
        <input
          type="date"
          class="date-compact"
          [ngModel]="semana()"
          (ngModelChange)="alterarSemana($event)"
        />
      </div>
    </div>

    @if (solicitacoes().length === 0) {
      <div class="card empty-state-card">
        <p class="muted" style="margin:0;">Nenhuma solicitação de atraso registrada nesta semana.</p>
      </div>
    } @else {
      <div class="solicitacoes-stack">
        @for (item of solicitacoes(); track item.usuarioId) {
          <article class="card solicitacao-card">
            <div class="solicitacao-body">
              <div class="solicitacao-title-row">
                <strong>{{ item.responsavel }}</strong>
                @if (item.divisao) {
                  <span class="divisao-badge">{{ item.divisao }}</span>
                }
                <span class="status-badge" [attr.data-status]="item.status">
                  {{ labelStatus(item.status) }}
                </span>
              </div>
              <p class="muted" style="margin:0.25rem 0 0;font-size:0.82rem;">
                {{ item.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor' }} · Semana de {{ formatarDataBr(semana()) }}
                @if (item.dataEnvio) { · Enviado em {{ item.dataEnvio | date:'dd/MM/yyyy HH:mm' }} }
              </p>

              @if (item.justificativaAtraso) {
                <blockquote class="justificativa-quote">
                  “{{ item.justificativaAtraso }}”
                </blockquote>
              }
            </div>

            <div class="solicitacao-action">
              @if (item.rotinaId && item.status === 'AGUARDANDO_LIBERACAO') {
                <button type="button" class="btn-warning" (click)="liberar(item)">
                  Liberar Envio com Atraso
                </button>
              }
            </div>
          </article>
        }
      </div>
    }
  `
})
export class SolicitacoesComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private prefs = inject(AppPreferencesService);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;
  semana = this.prefs.semana;
  entregas = signal<ResumoEntregaSemanal[]>([]);

  solicitacoes = computed(() =>
    this.entregas().filter(
      (e) =>
        e.status === 'AGUARDANDO_LIBERACAO' ||
        e.status === 'LIBERADO_ATRASO' ||
        (e.status === 'ENTREGUE_FORA_DO_PRAZO' && !!e.justificativaAtraso)
    )
  );

  ngOnInit(): void {
    this.carregar();
  }

  alterarSemana(data: string): void {
    if (!data) return;
    this.semana.set(obterSegundaFeira(data));
    this.carregar();
  }

  carregar(): void {
    this.dashboardService.obterResumoSemanal(this.semana()).subscribe((r) => {
      this.entregas.set(r.entregas);
      this.prefs.aguardandoLiberacaoCount.set(r.aguardandoLiberacao);
    });
  }

  liberar(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.rotinaService.liberarAtraso(item.rotinaId).subscribe({
      next: () => {
        this.toast.success(`Envio liberado para ${item.responsavel}.`);
        this.carregar();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao liberar envio.')
    });
  }

  labelStatus(status: StatusRotina): string {
    const mapa: Record<StatusRotina, string> = {
      ENTREGUE_NO_PRAZO: 'Entregue no Prazo',
      ENTREGUE_FORA_DO_PRAZO: 'Entregue Fora do Prazo (Com Atraso)',
      AGUARDANDO_LIBERACAO: 'Aguardando Liberação de Atraso',
      LIBERADO_ATRASO: 'Liberado para Envio com Atraso',
      RASCUNHO: 'Pendente',
      PENDENTE: 'Pendente'
    };
    return mapa[status] ?? status;
  }
}
