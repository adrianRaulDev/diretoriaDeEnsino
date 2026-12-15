import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { PdfPreviewModalComponent } from '../../shared/pdf-preview-modal.component';
import { RotinaHistoricoModalComponent } from '../../shared/rotina-historico-modal.component';
import { ResumoEntregaSemanal, StatusRotina } from '../../core/models/api.models';
import { formatarDataBr } from '../../core/utils/date.util';

@Component({
  selector: 'app-solicitacoes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    PdfPreviewModalComponent,
    RotinaHistoricoModalComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">DIRETORIA DE ENSINO</span>
        <h2>Solicitações</h2>
        <p class="subtitle">Reabertura por atraso (com anexo PDF) e aprovações de edição — semana de {{ formatarDataBr(semana()) }}</p>
      </div>

      <div class="toolbar">
        @if (auth.isGestorDiretoria() && coordenacoes().length > 0) {
          <select
            class="select-divisao"
            [ngModel]="filtroCoord()"
            (ngModelChange)="filtroCoord.set($event)"
            aria-label="Filtrar por coordenação"
          >
            <option value="TODAS">Todas as Coordenações</option>
            @for (c of coordenacoes(); track c) {
              <option [value]="c">{{ c }}</option>
            }
          </select>
        }
        <div class="week-nav">
          <button
            type="button"
            class="btn-icon week-nav-btn"
            (click)="navegarSemana(-7)"
            title="Semana anterior"
            aria-label="Semana anterior"
          >
            <svg viewBox="0 0 24 24" class="ico"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
          </button>
          <input
            type="date"
            class="date-compact"
            [ngModel]="semana()"
            (ngModelChange)="alterarSemana($event)"
            aria-label="Selecionar semana"
          />
          <button
            type="button"
            class="btn-icon week-nav-btn"
            (click)="navegarSemana(7)"
            title="Próxima semana"
            aria-label="Próxima semana"
          >
            <svg viewBox="0 0 24 24" class="ico"><path d="M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>
          </button>
        </div>
      </div>
    </div>

    <div class="pill-tabs" style="margin-bottom: 1.25rem;">
      <button type="button" [class.active]="aba() === 'ATRASO'" (click)="aba.set('ATRASO')">
        Reabertura por Atraso
        @if (pendentesAtrasoCount() > 0) {
          <span class="badge-inline">{{ pendentesAtrasoCount() }}</span>
        }
      </button>
      <button type="button" [class.active]="aba() === 'EDICAO'" (click)="aba.set('EDICAO')">
        Pedidos de Edição
        @if (pendentesEdicaoCount() > 0) {
          <span class="badge-inline">{{ pendentesEdicaoCount() }}</span>
        }
      </button>
    </div>

    <!-- ABA 1: REABERTURA POR ATRASO -->
    @if (aba() === 'ATRASO') {
      @if (solicitacoesAtraso().length === 0) {
        <div class="card empty-state-card">
          <p class="muted" style="margin:0;">Nenhuma solicitação de atraso registrada nesta semana.</p>
        </div>
      } @else {
        <div class="solicitacoes-stack">
          @for (item of solicitacoesAtraso(); track item.usuarioId) {
            <article class="card solicitacao-card">
              <div class="solicitacao-body">
                <div class="solicitacao-title-row">
                  <strong>{{ item.responsavel }}</strong>
                  @if ((item.coordenacaoNome || item.divisao)) {
                    <span class="divisao-badge">{{ (item.coordenacaoNome || item.divisao) }}</span>
                  }
                  <span class="status-badge" [attr.data-status]="item.status">
                    {{ labelStatus(item.status) }}
                  </span>
                  @if (item.editada) {
                    <span class="edited-badge">Editada · v{{ item.versaoAtual || 2 }}</span>
                  }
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

                @if (item.justificativaPdfNome && item.rotinaId) {
                  <div class="pdf-chip" style="margin-top:0.65rem;">
                    <span>📄 {{ item.justificativaPdfNome }} ({{ formatarTamanho(item.justificativaPdfTamanho) }})</span>
                    <button
                      type="button"
                      class="btn-xs btn-ghost"
                      (click)="pdfRotinaId.set(item.rotinaId); pdfNome.set(item.justificativaPdfNome!)"
                    >
                      Visualizar / Baixar PDF
                    </button>
                  </div>
                }
              </div>

              <div class="solicitacao-action">
                @if (item.rotinaId && item.status === 'AGUARDANDO_LIBERACAO') {
                  @if (auth.isGestorDiretoria()) {
                    <button type="button" class="btn-warning" (click)="liberarAtraso(item)">
                      Liberar Envio com Atraso
                    </button>
                  } @else {
                    <small class="muted">Aprovação exclusiva do Diretor de Ensino</small>
                  }
                }
              </div>
            </article>
          }
        </div>
      }
    }

    <!-- ABA 2: PEDIDOS DE EDIÇÃO PÓS-ENVIO -->
    @if (aba() === 'EDICAO') {
      @if (solicitacoesEdicao().length === 0) {
        <div class="card empty-state-card">
          <p class="muted" style="margin:0;">Nenhuma solicitação ou histórico de edição nesta semana.</p>
        </div>
      } @else {
        <div class="solicitacoes-stack">
          @for (item of solicitacoesEdicao(); track item.usuarioId) {
            <article class="card solicitacao-card">
              <div class="solicitacao-body">
                <div class="solicitacao-title-row">
                  <strong>{{ item.responsavel }}</strong>
                  @if ((item.coordenacaoNome || item.divisao)) {
                    <span class="divisao-badge">{{ (item.coordenacaoNome || item.divisao) }}</span>
                  }
                  <span class="status-badge" [attr.data-status]="item.status">
                    {{ labelStatus(item.status) }}
                  </span>
                  @if (item.editada) {
                    <span class="edited-badge">Editada · v{{ item.versaoAtual || 2 }}</span>
                  }
                  @if (item.statusEdicao === 'AGUARDANDO_APROVACAO') {
                    <span class="status-badge" data-status="AGUARDANDO_LIBERACAO">Aguardando Aprovação de Edição</span>
                  } @else if (item.statusEdicao === 'LIBERADA') {
                    <span class="status-badge" data-status="LIBERADO_ATRASO">Edição Liberada</span>
                  }
                </div>

                <p class="muted" style="margin:0.25rem 0 0;font-size:0.82rem;">
                  {{ item.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor' }} · Semana de {{ formatarDataBr(semana()) }}
                  @if (item.ultimaEdicaoEm) { · Última edição em {{ item.ultimaEdicaoEm | date:'dd/MM/yyyy HH:mm' }} }
                </p>

                @if (item.motivoSolicitacaoEdicao) {
                  <blockquote class="justificativa-quote" style="border-left-color:var(--primary);background:var(--primary-soft);">
                    <strong>Motivo da edição:</strong> “{{ item.motivoSolicitacaoEdicao }}”
                  </blockquote>
                }
              </div>

              <div class="solicitacao-action actions-col">
                @if (item.rotinaId && item.statusEdicao === 'AGUARDANDO_APROVACAO') {
                  @if (auth.isGestorDiretoria()) {
                    <button type="button" class="btn-success" (click)="aprovarEdicao(item)">
                      Aprovar Edição
                    </button>
                    <button type="button" class="btn-warning" (click)="recusarEdicao(item)">
                      Recusar
                    </button>
                  } @else {
                    <small class="muted">Aprovação exclusiva do Diretor de Ensino</small>
                  }
                }
                @if (item.rotinaId && item.editada) {
                  <button type="button" class="btn-ghost" (click)="abrirHistorico(item)">
                    Histórico de Versões
                  </button>
                }
              </div>
            </article>
          }
        </div>
      }
    }

    <app-pdf-preview-modal
      [rotinaId]="pdfRotinaId()"
      [nomeArquivo]="pdfNome()"
      (fechar)="pdfRotinaId.set(null)"
    />

    <app-rotina-historico-modal
      [rotinaId]="historicoRotinaId()"
      [titulo]="historicoTitulo()"
      (fechar)="historicoRotinaId.set(null)"
    />
  `
})
export class SolicitacoesComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private prefs = inject(AppPreferencesService);
  auth = inject(AuthService);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;
  semana = this.prefs.semana;
  aba = signal<'ATRASO' | 'EDICAO'>('ATRASO');
  entregas = signal<ResumoEntregaSemanal[]>([]);
  filtroCoord = signal<string>('TODAS');

  coordenacoes = computed(() => {
    const s = new Set<string>();
    for (const e of this.entregas()) {
      const n = e.coordenacaoNome || e.divisao;
      if (n) s.add(n);
    }
    return [...s].sort();
  });

  entregasFiltradasCoord = computed(() => {
    const c = this.filtroCoord();
    if (c === 'TODAS') return this.entregas();
    return this.entregas().filter((e) => (e.coordenacaoNome || e.divisao) === c);
  });

  pdfRotinaId = signal<string | null>(null);
  pdfNome = signal<string | null>(null);
  historicoRotinaId = signal<string | null>(null);
  historicoTitulo = signal<string | null>(null);

  solicitacoesAtraso = computed(() =>
    this.entregasFiltradasCoord().filter(
      (e) =>
        e.status === 'AGUARDANDO_LIBERACAO' ||
        e.status === 'LIBERADO_ATRASO' ||
        (e.status === 'ENTREGUE_FORA_DO_PRAZO' && (!!e.justificativaAtraso || !!e.justificativaPdfNome))
    )
  );

  solicitacoesEdicao = computed(() =>
    this.entregasFiltradasCoord().filter(
      (e) =>
        e.statusEdicao === 'AGUARDANDO_APROVACAO' ||
        e.statusEdicao === 'LIBERADA' ||
        !!e.editada
    )
  );

  pendentesAtrasoCount = computed(() =>
    this.entregas().filter((e) => e.status === 'AGUARDANDO_LIBERACAO').length
  );

  pendentesEdicaoCount = computed(() =>
    this.entregas().filter((e) => e.statusEdicao === 'AGUARDANDO_APROVACAO').length
  );

  ngOnInit(): void {
    this.prefs.sincronizarSemanaInicial().subscribe(() => this.carregar());
  }

  alterarSemana(data: string): void {
    if (!data) return;
    this.prefs.selecionarSemana(data);
    this.carregar();
  }

  navegarSemana(deltaDias: number): void {
    this.prefs.navegarSemana(deltaDias);
    this.carregar();
  }

  carregar(): void {
    this.dashboardService.obterResumoSemanal(this.semana()).subscribe((r) => {
      this.entregas.set(r.entregas);
      this.prefs.aguardandoLiberacaoCount.set((r.aguardandoLiberacao ?? 0) + (r.aguardandoEdicao ?? 0));
      if ((r.aguardandoLiberacao ?? 0) === 0 && (r.aguardandoEdicao ?? 0) > 0) {
        this.aba.set('EDICAO');
      }
    });
  }

  formatarTamanho(bytes?: number | null): string {
    if (!bytes) return 'PDF';
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  liberarAtraso(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.rotinaService.liberarAtraso(item.rotinaId).subscribe({
      next: () => {
        this.toast.success(`Envio liberado para ${item.responsavel}.`);
        this.carregar();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao liberar envio.')
    });
  }

  aprovarEdicao(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.rotinaService.aprovarEdicao(item.rotinaId).subscribe({
      next: () => {
        this.toast.success(`Edição aprovada para ${item.responsavel}. O status original será mantido.`);
        this.carregar();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao aprovar edição.')
    });
  }

  recusarEdicao(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    const motivo = prompt(`Motivo da recusa para ${item.responsavel} (opcional):`) ?? '';
    this.rotinaService.recusarEdicao(item.rotinaId, motivo).subscribe({
      next: () => {
        this.toast.info(`Solicitação de edição de ${item.responsavel} recusada.`);
        this.carregar();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao recusar edição.')
    });
  }

  abrirHistorico(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.historicoTitulo.set(`${item.responsavel} — Semana ${formatarDataBr(this.semana())}`);
    this.historicoRotinaId.set(item.rotinaId);
  }

  labelStatus(status: StatusRotina): string {
    const mapa: Record<StatusRotina, string> = {
      ENTREGUE_NO_PRAZO: 'Entregue no Prazo',
      ENTREGUE_FORA_DO_PRAZO: 'Entregue Fora do Prazo (Com Atraso)',
      ENVIADO_COORDENACAO: 'Na Coordenação',
      AGUARDANDO_LIBERACAO: 'Aguardando Liberação de Atraso',
      LIBERADO_ATRASO: 'Liberado para Envio com Atraso',
      RASCUNHO: 'Pendente',
      PENDENTE: 'Pendente'
    };
    return mapa[status] ?? status;
  }
}
