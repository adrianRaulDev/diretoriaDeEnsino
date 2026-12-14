import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ToastService } from '../../core/services/toast.service';
import { FiltroPeriodoRelatorioComponent } from '../../shared/filtro-periodo-relatorio.component';
import { RotinaHistoricoModalComponent } from '../../shared/rotina-historico-modal.component';
import { PdfPreviewModalComponent } from '../../shared/pdf-preview-modal.component';
import { ActionMenuComponent, ActionMenuItem } from '../../shared/action-menu.component';
import {
  FiltroRelatorioPeriodo,
  RelatorioPeriodoResumoResponse,
  RelatorioRotinaItemDto,
  RotinaResponse,
  StatusRotina
} from '../../core/models/api.models';
import { formatarDataBr, somarDias } from '../../core/utils/date.util';

@Component({
  selector: 'app-relatorios',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    FiltroPeriodoRelatorioComponent,
    RotinaHistoricoModalComponent,
    PdfPreviewModalComponent,
    ActionMenuComponent
  ],
  template: `
    <div class="no-print">
      <div class="page-header">
        <div>
          <span class="eyebrow">CENTRAL DE RELATÓRIOS EXECUTIVOS</span>
          <h2>Relatórios e Exportações</h2>
          @if (resumo(); as r) {
            <p class="subtitle">{{ r.periodoDescricao }}</p>
          } @else {
            <p class="subtitle">Filtre por semana, mês, bimestre, trimestre, semestre ou ano letivo</p>
          }
        </div>

        <div class="toolbar">
          <button
            type="button"
            class="btn-success"
            [disabled]="carregando()"
            (click)="dashboardService.baixarPeriodo(filtro(), 'excel')"
          >
            Exportar Excel Multi-Abas
          </button>
          <button
            type="button"
            class="btn-primary"
            [disabled]="carregando()"
            (click)="dashboardService.baixarPeriodo(filtro(), 'pdf')"
          >
            Baixar PDF Institucional
          </button>
        </div>
      </div>

      <!-- Painel de Filtros Avançados (inspirado no Plano de Ação Anual) -->
      <section class="card">
        <div class="report-filters-stack">
          <app-filtro-periodo-relatorio
            [filtro]="filtro()"
            (filtroChange)="atualizarFiltro($event)"
          />

          <div class="report-filter-bar">
            <div class="field filter-field">
              <label>Coordenação</label>
              <select
                [ngModel]="filtro().coordenacaoId"
                (ngModelChange)="atualizarFiltro({ coordenacaoId: $event, divisao: 'TODAS' })"
              >
                <option value="TODAS">Todas as Coordenações</option>
                @for (c of coordenacoesDisponiveis(); track c.id) {
                  <option [value]="c.id">{{ c.nome }}</option>
                }
              </select>
            </div>

            <div class="field filter-field">
              <label>Status da Entrega</label>
              <select
                [ngModel]="filtro().status"
                (ngModelChange)="atualizarFiltro({ status: $event })"
              >
                <option value="">Todos (Entregues)</option>
                <option value="ENTREGUE_NO_PRAZO">Somente No Prazo</option>
                <option value="ENTREGUE_FORA_DO_PRAZO">Somente Com Atraso</option>
              </select>
            </div>

            <div class="report-toggles">
              <label class="check-row">
                <input
                  type="checkbox"
                  [ngModel]="filtro().apenasEditadas"
                  (ngModelChange)="atualizarFiltro({ apenasEditadas: $event })"
                />
                Somente rotinas editadas
              </label>

              <label class="check-row">
                <input
                  type="checkbox"
                  [ngModel]="filtro().incluirHistorico"
                  (ngModelChange)="atualizarSemRecarregar({ incluirHistorico: $event })"
                />
                Incluir histórico de edições no PDF/Excel
              </label>
            </div>
          </div>
        </div>
      </section>

      <!-- 4 KPIs do Recorte -->
      @if (resumo(); as r) {
        <div class="kpi-row-4">
          <div class="kpi-stat kpi-blue">
            <div class="kpi-icon kpi-icon-blue">
              <svg viewBox="0 0 24 24" class="ico"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm4 18H6V4h7v5h5v11z"/></svg>
            </div>
            <div>
              <strong class="kpi-num">{{ r.totalRotinas }}</strong>
              <span class="kpi-sub">Rotinas no Período</span>
              <small class="kpi-hint">{{ r.totalEditadas }} editada(s)</small>
            </div>
          </div>

          <div class="kpi-stat kpi-green">
            <div class="kpi-icon kpi-icon-green">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
            </div>
            <div>
              <strong class="kpi-num">{{ r.entreguesNoPrazo }}</strong>
              <span class="kpi-sub">Entregues no Prazo</span>
              <small class="kpi-hint">{{ taxaPontualidade() }}% de pontualidade</small>
            </div>
          </div>

          <div class="kpi-stat kpi-orange">
            <div class="kpi-icon kpi-icon-orange">
              <svg viewBox="0 0 24 24" class="ico"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>
            </div>
            <div>
              <strong class="kpi-num">{{ r.entreguesForaDoPrazo }}</strong>
              <span class="kpi-sub">Fora do Prazo</span>
              <small class="kpi-hint">Com liberação da Diretoria</small>
            </div>
          </div>

          <div class="kpi-stat kpi-yellow">
            <div class="kpi-icon kpi-icon-yellow">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
            </div>
            <div>
              <strong class="kpi-num">{{ r.totalVisitasCampo }}</strong>
              <span class="kpi-sub">Visitas em Campo</span>
              <small class="kpi-hint">{{ r.totalTurnos }} turnos registrados</small>
            </div>
          </div>
        </div>

        <!-- Distribuição por Tipo de Ação -->
        @if (r.totalTurnos > 0) {
          <section class="card">
            <h3 style="margin-bottom:0.85rem;">Distribuição de Turnos por Ação no Período</h3>
            <div class="acoes-grid">
              @for (a of acoesResumo(); track a.chave) {
                <div class="acao-box">
                  <div class="freq-school-meta">
                    <span>{{ a.label }}</span>
                    <strong class="tabular">{{ a.total }} ({{ a.pct }}%)</strong>
                  </div>
                  <div class="mini-bar">
                    <div class="mini-bar-fill" [style.width.%]="a.pct"></div>
                  </div>
                </div>
              }
            </div>
          </section>
        }

        <!-- Tabela das Rotinas do Período -->
        <section class="card">
          <div class="section-header">
            <div>
              <h3>Rotinas Incluídas no Relatório ({{ r.rotinas.length }})</h3>
              <p class="muted table-sub">O Excel exportado inclui abas de Resumo Executivo, Rotinas Detalhadas, Visitas por Escola e Histórico de Edições</p>
            </div>
            <input
              type="text"
              placeholder="Filtrar por nome..."
              [ngModel]="buscaNome()"
              (ngModelChange)="buscaNome.set($event)"
            />
          </div>

          <div class="table-wrap">
            <table class="responsive-cards">
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Responsável</th>
                  <th>Coordenação</th>
                  <th>Status</th>
                  <th>Visitas</th>
                  <th>Envio</th>
                  <th style="text-align:right;">Exportar</th>
                </tr>
              </thead>
              <tbody>
                @for (item of rotinasFiltradas(); track item.rotinaId) {
                  <tr>
                    <td class="tabular" data-label="Semana">{{ formatarDataBr(item.dataInicioSemana) }}</td>
                    <td class="card-primary-cell" data-label="Responsável"><strong>{{ item.responsavel }}</strong></td>
                    <td data-label="Coordenação">
                      @if ((item.coordenacaoNome || item.divisao)) {
                        <span class="divisao-badge">{{ (item.coordenacaoNome || item.divisao) }}</span>
                      } @else {
                        <span class="muted">—</span>
                      }
                    </td>
                    <td data-label="Status">
                      <div class="status-cell-wrap">
                        <span class="status-badge" [attr.data-status]="item.status">
                          {{ labelStatus(item.status) }}
                        </span>
                        @if (item.editada) {
                          <span class="edited-badge">Editada · v{{ item.versaoAtual }}</span>
                        }
                      </div>
                    </td>
                    <td class="tabular" data-label="Visitas"><strong>{{ item.totalVisitasCampo }}</strong></td>
                    <td class="tabular" data-label="Envio">{{ item.dataEnvio ? (item.dataEnvio | date:'dd/MM/yyyy HH:mm') : '—' }}</td>
                    <td class="card-actions-cell" data-label="Exportar" style="text-align:right;">
                      <app-action-menu
                        [items]="acoesDaLinha(item)"
                        (action)="executarAcaoLinha(item, $event)"
                      />
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="empty-cell">Nenhuma rotina entregue encontrada para os filtros selecionados.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>

    <!-- Modal Pré-visualização A4 Paisagem -->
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
            <button
              type="button"
              class="btn-success"
              (click)="dashboardService.baixarIndividual(det.id, 'excel', det.responsavelNome, filtro().incluirHistorico)"
            >
              Baixar Excel
            </button>
            <button
              type="button"
              class="btn-ghost"
              (click)="dashboardService.baixarIndividual(det.id, 'pdf', det.responsavelNome, filtro().incluirHistorico)"
            >
              Baixar PDF Institucional
            </button>
            <button type="button" class="btn-primary" (click)="imprimir()">
              Imprimir (A4 Paisagem)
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

    <app-pdf-preview-modal
      [rotinaId]="pdfAnexoId()"
      [nomeArquivo]="pdfAnexoNome()"
      (fechar)="pdfAnexoId.set(null)"
    />
  `
})
export class RelatoriosComponent implements OnInit {
  dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private prefs = inject(AppPreferencesService);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;
  somarDias = somarDias;

  filtro = signal<FiltroRelatorioPeriodo>({
    tipoPeriodo: 'MENSAL',
    ano: new Date().getFullYear(),
    numeroPeriodo: new Date().getMonth() + 1,
    dataInicio: this.prefs.semana(),
    dataFim: somarDias(this.prefs.semana(), 4),
    coordenacaoId: 'TODAS',
    divisao: 'TODAS',
    status: '',
    apenasEditadas: false,
    incluirHistorico: true
  });

  carregando = signal(false);
  resumo = signal<RelatorioPeriodoResumoResponse | null>(null);
  buscaNome = signal('');

  rotinaSelecionada = signal<RotinaResponse | null>(null);
  historicoRotinaId = signal<string | null>(null);
  historicoTitulo = signal<string | null>(null);
  pdfAnexoId = signal<string | null>(null);
  pdfAnexoNome = signal<string | null>(null);

  coordenacoesDisponiveis = computed(() => this.resumo()?.coordenacoesDisponiveis ?? []);

  taxaPontualidade = computed(() => {
    const r = this.resumo();
    if (!r || r.totalRotinas === 0) return 0;
    return Math.round((r.entreguesNoPrazo / r.totalRotinas) * 100);
  });

  acoesResumo = computed(() => {
    const r = this.resumo();
    if (!r || r.totalTurnos === 0) return [];
    const labels: Record<string, string> = {
      ACOMPANHAMENTO: 'Acompanhamento',
      FORMACAO: 'Formação',
      PLANEJAMENTO: 'Planejamento',
      REUNIAO: 'Reunião'
    };
    return Object.entries(labels).map(([chave, label]) => {
      const total = r.porAcao?.[chave] ?? 0;
      const pct = Math.round((total / r.totalTurnos) * 100);
      return { chave, label, total, pct };
    });
  });

  rotinasFiltradas = computed(() => {
    const lista = this.resumo()?.rotinas ?? [];
    const termo = this.buscaNome().trim().toLowerCase();
    if (!termo) return lista;
    return lista.filter((r) => r.responsavel.toLowerCase().includes(termo));
  });

  ngOnInit(): void {
    this.carregar();
  }

  atualizarFiltro(patch: Partial<FiltroRelatorioPeriodo>): void {
    this.filtro.update((atual) => ({ ...atual, ...patch }));
    this.carregar();
  }

  atualizarSemRecarregar(patch: Partial<FiltroRelatorioPeriodo>): void {
    this.filtro.update((atual) => ({ ...atual, ...patch }));
  }

  carregar(): void {
    this.carregando.set(true);
    this.dashboardService.obterResumoPeriodoRelatorio(this.filtro()).subscribe({
      next: (res) => {
        this.resumo.set(res);
        this.carregando.set(false);
      },
      error: (err) => {
        this.carregando.set(false);
        this.toast.error(err.error?.message || 'Erro ao carregar resumo do período.');
      }
    });
  }

  acoesDaLinha(item: RelatorioRotinaItemDto): ActionMenuItem[] {
    const lista: ActionMenuItem[] = [
      { id: 'ver-a4', label: 'Pré-visualizar (A4 Paisagem)' },
      { id: 'baixar-pdf', label: 'Baixar PDF Institucional', tone: 'primary' },
      { id: 'baixar-excel', label: 'Baixar Excel (.xlsx)', tone: 'success' }
    ];
    if (item.editada) {
      lista.push({ id: 'historico', label: `Histórico de Versões (v${item.versaoAtual})`, dividerBefore: true });
    }
    if (item.possuiPdfJustificativa) {
      lista.push({ id: 'anexo-pdf', label: 'Visualizar Anexo PDF', dividerBefore: !item.editada });
    }
    return lista;
  }

  executarAcaoLinha(item: RelatorioRotinaItemDto, acaoId: string): void {
    switch (acaoId) {
      case 'ver-a4':
        this.visualizar(item.rotinaId);
        break;
      case 'baixar-pdf':
        this.dashboardService.baixarIndividual(item.rotinaId, 'pdf', item.responsavel, this.filtro().incluirHistorico);
        break;
      case 'baixar-excel':
        this.dashboardService.baixarIndividual(item.rotinaId, 'excel', item.responsavel, this.filtro().incluirHistorico);
        break;
      case 'historico':
        this.abrirHistorico(item);
        break;
      case 'anexo-pdf':
        this.pdfAnexoId.set(item.rotinaId);
        this.pdfAnexoNome.set(item.justificativaPdfNome || 'justificativa.pdf');
        break;
    }
  }

  visualizar(rotinaId: string): void {
    this.rotinaService.buscarPorId(rotinaId).subscribe((res) => this.rotinaSelecionada.set(res));
  }

  abrirHistorico(item: RelatorioRotinaItemDto): void {
    this.historicoTitulo.set(`${item.responsavel} — Semana ${formatarDataBr(item.dataInicioSemana)}`);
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
