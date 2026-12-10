import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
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
          Semana:
          <input
            type="date"
            [ngModel]="semanaSelecionada()"
            (ngModelChange)="alterarSemana($event)"
          />
        </label>
        <button class="btn-ghost" (click)="abrirConfigPrazo()">
          Configurar Prazo
        </button>
        <button class="btn-primary" (click)="dashboardService.baixarGeral(semanaSelecionada(), 'pdf')">
          Relatório Geral (PDF)
        </button>
        <button class="btn-success" (click)="dashboardService.baixarGeral(semanaSelecionada(), 'excel')">
          Relatório Geral (Excel)
        </button>
      </div>
    </div>

    @if (resumo(); as r) {
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Total Equipe</span>
          <strong class="kpi-value">{{ r.totalSupervisores }}</strong>
        </div>
        <div class="kpi-card kpi-green">
          <span class="kpi-label">Entregues no Prazo</span>
          <strong class="kpi-value">{{ r.entreguesNoPrazo }}</strong>
        </div>
        <div class="kpi-card kpi-red">
          <span class="kpi-label">Fora do Prazo</span>
          <strong class="kpi-value">{{ r.entreguesForaDoPrazo }}</strong>
        </div>
        <div class="kpi-card kpi-amber">
          <span class="kpi-label">Aguardando Liberação</span>
          <strong class="kpi-value">{{ r.aguardandoLiberacao }}</strong>
        </div>
        <div class="kpi-card kpi-gray">
          <span class="kpi-label">Restam Entregar</span>
          <strong class="kpi-value">{{ r.pendentes }}</strong>
        </div>
      </div>

      @if (r.totalSupervisores > 0) {
        <div class="progress-bar-stack" title="Distribuição semanal de entregas">
          <div class="seg-green" [style.width.%]="(r.entreguesNoPrazo / r.totalSupervisores) * 100"></div>
          <div class="seg-red" [style.width.%]="(r.entreguesForaDoPrazo / r.totalSupervisores) * 100"></div>
          <div class="seg-gray" [style.width.%]="(r.pendentes / r.totalSupervisores) * 100"></div>
        </div>
      }
    }

    <section class="card">
      <div class="section-header">
        <h3>Rotinas da Semana</h3>
        <div class="filters">
          <input
            type="text"
            placeholder="Buscar responsável..."
            [ngModel]="buscaResponsavel()"
            (ngModelChange)="buscaResponsavel.set($event)"
          />
          <select [ngModel]="filtroStatus()" (ngModelChange)="filtroStatus.set($event)">
            <option value="TODOS">Todos os status</option>
            <option value="ENTREGUE_NO_PRAZO">No Prazo</option>
            <option value="ENTREGUE_FORA_DO_PRAZO">Fora do Prazo</option>
            <option value="AGUARDANDO_LIBERACAO">Aguardando Liberação</option>
            <option value="LIBERADO_ATRASO">Liberado (Atraso)</option>
            <option value="PENDENTE">Pendentes / Rascunho</option>
          </select>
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
        <h3>Visitas Mensais às Escolas Vinculadas</h3>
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
              <th>Visitas no Mês</th>
            </tr>
          </thead>
          <tbody>
            @for (v of visitasFiltradas(); track v.supervisor + v.escola) {
              <tr>
                <td>{{ v.supervisor }}</td>
                <td>{{ v.escola }}</td>
                <td>
                  <strong [class.text-danger]="v.totalVisitas === 0">
                    {{ v.totalVisitas }}
                  </strong>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="3" class="empty-cell">Nenhum vínculo de escola cadastrado.</td>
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
            <input
              type="time"
              [ngModel]="prazoHora()"
              (ngModelChange)="prazoHora.set($event)"
            />
          </div>

          <label class="check-row">
            <input
              type="checkbox"
              [ngModel]="aplicarRascunhos()"
              (ngModelChange)="aplicarRascunhos.set($event)"
            />
            Aplicar também aos rascunhos já abertos desta semana em diante
          </label>

          @if (prazoAtualizadoInfo()) {
            <p class="muted" style="margin-top: 0.75rem; font-size: 0.82rem;">
              {{ prazoAtualizadoInfo() }}
            </p>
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

  formatarDataBr = formatarDataBr;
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

  entregasFiltradas = computed(() => {
    const lista = this.resumo()?.entregas ?? [];
    const status = this.filtroStatus();
    const termo = this.buscaResponsavel().trim().toLowerCase();

    return lista.filter((e) => {
      const bateNome = !termo || e.responsavel.toLowerCase().includes(termo);
      const bateStatus =
        status === 'TODOS' ||
        (status === 'PENDENTE'
          ? e.status === 'PENDENTE' || e.status === 'RASCUNHO'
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
          alert('Prazo semanal atualizado com sucesso!');
        },
        error: (err) => {
          this.salvandoPrazo.set(false);
          alert(err.error?.message || 'Erro ao salvar configuração de prazo.');
        }
      });
  }

  liberarAtraso(rotinaId: string): void {
    if (!confirm('Confirmar liberação de envio em atraso para esta rotina?')) return;
    this.rotinaService.liberarAtraso(rotinaId).subscribe(() => {
      this.carregarResumo();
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
