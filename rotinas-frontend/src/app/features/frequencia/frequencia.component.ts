import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ResumoEntregaSemanal, VisitasEscolaMes } from '../../core/models/api.models';

interface GrupoSupervisorVisitas {
  supervisor: string;
  funcao: string;
  divisao: string | null;
  totalVisitas: number;
  escolas: { escola: string; visitas: number }[];
}

@Component({
  selector: 'app-frequencia',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">ACOMPANHAMENTO MENSAL</span>
        <h2>Frequência de Visitas às Escolas</h2>
        <p class="subtitle">
          Contagem de turnos com deslocamento "APLICA" · meta de <strong>{{ prefs.visitGoal() }} visitas/escola</strong> no mês
        </p>
      </div>

      <div class="toolbar">
        <select
          class="select-divisao"
          [ngModel]="filtroDivisao()"
          (ngModelChange)="filtroDivisao.set($event)"
          aria-label="Filtrar por coordenação"
        >
          <option value="TODAS">Todas as Coordenações</option>
          @for (d of divisoesDisponiveis(); track d) {
            <option [value]="d">{{ d }}</option>
          }
        </select>

        <input
          type="month"
          [ngModel]="mesAno()"
          (ngModelChange)="alterarMesAno($event)"
          aria-label="Mês das visitas"
        />

        <input
          type="text"
          placeholder="Buscar supervisor ou escola..."
          [ngModel]="busca()"
          (ngModelChange)="busca.set($event)"
        />
      </div>
    </div>

    @if (gruposFiltrados().length === 0) {
      <div class="card empty-state-card">
        <p class="muted" style="margin:0;">Nenhum vínculo de escola encontrado para o filtro selecionado.</p>
      </div>
    } @else {
      <div class="freq-grid">
        @for (g of gruposFiltrados(); track g.supervisor) {
          <article class="card freq-card">
            <div class="freq-card-head">
              <div>
                <h3>{{ g.supervisor }}</h3>
                <p class="muted" style="margin:0.2rem 0 0;font-size:0.8rem;">
                  {{ g.funcao }} · <strong>{{ g.totalVisitas }}</strong> visita(s) no mês
                </p>
              </div>
              @if (g.divisao) {
                <span class="divisao-badge">{{ g.divisao }}</span>
              }
            </div>

            <div class="freq-schools">
              @for (e of g.escolas; track e.escola) {
                <div class="freq-school-row">
                  <div class="freq-school-meta">
                    <span>{{ e.escola }}</span>
                    <strong
                      class="tabular"
                      [class.goal-ok]="e.visitas >= prefs.visitGoal()"
                      [class.goal-mid]="e.visitas > 0 && e.visitas < prefs.visitGoal()"
                      [class.goal-zero]="e.visitas === 0"
                    >
                      {{ e.visitas }}/{{ prefs.visitGoal() }}
                    </strong>
                  </div>
                  <div class="mini-bar">
                    <div
                      class="mini-bar-fill"
                      [class.goal-ok-bar]="e.visitas >= prefs.visitGoal()"
                      [class.goal-mid-bar]="e.visitas > 0 && e.visitas < prefs.visitGoal()"
                      [class.zero]="e.visitas === 0"
                      [style.width.%]="progresso(e.visitas)"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </article>
        }
      </div>
    }
  `
})
export class FrequenciaComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  prefs = inject(AppPreferencesService);

  mesAno = signal(this.mesAtualIso());
  filtroDivisao = signal('TODAS');
  busca = signal('');

  visitas = signal<VisitasEscolaMes[]>([]);
  equipe = signal<ResumoEntregaSemanal[]>([]);

  divisoesDisponiveis = computed(() => {
    const set = new Set<string>();
    for (const u of this.equipe()) {
      const nomeCoord = (u.coordenacaoNome || u.divisao || '').trim();
      if (nomeCoord) set.add(nomeCoord);
    }
    return [...set].sort();
  });

  gruposFiltrados = computed<GrupoSupervisorVisitas[]>(() => {
    const mapEquipe = new Map<string, ResumoEntregaSemanal>();
    for (const u of this.equipe()) {
      mapEquipe.set(u.responsavel, u);
    }

    const agrupado = new Map<string, GrupoSupervisorVisitas>();
    for (const v of this.visitas()) {
      const info = mapEquipe.get(v.supervisor);
      let g = agrupado.get(v.supervisor);
      if (!g) {
        g = {
          supervisor: v.supervisor,
          funcao: info?.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor',
          divisao: info?.coordenacaoNome ?? info?.divisao ?? v.coordenacaoNome ?? null,
          totalVisitas: 0,
          escolas: []
        };
        agrupado.set(v.supervisor, g);
      }
      g.totalVisitas += v.totalVisitas;
      g.escolas.push({ escola: v.escola, visitas: v.totalVisitas });
    }

    const div = this.filtroDivisao();
    const termo = this.busca().trim().toLowerCase();

    return [...agrupado.values()]
      .filter((g) => {
        const okDiv = div === 'TODAS' || g.divisao === div;
        const okBusca =
          !termo ||
          g.supervisor.toLowerCase().includes(termo) ||
          g.escolas.some((e) => e.escola.toLowerCase().includes(termo));
        return okDiv && okBusca;
      })
      .sort((a, b) => a.supervisor.localeCompare(b.supervisor));
  });

  ngOnInit(): void {
    this.carregar();
    this.dashboardService.obterResumoSemanal(this.prefs.semana()).subscribe({
      next: (r) => this.equipe.set(r.entregas),
      error: () => {}
    });
  }

  alterarMesAno(valor: string): void {
    if (!valor || !valor.includes('-')) return;
    this.mesAno.set(valor);
    this.carregar();
  }

  carregar(): void {
    const [anoStr, mesStr] = this.mesAno().split('-');
    this.dashboardService
      .obterVisitasMensais(Number(mesStr), Number(anoStr))
      .subscribe((res) => this.visitas.set(res));
  }

  progresso(visitas: number): number {
    if (visitas <= 0) return 3;
    return Math.min(100, Math.round((visitas / this.prefs.visitGoal()) * 100));
  }

  private mesAtualIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
}
