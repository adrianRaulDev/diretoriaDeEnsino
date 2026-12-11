import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
import { ToastService } from '../../core/services/toast.service';
import {
  DashboardSemanalResponse,
  RotinaResponse,
  StatusRotina,
  VisitasEscolaMes
} from '../../core/models/api.models';
import { formatarDataBr, obterSegundaFeira } from '../../core/utils/date.util';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h2>Dashboard de Entregas</h2>
        <p class="muted">Semana iniciada em {{ formatarDataBr(semanaSelecionada()) }}</p>
      </div>

      <div class="toolbar">
        <label class="inline-label">
          <span>Semana:</span>
          <input
            type="date"
            [ngModel]="semanaSelecionada()"
            (ngModelChange)="alterarSemana($event)"
          />
        </label>
        <button class="btn-ghost" (click)="abrirConfigPrazo()">
          ⏱ Configurar Prazo
        </button>
        <button class="btn-primary" (click)="dashboardService.baixarGeral(semanaSelecionada(), 'pdf')">
          PDF Geral
        </button>
        <button class="btn-success" (click)="dashboardService.baixarGeral(semanaSelecionada(), 'excel')">
          Excel Geral
        </button>
      </div>
    </div>

    <!-- Bento Grid com SVG Progress Ring (inspirado no VOLT.FIT) -->
    @if (resumo(); as r) {
      <div class="bento-hero">
        <div class="card ring-card">
          <div class="ring-wrap">
            <svg viewBox="0 0 120 120" class="progress-ring">
              <circle cx="60" cy="60" r="50" class="ring-track" />
              <circle
                cx="60"
                cy="60"
                r="50"
                class="ring-fill"
                [attr.stroke-dasharray]="circumference"
                [attr.stroke-dashoffset]="ringOffset()"
              />
            </svg>
            <div class="ring-center">
              <strong>{{ taxaEntrega() }}%</strong>
              <small>Entregues</small>
            </div>
          </div>
          <div class="ring-meta">
            <h3>Adesão Semanal</h3>
            <p class="muted">
              {{ r.entreguesNoPrazo + r.entreguesForaDoPrazo }} de {{ r.totalSupervisores }}
              supervisores/coordenadores entregaram nesta semana.
            </p>
            <div class="legend-row">
              <span class="leg"><i class="dot-green"></i> {{ r.entreguesNoPrazo }} no prazo</span>
              <span class="leg"><i class="dot-red"></i> {{ r.entreguesForaDoPrazo }} atraso</span>
              <span class="leg"><i class="dot-gray"></i> {{ r.pendentes }} pendentes</span>
            </div>
          </div>
        </div>

        <div class="kpi-grid-bento">
          <div class="kpi-card kpi-green" (click)="filtroStatus.set('ENTREGUE_NO_PRAZO')">
            <span class="kpi-label">Entregues no Prazo</span>
            <strong class="kpi-value">{{ r.entreguesNoPrazo }}</strong>
          </div>
          <div class="kpi-card kpi-red" (click)="filtroStatus.set('ENTREGUE_FORA_DO_PRAZO')">
            <span class="kpi-label">Fora do Prazo</span>
            <strong class="kpi-value">{{ r.entreguesForaDoPrazo }}</strong>
          </div>
          <div class="kpi-card kpi-amber" (click)="filtroStatus.set('AGUARDANDO_LIBERACAO')">
            <span class="kpi-label">Aguardando Liberação</span>
            <strong class="kpi-value">{{ r.aguardandoLiberacao }}</strong>
          </div>
          <div class="kpi-card kpi-gray" (click)="filtroStatus.set('PENDENTE')">
            <span class="kpi-label">Restam Entregar</span>
            <strong class="kpi-value">{{ r.pendentes }}</strong>
          </div>
        </div>
      </div>
    }

    <section class="card">
      <div class="section-header">
        <div>
          <h3>Rotinas da Semana</h3>
          <div class="filter-pills">
            @for (op of statusFiltros; track op.valor) {
              <button
                type="button"
                class="pill"
                [class.active]="filtroStatus() === op.valor"
                (click)="filtroStatus.set(op.valor)"
              >
                {{ op.label }}
              </button>
            }
          </div>
        </div>

        <div class="filters">
          <input
            type="text"
            placeholder="Buscar responsável..."
            [ngModel]="buscaResponsavel()"
            (ngModelChange)="buscaResponsavel.set($event)"
          />
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Responsável</th>
              <th>Função</th>
              <th>Status</th>
              <th>Data Envio</th>
              <th>Justificativa</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            @for (item of entregasFiltradas(); track item.usuarioId) {
              <tr>
                <td><strong>{{ item.responsavel }}</strong></td>
                <td>{{ item.funcao || '-' }}</td>
                <td>
                  <span class="status-badge" [attr.data-status]="item.status">
                    {{ labelStatus(item.status) }}
                  </span>
                </td>
                <td>{{ item.dataEnvio ? (item.dataEnvio | date:'dd/MM/yyyy HH:mm') : '-' }}</td>
                <td class="justificativa-col">{{ item.justificativaAtraso || '-' }}</td>
                <td class="actions-col">
                  @if (item.rotinaId) {
                    <button class="btn-xs btn-ghost" (click)="verDetalhes(item.rotinaId)">Ver</button>
                  }
                  @if (item.rotinaId && (item.status === 'ENTREGUE_NO_PRAZO' || item.status === 'ENTREGUE_FORA_DO_PRAZO')) {
                    <button class="btn-xs btn-primary" (click)="dashboardService.baixarIndividual(item.rotinaId, 'pdf', item.responsavel)">
                      PDF
                    </button>
                    <button class="btn-xs btn-success" (click)="dashboardService.baixarIndividual(item.rotinaId, 'excel', item.responsavel)">
                      Excel
                    </button>
                  }
                  @if (item.rotinaId && (item.status === 'AGUARDANDO_LIBERACAO' || item.status === 'RASCUNHO')) {
                    <button class="btn-xs btn-warning" (click)="liberarAtraso(item.rotinaId)">
                      Liberar Atraso
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="empty-cell">Nenhum registro encontrado para os filtros aplicados.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <div class="section-header">
        <div>
          <h3>Visitas Mensais às Escolas Vinculadas</h3>
          <p class="muted" style="margin:0.2rem 0 0;font-size:0.84rem;">
            Acompanhamento de cobertura mensal por escola destinada
          </p>
        </div>
        <div class="filters">
          <input
            type="text"
            placeholder="Filtrar supervisor ou escola..."
            [ngModel]="filtroVisitas()"
            (ngModelChange)="filtroVisitas.set($event)"
          />
          <select [ngModel]="mesSelecionado()" (ngModelChange)="alterarMes($event)">
            @for (m of meses; track m.valor) {
              <option [ngValue]="m.valor">{{ m.nome }}</option>
            }
          </select>
          <input
            type="number"
            class="year-input"
            [ngModel]="anoSelecionado()"
            (ngModelChange)="alterarAno($event)"
          />
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Supervisor / Coordenador</th>
              <th>Escola Destinada</th>
              <th style="width: 220px;">Frequência no Mês</th>
              <th style="width: 90px;">Visitas</th>
            </tr>
          </thead>
          <tbody>
            @for (v of visitasFiltradas(); track v.supervisor + v.escola) {
              <tr>
                <td><strong>{{ v.supervisor }}</strong></td>
                <td>{{ v.escola }}</td>
                <td>
                  <div class="mini-bar">
                    <div
                      class="mini-bar-fill"
                      [class.zero]="v.totalVisitas === 0"
                      [style.width.%]="larguraBarraVisita(v.totalVisitas)"
                    ></div>
                  </div>
                </td>
                <td>
                  <strong [class.text-danger]="v.totalVisitas === 0">
                    {{ v.totalVisitas }}
                  </strong>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="empty-cell">Nenhum vínculo de escola cadastrado.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (rotinaDetalhe(); as det) {
      <div class="modal-backdrop" (click)="rotinaDetalhe.set(null)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ det.responsavelNome }} — Semana {{ formatarDataBr(det.dataInicioSemana) }}</h3>
            <button class="btn-ghost" (click)="rotinaDetalhe.set(null)">Fechar</button>
          </div>
          <div class="table-wrap">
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
                @for (it of det.itens; track it.diaSemana + it.turno) {
                  <tr>
                    <td>{{ it.diaSemana }} ({{ formatarDataBr(it.dataAtividade) }})</td>
                    <td>{{ it.turno }}</td>
                    <td>{{ it.acao }}</td>
                    <td>{{ it.localDescricao }}</td>
                    <td>{{ it.deslocamento === 'APLICA' ? 'Aplica' : 'Não se aplica' }}</td>
                    <td>{{ it.descricao }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }

    @if (modalPrazoAberto()) {
      <div class="modal-backdrop" (click)="modalPrazoAberto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Configurar Prazo Semanal de Entrega</h3>
            <button class="btn-ghost" (click)="modalPrazoAberto.set(false)">Fechar</button>
          </div>

          <div class="field">
            <label>Dia limite em relação à semana da rotina</label>
            <select [ngModel]="prazoDiaOffset()" (ngModelChange)="prazoDiaOffset.set(+$event)">
              @for (op of opcoesDiaPrazo; track op.offset) {
                <option [value]="op.offset">{{ op.label }}</option>
              }
            </select>
          </div>

          <div class="field">
            <label>Horário limite</label>
            <input type="time" [ngModel]="prazoHora()" (ngModelChange)="prazoHora.set($event)" />
          </div>

          <label class="check-row">
            <input type="checkbox" [ngModel]="aplicarRascunhos()" (ngModelChange)="aplicarRascunhos.set($event)" />
            Aplicar também aos rascunhos já abertos desta semana em diante
          </label>

          @if (prazoAtualizadoInfo()) {
            <p class="muted" style="margin-top: 0.75rem; font-size: 0.82rem;">{{ prazoAtualizadoInfo() }}</p>
          }

          <div class="modal-actions" style="margin-top: 1rem;">
            <button class="btn-ghost" (click)="modalPrazoAberto.set(false)">Cancelar</button>
            <button class="btn-primary" [disabled]="salvandoPrazo()" (click)="salvarConfigPrazo()">
              {{ salvandoPrazo() ? 'Salvando...' : 'Salvar Prazo' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;
  readonly circumference = 2 * Math.PI * 50;

  statusFiltros = [
    { valor: 'TODOS', label: 'Todos' },
    { valor: 'ENTREGUE_NO_PRAZO', label: 'No Prazo' },
    { valor: 'ENTREGUE_FORA_DO_PRAZO', label: 'Fora do Prazo' },
    { valor: 'AGUARDANDO_LIBERACAO', label: 'Aguardando Liberação' },
    { valor: 'PENDENTE', label: 'Pendentes' }
  ];

  meses = [
    { valor: 1, nome: 'Janeiro' }, { valor: 2, nome: 'Fevereiro' }, { valor: 3, nome: 'Março' },
    { valor: 4, nome: 'Abril' }, { valor: 5, nome: 'Maio' }, { valor: 6, nome: 'Junho' },
    { valor: 7, nome: 'Julho' }, { valor: 8, nome: 'Agosto' }, { valor: 9, nome: 'Setembro' },
    { valor: 10, nome: 'Outubro' }, { valor: 11, nome: 'Novembro' }, { valor: 12, nome: 'Dezembro' }
  ];

  opcoesDiaPrazo = [
    { offset: -3, label: 'Sexta-feira da semana anterior' },
    { offset: -2, label: 'Sábado da semana anterior' },
    { offset: -1, label: 'Domingo da semana anterior' },
    { offset: 0, label: 'Segunda-feira (início da semana)' },
    { offset: 1, label: 'Terça-feira da semana' },
    { offset: 2, label: 'Quarta-feira da semana' },
    { offset: 3, label: 'Quinta-feira da semana' },
    { offset: 4, label: 'Sexta-feira da semana' }
  ];

  semanaSelecionada = signal(obterSegundaFeira());
  mesSelecionado = signal(new Date().getMonth() + 1);
  anoSelecionado = signal(new Date().getFullYear());

  resumo = signal<DashboardSemanalResponse | null>(null);
  visitas = signal<VisitasEscolaMes[]>([]);
  rotinaDetalhe = signal<RotinaResponse | null>(null);

  filtroStatus = signal<string>('TODOS');
  buscaResponsavel = signal<string>('');
  filtroVisitas = signal<string>('');

  modalPrazoAberto = signal(false);
  prazoDiaOffset = signal(0);
  prazoHora = signal('12:00');
  aplicarRascunhos = signal(true);
  prazoAtualizadoInfo = signal<string | null>(null);
  salvandoPrazo = signal(false);

  taxaEntrega = computed(() => {
    const r = this.resumo();
    if (!r || r.totalSupervisores === 0) return 0;
    return Math.round(((r.entreguesNoPrazo + r.entreguesForaDoPrazo) / r.totalSupervisores) * 100);
  });

  ringOffset = computed(() => {
    return this.circumference * (1 - this.taxaEntrega() / 100);
  });

  maxVisitas = computed(() => {
    const max = Math.max(...this.visitas().map((v) => v.totalVisitas), 1);
    return max;
  });

  entregasFiltradas = computed(() => {
    const lista = this.resumo()?.entregas ?? [];
    const status = this.filtroStatus();
    const termo = this.buscaResponsavel().trim().toLowerCase();

    return lista.filter((e) => {
      const bateNome = !termo || e.responsavel.toLowerCase().includes(termo);
      const bateStatus =
        status === 'TODOS' ||
        (status === 'PENDENTE'
          ? e.status === 'PENDENTE' || e.status === 'RASCUNHO' || e.status === 'LIBERADO_ATRASO'
          : e.status === status);
      return bateNome && bateStatus;
    });
  });

  visitasFiltradas = computed(() => {
    const termo = this.filtroVisitas().trim().toLowerCase();
    return this.visitas().filter(
      (v) =>
        !termo ||
        v.supervisor.toLowerCase().includes(termo) ||
        v.escola.toLowerCase().includes(termo)
    );
  });

  ngOnInit(): void {
    this.carregarResumo();
    this.carregarVisitas();
  }

  larguraBarraVisita(total: number): number {
    if (total === 0) return 4;
    return Math.min(100, Math.round((total / this.maxVisitas()) * 100));
  }

  alterarSemana(data: string): void {
    if (!data) return;
    this.semanaSelecionada.set(obterSegundaFeira(data));
    this.carregarResumo();
  }

  alterarMes(mes: number): void {
    this.mesSelecionado.set(Number(mes));
    this.carregarVisitas();
  }

  alterarAno(ano: number): void {
    if (ano >= 2020 && ano <= 2100) {
      this.anoSelecionado.set(Number(ano));
      this.carregarVisitas();
    }
  }

  carregarResumo(): void {
    this.dashboardService
      .obterResumoSemanal(this.semanaSelecionada())
      .subscribe((res) => this.resumo.set(res));
  }

  carregarVisitas(): void {
    this.dashboardService
      .obterVisitasMensais(this.mesSelecionado(), this.anoSelecionado())
      .subscribe((res) => this.visitas.set(res));
  }

  abrirConfigPrazo(): void {
    this.dashboardService.obterConfiguracaoPrazo().subscribe((cfg) => {
      this.prazoDiaOffset.set(cfg.diaOffset);
      this.prazoHora.set(cfg.horaLimite.slice(0, 5));
      this.aplicarRascunhos.set(true);
      this.prazoAtualizadoInfo.set(
        cfg.atualizadoPorNome ? `Última alteração por ${cfg.atualizadoPorNome}` : null
      );
      this.modalPrazoAberto.set(true);
    });
  }

  salvarConfigPrazo(): void {
    this.salvandoPrazo.set(true);
    this.dashboardService
      .atualizarConfiguracaoPrazo({
        diaOffset: this.prazoDiaOffset(),
        horaLimite: this.prazoHora(),
        aplicarAosRascunhosAbertos: this.aplicarRascunhos()
      })
      .subscribe({
        next: () => {
          this.salvandoPrazo.set(false);
          this.modalPrazoAberto.set(false);
          this.toast.success('Prazo semanal atualizado com sucesso!');
        },
        error: (err) => {
          this.salvandoPrazo.set(false);
          this.toast.error(err.error?.message || 'Erro ao salvar configuração de prazo.');
        }
      });
  }

  liberarAtraso(rotinaId: string): void {
    if (!confirm('Confirmar liberação de envio em atraso para esta rotina?')) return;
    this.rotinaService.liberarAtraso(rotinaId).subscribe({
      next: () => {
        this.toast.success('Envio em atraso liberado e supervisor notificado.');
        this.carregarResumo();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao liberar envio.')
    });
  }

  verDetalhes(rotinaId: string): void {
    this.rotinaService.buscarPorId(rotinaId).subscribe((res) => this.rotinaDetalhe.set(res));
  }

  labelStatus(status: StatusRotina): string {
    const mapa: Record<StatusRotina, string> = {
      ENTREGUE_NO_PRAZO: 'Entregue no Prazo',
      ENTREGUE_FORA_DO_PRAZO: 'Entregue Fora do Prazo',
      AGUARDANDO_LIBERACAO: 'Aguardando Liberação',
      LIBERADO_ATRASO: 'Liberado (Atraso)',
      RASCUNHO: 'Rascunho',
      PENDENTE: 'Pendente'
    };
    return mapa[status] ?? status;
  }
}
