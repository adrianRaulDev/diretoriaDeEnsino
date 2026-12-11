import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { RotinaHistoricoModalComponent } from '../../shared/rotina-historico-modal.component';
import { ResumoEntregaSemanal, RotinaResponse, StatusRotina } from '../../core/models/api.models';
import { formatarDataBr, obterSegundaFeira, somarDias } from '../../core/utils/date.util';

@Component({
  selector: 'app-relatorios',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RotinaHistoricoModalComponent],
  template: `
    <div class="no-print">
      <div class="page-header">
        <div>
          <span class="eyebrow">DOCUMENTAÇÃO E EXPORTAÇÃO</span>
          <h2>Relatórios</h2>
          <p class="subtitle">Rotinas enviadas na semana de {{ formatarDataBr(semana()) }} a {{ formatarDataBr(somarDias(semana(), 4)) }}</p>
        </div>

        <div class="toolbar">
          <input
            type="date"
            class="date-compact"
            [ngModel]="semana()"
            (ngModelChange)="alterarSemana($event)"
          />
          <button type="button" class="btn-success" (click)="dashboardService.baixarGeral(semana(), 'excel')">
            Excel Consolidado
          </button>
          <button type="button" class="btn-primary" (click)="dashboardService.baixarGeral(semana(), 'pdf')">
            Baixar Relatório Geral (PDF)
          </button>
        </div>
      </div>

      <section class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Semana</th>
                <th>Responsável</th>
                <th>Divisão</th>
                <th>Status</th>
                <th>Envio</th>
                <th style="text-align:right;">Relatório</th>
              </tr>
            </thead>
            <tbody>
              @for (item of entregues(); track item.usuarioId) {
                <tr>
                  <td class="tabular">{{ formatarDataBr(semana()) }}</td>
                  <td><strong>{{ item.responsavel }}</strong></td>
                  <td>
                    @if (item.divisao) {
                      <span class="divisao-badge">{{ item.divisao }}</span>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td>
                    <div class="status-cell-wrap">
                      <span class="status-badge" [attr.data-status]="item.status">
                        {{ labelStatus(item.status) }}
                      </span>
                      @if (item.editada) {
                        <span class="edited-badge">Editada · v{{ item.versaoAtual || 2 }}</span>
                      }
                    </div>
                  </td>
                  <td class="tabular">{{ item.dataEnvio ? (item.dataEnvio | date:'dd/MM/yyyy HH:mm') : '—' }}</td>
                  <td>
                    <div class="actions-col" style="justify-content:flex-end;">
                      @if (item.rotinaId && item.editada) {
                        <button type="button" class="btn-xs btn-ghost" (click)="abrirHistorico(item)">
                          Histórico
                        </button>
                      }
                      @if (item.rotinaId) {
                        <button type="button" class="btn-xs btn-ghost" (click)="visualizar(item.rotinaId)">
                          Pré-visualizar A4
                        </button>
                        <button type="button" class="btn-xs btn-primary" (click)="dashboardService.baixarIndividual(item.rotinaId, 'pdf', item.responsavel)">
                          PDF
                        </button>
                        <button type="button" class="btn-xs btn-success" (click)="dashboardService.baixarIndividual(item.rotinaId, 'excel', item.responsavel)">
                          Excel
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty-cell">Nenhuma rotina entregue nesta semana até o momento.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>

    @if (rotinaSelecionada(); as det) {
      <div class="modal-backdrop" (click)="rotinaSelecionada.set(null)">
        <div class="modal modal-lg print-report-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header no-print">
            <div>
              <span class="eyebrow">VISUALIZAÇÃO A4 PAISAGEM</span>
              <h3>{{ det.responsavelNome }} — Semana {{ formatarDataBr(det.dataInicioSemana) }}</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="rotinaSelecionada.set(null)">Fechar</button>
          </div>

          <div class="print-sheet">
            <div class="print-meta-grid">
              <div><span class="muted">Responsável:</span> <strong>{{ det.responsavelNome }}</strong></div>
              <div><span class="muted">Função:</span> <strong>{{ det.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor' }}</strong></div>
              <div><span class="muted">Semana:</span> <strong>{{ formatarDataBr(det.dataInicioSemana) }} a {{ formatarDataBr(somarDias(det.dataInicioSemana, 4)) }}</strong></div>
              <div><span class="muted">Enviado em:</span> <strong>{{ det.dataEnvio ? (det.dataEnvio | date:'dd/MM/yyyy HH:mm') : '—' }}</strong></div>
              @if (det.editada) {
                <div style="grid-column:1/-1;">
                  <span class="edited-badge">Editada · v{{ det.versaoAtual }}</span>
                </div>
              }
            </div>

            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Dia / Data</th>
                    <th>Turno</th>
                    <th>Ação</th>
                    <th>Local</th>
                    <th>Deslocamento</th>
                    <th>Descrição</th>
                  </tr>
                </thead>
                <tbody>
                  @for (it of det.itens; track it.diaSemana + it.turno) {
                    <tr class="print-avoid-break">
                      <td><strong>{{ it.diaSemana }}</strong> ({{ formatarDataBr(it.dataAtividade) }})</td>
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

          <div class="modal-actions no-print" style="margin-top:1.25rem;justify-content:flex-end;">
            <button type="button" class="btn-success" (click)="dashboardService.baixarIndividual(det.id, 'excel', det.responsavelNome)">
              Baixar Excel
            </button>
            <button type="button" class="btn-primary" (click)="imprimir()">
              Imprimir / Salvar PDF (A4 Paisagem)
            </button>
          </div>
        </div>
      </div>
    }

    <app-rotina-historico-modal
      [rotinaId]="historicoRotinaId()"
      [titulo]="historicoTitulo()"
      (fechar)="historicoRotinaId.set(null)"
    />
  `
})
export class RelatoriosComponent implements OnInit {
  dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private prefs = inject(AppPreferencesService);

  formatarDataBr = formatarDataBr;
  somarDias = somarDias;
  semana = this.prefs.semana;

  entregas = signal<ResumoEntregaSemanal[]>([]);
  rotinaSelecionada = signal<RotinaResponse | null>(null);
  historicoRotinaId = signal<string | null>(null);
  historicoTitulo = signal<string | null>(null);

  entregues = computed(() =>
    this.entregas().filter(
      (e) => e.status === 'ENTREGUE_NO_PRAZO' || e.status === 'ENTREGUE_FORA_DO_PRAZO'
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
    this.dashboardService.obterResumoSemanal(this.semana()).subscribe((r) => this.entregas.set(r.entregas));
  }

  visualizar(rotinaId: string): void {
    this.rotinaService.buscarPorId(rotinaId).subscribe((res) => this.rotinaSelecionada.set(res));
  }

  abrirHistorico(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.historicoTitulo.set(`${item.responsavel} — Semana ${formatarDataBr(this.semana())}`);
    this.historicoRotinaId.set(item.rotinaId);
  }

  imprimir(): void {
    window.print();
  }

  labelStatus(status: StatusRotina): string {
    return status === 'ENTREGUE_FORA_DO_PRAZO'
      ? 'Entregue Fora do Prazo (Com Atraso)'
      : 'Entregue no Prazo';
  }
}
