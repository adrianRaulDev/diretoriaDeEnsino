import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RotinaService } from '../../core/services/rotina.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { RotinaHistoricoModalComponent } from '../../shared/rotina-historico-modal.component';
import { PdfPreviewModalComponent } from '../../shared/pdf-preview-modal.component';
import { ActionMenuComponent, ActionMenuItem } from '../../shared/action-menu.component';
import {
  MeuHistoricoRotinaItem,
  RotinaResponse,
  StatusRotina
} from '../../core/models/api.models';
import { formatarDataBr, somarDias } from '../../core/utils/date.util';

@Component({
  selector: 'app-meu-historico',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DatePipe,
    RouterLink,
    RotinaHistoricoModalComponent,
    PdfPreviewModalComponent,
    ActionMenuComponent
  ],
  template: `
    <div class="no-print">
      <div class="page-header">
        <div>
          <span class="eyebrow">MEU ACOMPANHAMENTO</span>
          <h2>Histórico de Rotinas Enviadas</h2>
          <p class="subtitle">
            Responsável: <strong>{{ auth.user()?.nome }}</strong>
            @if (auth.user()?.funcao) { · {{ auth.user()?.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor' }} }
          </p>
        </div>

        <div class="toolbar">
          <a routerLink="/minha-rotina" class="btn btn-primary">
            <svg viewBox="0 0 24 24" class="ico"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
            Preencher Rotina Semanal
          </a>
        </div>
      </div>

      <!-- 4 KPI Cards (Azul, Verde, Laranja, Amarelo) -->
      <div class="kpi-row-4">
        <div class="kpi-stat kpi-blue" [class.kpi-active]="filtroStatus() === 'TODOS'" (click)="filtroStatus.set('TODOS')">
          <div class="kpi-icon kpi-icon-blue">
            <svg viewBox="0 0 24 24" class="ico"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm4 18H6V4h7v5h5v11z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().total }}</strong>
            <span class="kpi-sub">Rotinas Enviadas</span>
            <small class="kpi-hint">{{ kpis().editadas }} editada(s)</small>
          </div>
        </div>

        <div class="kpi-stat kpi-green" [class.kpi-active]="filtroStatus() === 'ENTREGUE_NO_PRAZO'" (click)="filtroStatus.set('ENTREGUE_NO_PRAZO')">
          <div class="kpi-icon kpi-icon-green">
            <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().noPrazo }}</strong>
            <span class="kpi-sub">Entregues no Prazo</span>
            <small class="kpi-hint">{{ taxaPontualidade() }}% de pontualidade</small>
          </div>
        </div>

        <div class="kpi-stat kpi-orange" [class.kpi-active]="filtroStatus() === 'ENTREGUE_FORA_DO_PRAZO'" (click)="filtroStatus.set('ENTREGUE_FORA_DO_PRAZO')">
          <div class="kpi-icon kpi-icon-orange">
            <svg viewBox="0 0 24 24" class="ico"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().comAtraso }}</strong>
            <span class="kpi-sub">Fora do Prazo (Com Atraso)</span>
            <small class="kpi-hint">Com liberação da Diretoria</small>
          </div>
        </div>

        <div class="kpi-stat kpi-yellow">
          <div class="kpi-icon kpi-icon-yellow">
            <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().visitas }}</strong>
            <span class="kpi-sub">Visitas em Campo</span>
            <small class="kpi-hint">{{ kpis().turnos }} turnos enviados</small>
          </div>
        </div>
      </div>

      <!-- Barra de Filtros -->
      <section class="card">
        <div class="report-filter-bar">
          <div class="field filter-field">
            <label>Ano</label>
            <select [ngModel]="filtroAno()" (ngModelChange)="filtroAno.set($event)">
              <option value="TODOS">Todos os anos</option>
              @for (ano of anosDisponiveis(); track ano) {
                <option [value]="ano">{{ ano }}</option>
              }
            </select>
          </div>

          <div class="field filter-field">
            <label>Status</label>
            <select [ngModel]="filtroStatus()" (ngModelChange)="filtroStatus.set($event)">
              <option value="TODOS">Todos os status</option>
              <option value="ENTREGUE_NO_PRAZO">Entregue no Prazo</option>
              <option value="ENTREGUE_FORA_DO_PRAZO">Fora do Prazo (Com Atraso)</option>
              <option value="ENVIADO_COORDENACAO">Na Coordenação (Editável)</option>
            </select>
          </div>

          <div class="report-toggles">
            <label class="check-row">
              <input
                type="checkbox"
                [ngModel]="apenasEditadas()"
                (ngModelChange)="apenasEditadas.set($event)"
              />
              Somente editadas
            </label>

            <label class="check-row">
              <input
                type="checkbox"
                [ngModel]="incluirHistoricoExport()"
                (ngModelChange)="incluirHistoricoExport.set($event)"
              />
              Incluir histórico de edições no PDF/Excel
            </label>
          </div>
        </div>
      </section>

      <!-- Tabela do Histórico Pessoal -->
      <section class="card">
        <div class="section-header">
          <div>
            <h3>Minhas Rotinas Enviadas ({{ filtradas().length }})</h3>
            <p class="muted table-sub">Consulte entregas anteriores, baixe relatórios em PDF/Excel, visualize versões arquivadas ou solicite edição</p>
          </div>
        </div>

        @if (carregando()) {
          <div class="empty-state-card">
            <p class="muted" style="margin:0;">Carregando histórico de rotinas...</p>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="responsive-cards">
              <thead>
                <tr>
                  <th>Período da Semana</th>
                  <th>Status</th>
                  <th>Data de Envio</th>
                  <th>Visitas</th>
                  <th style="text-align:right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (item of filtradas(); track item.id) {
                  <tr>
                    <td class="card-primary-cell" data-label="Período">
                      <div>
                        <strong class="tabular">{{ formatarDataBr(item.dataInicioSemana) }}</strong>
                        <span class="muted"> a </span>
                        <strong class="tabular">{{ formatarDataBr(somarDias(item.dataInicioSemana, 4)) }}</strong>
                        @if (item.ultimaEdicaoEm) {
                          <br />
                          <small class="muted">Editada em {{ item.ultimaEdicaoEm | date:'dd/MM/yyyy HH:mm' }}</small>
                        }
                      </div>
                    </td>
                    <td data-label="Status">
                      <div class="status-cell-wrap">
                        <span class="status-badge" [attr.data-status]="item.status">
                          {{ labelStatus(item.status) }}
                        </span>
                        @if (item.editada) {
                          <span class="edited-badge">Editada · v{{ item.versaoAtual }}</span>
                        }
                        @if (item.statusEdicao === 'AGUARDANDO_APROVACAO') {
                          <span class="status-badge" data-status="AGUARDANDO_LIBERACAO">Edição solicitada</span>
                        } @else if (item.statusEdicao === 'LIBERADA') {
                          <span class="status-badge" data-status="LIBERADO_ATRASO">Edição aprovada</span>
                        }
                      </div>
                    </td>
                    <td class="tabular" data-label="Data de Envio">{{ item.dataEnvio ? (item.dataEnvio | date:'dd/MM/yyyy HH:mm') : (item.dataEnvioCoordenacao ? (item.dataEnvioCoordenacao | date:'dd/MM/yyyy HH:mm') + ' (coord.)' : '—') }}</td>
                    <td class="tabular" data-label="Visitas">
                      <span><strong>{{ item.totalVisitasCampo }}</strong><small class="muted"> / {{ item.totalTurnos }}t</small></span>
                    </td>
                    <td class="card-actions-cell" data-label="Ações" style="text-align:right;">
                      <app-action-menu
                        [items]="acoesDaRotina(item)"
                        (action)="executarAcao(item, $event)"
                      />
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="empty-cell">
                      Nenhuma rotina enviada encontrada para os filtros selecionados.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    <!-- Modal Pré-visualização A4 Paisagem -->
    @if (rotinaDetalhe(); as det) {
      <div class="modal-backdrop" (click)="rotinaDetalhe.set(null)">
        <div class="modal modal-lg print-report-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header no-print">
            <div>
              <span class="eyebrow">VISUALIZAÇÃO A4 PAISAGEM</span>
              <h3>Semana de {{ formatarDataBr(det.dataInicioSemana) }} a {{ formatarDataBr(somarDias(det.dataInicioSemana, 4)) }}</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="rotinaDetalhe.set(null)">Fechar</button>
          </div>

          <div class="print-sheet">
            <div class="print-meta-grid">
              <div><span class="muted">Responsável:</span> <strong>{{ det.responsavelNome }}</strong></div>
              <div><span class="muted">Função:</span> <strong>{{ det.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor' }}</strong></div>
              <div><span class="muted">Semana:</span> <strong>{{ formatarDataBr(det.dataInicioSemana) }} a {{ formatarDataBr(somarDias(det.dataInicioSemana, 4)) }}</strong></div>
              <div><span class="muted">Enviado em:</span> <strong>{{ det.dataEnvio ? (det.dataEnvio | date:'dd/MM/yyyy HH:mm') : '—' }}</strong></div>
              <div style="grid-column:1/-1;display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;">
                <span class="status-badge" [attr.data-status]="det.status">{{ labelStatus(det.status) }}</span>
                @if (det.editada) {
                  <span class="edited-badge">Editada · v{{ det.versaoAtual }}</span>
                }
              </div>
            </div>

            @if (det.justificativaAtraso) {
              <div class="alert alert-warning">
                <strong>Justificativa de atraso:</strong> {{ det.justificativaAtraso }}
              </div>
            }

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
            <button type="button" class="btn-ghost" (click)="abrirNaTelaRotina(det.dataInicioSemana)">
              Abrir na Tela da Rotina
            </button>
            <button
              type="button"
              class="btn-success"
              (click)="dashboardService.baixarIndividual(det.id, 'excel', det.responsavelNome, incluirHistoricoExport())"
            >
              Baixar Excel
            </button>
            <button
              type="button"
              class="btn-ghost"
              (click)="dashboardService.baixarIndividual(det.id, 'pdf', det.responsavelNome, incluirHistoricoExport())"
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

    <!-- Modal Solicitar Edição Pós-Envio -->
    @if (rotinaParaEdicao(); as alvo) {
      <div class="modal-backdrop no-print" (click)="rotinaParaEdicao.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">EDIÇÃO DE ROTINA ENVIADA</span>
              <h3>Solicitar Edição — Semana {{ formatarDataBr(alvo.dataInicioSemana) }}</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="rotinaParaEdicao.set(null)">Fechar</button>
          </div>
          <p class="muted">
            O pedido será enviado ao Diretor(a) de Ensino. Se aprovado, o status original
            (<strong>{{ labelStatus(alvo.status) }}</strong>) será preservado e a rotina receberá a tag <strong>Editada</strong>.
          </p>

          <div class="field">
            <label>Motivo da edição * (mín. 10 caracteres)</label>
            <textarea
              rows="4"
              [formControl]="motivoEdicaoCtrl"
              placeholder="Descreva o que precisa ser ajustado nesta semana..."
            ></textarea>
          </div>

          <div class="modal-actions" style="justify-content:flex-end;">
            <button type="button" class="btn-ghost" (click)="rotinaParaEdicao.set(null)">Cancelar</button>
            <button
              type="button"
              class="btn-primary"
              [disabled]="motivoEdicaoCtrl.invalid || enviandoSolicitacao()"
              (click)="enviarSolicitacaoEdicao()"
            >
              {{ enviandoSolicitacao() ? 'Enviando...' : 'Enviar Solicitação' }}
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
export class MeuHistoricoComponent implements OnInit {
  private rotinaService = inject(RotinaService);
  dashboardService = inject(DashboardService);
  auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;
  somarDias = somarDias;

  carregando = signal(false);
  itens = signal<MeuHistoricoRotinaItem[]>([]);

  filtroAno = signal<string>('TODOS');
  filtroStatus = signal<string>('TODOS');
  apenasEditadas = signal(false);
  incluirHistoricoExport = signal(true);

  rotinaDetalhe = signal<RotinaResponse | null>(null);
  rotinaParaEdicao = signal<MeuHistoricoRotinaItem | null>(null);
  motivoEdicaoCtrl = new FormControl('', [Validators.required, Validators.minLength(10)]);
  enviandoSolicitacao = signal(false);

  historicoRotinaId = signal<string | null>(null);
  historicoTitulo = signal<string | null>(null);
  pdfAnexoId = signal<string | null>(null);
  pdfAnexoNome = signal<string | null>(null);

  anosDisponiveis = computed(() => {
    const anos = new Set<string>([String(new Date().getFullYear())]);
    for (const it of this.itens()) {
      if (it.dataInicioSemana) {
        anos.add(it.dataInicioSemana.slice(0, 4));
      }
    }
    return [...anos].sort((a, b) => b.localeCompare(a));
  });

  porAno = computed(() => {
    const ano = this.filtroAno();
    if (ano === 'TODOS') return this.itens();
    return this.itens().filter((i) => i.dataInicioSemana.startsWith(ano));
  });

  kpis = computed(() => {
    const lista = this.porAno();
    const noPrazo = lista.filter((i) => i.status === 'ENTREGUE_NO_PRAZO').length;
    const comAtraso = lista.filter((i) => i.status === 'ENTREGUE_FORA_DO_PRAZO').length;
    const editadas = lista.filter((i) => i.editada).length;
    const visitas = lista.reduce((acc, i) => acc + (i.totalVisitasCampo || 0), 0);
    const turnos = lista.reduce((acc, i) => acc + (i.totalTurnos || 0), 0);
    return { total: lista.length, noPrazo, comAtraso, editadas, visitas, turnos };
  });

  taxaPontualidade = computed(() => {
    const k = this.kpis();
    return k.total > 0 ? Math.round((k.noPrazo / k.total) * 100) : 0;
  });

  filtradas = computed(() => {
    const status = this.filtroStatus();
    const soEditadas = this.apenasEditadas();
    return this.porAno().filter((i) => {
      const okStatus = status === 'TODOS' || i.status === status;
      const okEditada = !soEditadas || i.editada;
      return okStatus && okEditada;
    });
  });

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.rotinaService.listarMeuHistorico().subscribe({
      next: (lista) => {
        this.itens.set(lista);
        this.carregando.set(false);
      },
      error: (err) => {
        this.carregando.set(false);
        this.toast.error(err.error?.message || 'Erro ao carregar histórico de rotinas.');
      }
    });
  }

  acoesDaRotina(item: MeuHistoricoRotinaItem): ActionMenuItem[] {
    const lista: ActionMenuItem[] = [
      { id: 'ver-a4', label: 'Pré-visualizar (A4 Paisagem)' },
      { id: 'baixar-pdf', label: 'Baixar PDF Institucional', tone: 'primary' },
      { id: 'baixar-excel', label: 'Baixar Excel (.xlsx)', tone: 'success' }
    ];

    if (item.editada) {
      lista.push({ id: 'versoes', label: `Histórico de Versões (v${item.versaoAtual})`, dividerBefore: true });
    }
    if (item.justificativaPdfNome) {
      lista.push({ id: 'anexo-pdf', label: 'Visualizar Anexo PDF', dividerBefore: !item.editada });
    }

    if (item.status === 'ENVIADO_COORDENACAO') {
      lista.push({ id: 'editar-agora', label: 'Editar Livremente (Bloco Aberto)', tone: 'primary', dividerBefore: true });
    } else if (item.statusEdicao === 'LIBERADA') {
      lista.push({ id: 'editar-agora', label: 'Editar Rotina Agora', tone: 'warning', dividerBefore: true });
    } else if (item.statusEdicao === 'NENHUMA' || item.statusEdicao === 'RECUSADA') {
      lista.push({ id: 'solicitar-edicao', label: 'Solicitar Edição', dividerBefore: true });
    } else if (item.statusEdicao === 'AGUARDANDO_APROVACAO') {
      lista.push({ id: 'aguardando', label: 'Edição aguardando aprovação', disabled: true, dividerBefore: true });
    }

    return lista;
  }

  executarAcao(item: MeuHistoricoRotinaItem, acaoId: string): void {
    const nome = this.auth.user()?.nome || 'minha-rotina';
    switch (acaoId) {
      case 'ver-a4':
        this.visualizarA4(item.id);
        break;
      case 'baixar-pdf':
        this.dashboardService.baixarIndividual(item.id, 'pdf', nome, this.incluirHistoricoExport());
        break;
      case 'baixar-excel':
        this.dashboardService.baixarIndividual(item.id, 'excel', nome, this.incluirHistoricoExport());
        break;
      case 'versoes':
        this.abrirHistoricoVersoes(item);
        break;
      case 'anexo-pdf':
        if (item.justificativaPdfNome) {
          this.pdfAnexoId.set(item.id);
          this.pdfAnexoNome.set(item.justificativaPdfNome);
        }
        break;
      case 'editar-agora':
        this.abrirNaTelaRotina(item.dataInicioSemana);
        break;
      case 'solicitar-edicao':
        this.abrirModalEdicao(item);
        break;
    }
  }

  visualizarA4(rotinaId: string): void {
    this.rotinaService.buscarPorId(rotinaId).subscribe({
      next: (res) => this.rotinaDetalhe.set(res),
      error: () => this.toast.error('Erro ao carregar detalhes da rotina.')
    });
  }

  abrirNaTelaRotina(dataInicioSemana: string): void {
    this.rotinaDetalhe.set(null);
    this.router.navigate(['/minha-rotina'], { queryParams: { semana: dataInicioSemana } });
  }

  abrirModalEdicao(item: MeuHistoricoRotinaItem): void {
    this.motivoEdicaoCtrl.reset('');
    this.rotinaParaEdicao.set(item);
  }

  enviarSolicitacaoEdicao(): void {
    const alvo = this.rotinaParaEdicao();
    if (!alvo || this.motivoEdicaoCtrl.invalid) return;

    this.enviandoSolicitacao.set(true);
    this.rotinaService.solicitarEdicao(alvo.id, this.motivoEdicaoCtrl.value!).subscribe({
      next: () => {
        this.enviandoSolicitacao.set(false);
        this.rotinaParaEdicao.set(null);
        this.toast.success('Solicitação de edição enviada à Diretoria de Ensino.');
        this.carregar();
      },
      error: (err) => {
        this.enviandoSolicitacao.set(false);
        this.toast.error(err.error?.message || 'Erro ao solicitar edição.');
      }
    });
  }

  abrirHistoricoVersoes(item: MeuHistoricoRotinaItem): void {
    this.historicoTitulo.set(`Semana de ${formatarDataBr(item.dataInicioSemana)} · Versão atual v${item.versaoAtual}`);
    this.historicoRotinaId.set(item.id);
  }

  imprimir(): void {
    window.print();
  }

  labelStatus(status: StatusRotina): string {
    if (status === 'ENVIADO_COORDENACAO') return 'Na Coordenação (Editável)';
    if (status === 'ENTREGUE_FORA_DO_PRAZO') return 'Entregue Fora do Prazo (Com Atraso)';
    return 'Entregue no Prazo';
  }
}
