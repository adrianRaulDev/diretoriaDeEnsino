import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService } from '../../core/services/dashboard.service';
import { RotinaService } from '../../core/services/rotina.service';
import { CoordenacaoService } from '../../core/services/coordenacao.service';
import { AuthService } from '../../core/services/auth.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ToastService } from '../../core/services/toast.service';
import { RotinaHistoricoModalComponent } from '../../shared/rotina-historico-modal.component';
import { PdfPreviewModalComponent } from '../../shared/pdf-preview-modal.component';
import { ActionMenuComponent, ActionMenuItem } from '../../shared/action-menu.component';
import {
  BlocoCoordenacaoResumo,
  DashboardSemanalResponse,
  ResumoEntregaSemanal,
  RotinaResponse,
  StatusRotina
} from '../../core/models/api.models';
import { formatarDataBr, somarDias } from '../../core/utils/date.util';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    RotinaHistoricoModalComponent,
    PdfPreviewModalComponent,
    ActionMenuComponent
  ],
  template: `
    <div class="no-print">
      <div class="page-header">
        <div>
          <span class="eyebrow">
            {{ auth.isCoordenador() ? 'PAINEL DA COORDENAÇÃO' : 'PAINEL DA DIRETORIA DE ENSINO' }}
          </span>
          <h2>
            @if (auth.isCoordenador()) {
              {{ minhaCoordenacaoBloco()?.coordenacaoNome || auth.user()?.coordenacaoNome || 'Minha Coordenação' }}
            } @else if (blocoSelecionado()) {
              Bloco: {{ blocoSelecionado()!.coordenacaoNome }}
            } @else {
              Entregas da Semana
            }
          </h2>
          <p class="subtitle subtitle-with-tag">
            <span>
              Semana de <strong>{{ formatarDataBr(semanaSelecionada()) }}</strong> a <strong>{{ formatarDataBr(sextaSemana()) }}</strong>
              @if (blocoSelecionado(); as b) {
                @if (b.coordenadorNome) { · Coordenador(a): <strong>{{ b.coordenadorNome }}</strong> }
              }
            </span>
            @if (relacaoSemana(); as rel) {
              <span class="week-tag" [class.week-tag-active]="semanaSelecionada() === prefs.semanaPadrao()">{{ rel }}</span>
            }
            @if (semanaSelecionada() !== prefs.semanaPadrao()) {
              <button type="button" class="btn-link" style="font-size:0.8rem;" (click)="irParaSemanaPadrao()">
                Ir para semana de entrega
              </button>
            }
          </p>
        </div>

        <div class="toolbar">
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
              [ngModel]="semanaSelecionada()"
              (ngModelChange)="alterarSemana($event)"
              title="Selecionar semana"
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

          @if (auth.isGestorDiretoria()) {
            <select
              class="select-divisao"
              [ngModel]="filtroCoordenacaoId()"
              (ngModelChange)="selecionarCoordenacaoFiltro($event)"
              aria-label="Filtrar por coordenação"
            >
              <option value="TODAS">Todas as Coordenações</option>
              @for (b of blocosOrdenados(); track b.coordenacaoId) {
                <option [value]="b.coordenacaoId">
                  {{ b.coordenacaoNome }}{{ (b.aguardandoLiberacao + b.aguardandoEdicao) > 0 ? ' (' + (b.aguardandoLiberacao + b.aguardandoEdicao) + ' demanda' + ((b.aguardandoLiberacao + b.aguardandoEdicao) > 1 ? 's' : '') + ')' : '' }}
                </option>
              }
            </select>

            <button type="button" class="btn-ghost" (click)="abrirConfigPrazo()" title="Configurar prazo oficial semanal">
              <svg viewBox="0 0 24 24" class="ico"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
              Prazo Oficial
            </button>
          }

          @if (auth.isCoordenador()) {
            <button type="button" class="btn-ghost" (click)="abrirConfigPrazoInterno()" title="Configurar prazo interno dos supervisores">
              <svg viewBox="0 0 24 24" class="ico"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
              Prazo Interno
            </button>

            @if (minhaCoordenacaoBloco(); as meuBloco) {
              @if (!meuBloco.blocoEnviado) {
                <button type="button" class="btn-success" (click)="abrirModalEnviarBloco()">
                  Enviar Bloco ao Diretor
                </button>
              }
            }
          }

          <button type="button" class="btn-primary" (click)="modalGeralAberto.set(true)">
            <svg viewBox="0 0 24 24" class="ico"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm4 18H6V4h7v5h5v11z"/></svg>
            Relatório Consolidado
          </button>
        </div>
      </div>

      <!-- CARD DE ENVIO DO BLOCO PARA COORDENADOR -->
      @if (auth.isCoordenador() && minhaCoordenacaoBloco(); as meuBloco) {
        <section class="card coordenador-bloco-banner" [class.bloco-enviado]="meuBloco.blocoEnviado">
          <div class="bloco-banner-info">
            <div class="status-cell-wrap" style="margin-bottom:0.35rem;">
              @if (meuBloco.blocoEnviado) {
                <span class="status-badge" data-status="ENTREGUE_NO_PRAZO">Bloco Enviado à Diretoria</span>
              } @else {
                <span class="status-badge" data-status="AGUARDANDO_LIBERACAO">Bloco Aguardando Envio</span>
              }
              @if (meuBloco.prazoInternoLimite) {
                <span class="divisao-badge">Prazo interno dos supervisores: {{ meuBloco.prazoInternoLimite | date:'dd/MM/yyyy HH:mm' }}</span>
              }
            </div>

            @if (meuBloco.blocoEnviado) {
              <p class="muted" style="margin:0;font-size:0.86rem;">
                Enviado em <strong>{{ meuBloco.dataEnvioBloco | date:'dd/MM/yyyy HH:mm' }}</strong>
                @if (meuBloco.enviadoPorNome) { por <strong>{{ meuBloco.enviadoPorNome }}</strong> }.
                Supervisores pendentes ou que precisarem editar devem solicitar aprovação individual ao Diretor de Ensino.
              </p>
            } @else {
              <p class="muted" style="margin:0;font-size:0.86rem;">
                <strong>{{ meuBloco.enviadasCoordenacao }}</strong> rotina(s) recebida(s) na coordenação ·
                <strong>{{ meuBloco.pendentes }}</strong> ainda pendente(s).
                Você pode enviar o bloco ao Diretor de Ensino mesmo que algum supervisor ainda não tenha concluído a dele.
              </p>
            }
          </div>

          @if (!meuBloco.blocoEnviado) {
            <button type="button" class="btn-success" (click)="abrirModalEnviarBloco()">
              Enviar Bloco da Coordenação
            </button>
          }
        </section>
      }

      <!-- SEÇÃO DE BLOCOS POR COORDENAÇÃO (DIRETOR DE ENSINO / ADMIN) -->
      @if (auth.isGestorDiretoria() && blocosOrdenados().length > 0) {
        <section class="blocos-section">
          <div class="blocos-section-head">
            <div>
              <h3>Blocos por Coordenação ({{ blocosOrdenados().length }})</h3>
              <p class="muted table-sub">Ordenados por prioridade (demandas e pendências primeiro) · clique em um bloco para filtrar</p>
            </div>
            <div class="blocos-head-actions">
              @if (filtroCoordenacaoId() !== 'TODAS') {
                <button type="button" class="btn-xs btn-ghost" (click)="filtroCoordenacaoId.set('TODAS')">
                  Ver Todas as Coordenações
                </button>
              }
              <div class="carousel-controls" [class.hidden-controls]="!temScrollBlocos()">
                <button
                  type="button"
                  class="btn-icon carousel-btn"
                  [disabled]="!podeRolarEsq()"
                  (click)="scrollBlocos(-1)"
                  aria-label="Rolar blocos para a esquerda"
                  title="Blocos anteriores"
                >
                  <svg viewBox="0 0 24 24" class="ico"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
                </button>
                <button
                  type="button"
                  class="btn-icon carousel-btn"
                  [disabled]="!podeRolarDir()"
                  (click)="scrollBlocos(1)"
                  aria-label="Rolar blocos para a direita"
                  title="Próximos blocos"
                >
                  <svg viewBox="0 0 24 24" class="ico"><path d="M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>
                </button>
              </div>
            </div>
          </div>

          <div class="blocos-carousel-shell" [class.fade-left]="podeRolarEsq()" [class.fade-right]="podeRolarDir()">
            <div
              #blocosTrack
              class="blocos-carousel"
              (scroll)="atualizarEstadoScrollBlocos()"
              role="region"
              aria-label="Carrossel de blocos por coordenação"
            >
            @for (b of blocosOrdenados(); track b.coordenacaoId) {
              <article
                class="card bloco-card"
                [attr.data-coord-id]="b.coordenacaoId"
                [class.selected]="filtroCoordenacaoId() === b.coordenacaoId"
                [class.bloco-urgent]="(b.aguardandoLiberacao + b.aguardandoEdicao) > 0"
                [class.bloco-pending]="(b.aguardandoLiberacao + b.aguardandoEdicao) === 0 && !b.blocoEnviado"
                [class.bloco-done]="(b.aguardandoLiberacao + b.aguardandoEdicao) === 0 && b.blocoEnviado && b.pendentes === 0"
                (click)="alternarBloco(b.coordenacaoId)"
              >
                <div class="bloco-card-top">
                  <div>
                    <h4 class="bloco-title">{{ b.coordenacaoNome }}</h4>
                    <small class="muted">
                      Coord.: <strong>{{ b.coordenadorNome || 'Não definido' }}</strong>
                    </small>
                  </div>
                  @if (b.blocoEnviado) {
                    <span class="status-badge" data-status="ENTREGUE_NO_PRAZO">Enviado</span>
                  } @else {
                    <span class="status-badge" data-status="AGUARDANDO_LIBERACAO">Aguardando</span>
                  }
                </div>

                <div class="bloco-progress-wrap">
                  <div class="freq-school-meta" style="font-size:0.78rem;">
                    <span class="muted">Entregas oficiais</span>
                    <strong class="tabular">{{ b.entreguesNoPrazo + b.entreguesForaDoPrazo }}/{{ b.totalMembros }}</strong>
                  </div>
                  <div class="mini-bar">
                    <div class="mini-bar-fill" [style.width.%]="progressoBloco(b)"></div>
                  </div>
                </div>

                <div class="bloco-metrics">
                  <span class="leg"><i class="dot-green"></i> {{ b.entreguesNoPrazo }} prazo</span>
                  <span class="leg"><i class="dot-orange"></i> {{ b.entreguesForaDoPrazo }} atraso</span>
                  @if (b.enviadasCoordenacao > 0) {
                    <span class="leg"><i class="dot-blue"></i> {{ b.enviadasCoordenacao }} na coord.</span>
                  }
                  <span class="leg"><i class="dot-yellow"></i> {{ b.pendentes }} pend.</span>
                </div>

                <div class="bloco-card-footer">
                  @if (b.aguardandoLiberacao + b.aguardandoEdicao > 0) {
                    <span class="demanda-pill">
                      {{ b.aguardandoLiberacao + b.aguardandoEdicao }} demanda(s)
                    </span>
                  } @else if (b.blocoEnviado && b.dataEnvioBloco) {
                    <small class="muted tabular">{{ b.dataEnvioBloco | date:'dd/MM HH:mm' }}</small>
                  } @else {
                    <small class="muted">Bloco ainda não enviado</small>
                  }

                  <div class="actions-col" (click)="$event.stopPropagation()">
                    <button
                      type="button"
                      class="btn-xs btn-ghost"
                      (click)="dashboardService.baixarGeral(semanaSelecionada(), 'pdf', { coordenacaoId: b.coordenacaoId, incluirHistorico: incluirHistoricoRelatorio() })"
                      title="Baixar PDF deste bloco"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      class="btn-xs btn-ghost"
                      (click)="dashboardService.baixarGeral(semanaSelecionada(), 'excel', { coordenacaoId: b.coordenacaoId, incluirHistorico: incluirHistoricoRelatorio() })"
                      title="Baixar Excel deste bloco"
                    >
                      Excel
                    </button>
                  </div>
                </div>
              </article>
            }
            </div>
          </div>
        </section>
      }

      <!-- 4 KPI Cards (Azul, Verde, Laranja, Amarelo) -->
      <div class="kpi-row-4">
        <div class="kpi-stat kpi-blue" [class.kpi-active]="filtroStatus() === 'TODOS'" (click)="filtroStatus.set('TODOS')">
          <div class="kpi-icon kpi-icon-blue">
            <svg viewBox="0 0 24 24" class="ico"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().equipe }}</strong>
            <span class="kpi-sub">Equipe</span>
            @if (kpis().naCoordenacao > 0) {
              <small class="kpi-hint">{{ kpis().naCoordenacao }} pronta(s) na coordenação</small>
            }
          </div>
        </div>

        <div class="kpi-stat kpi-green" [class.kpi-active]="filtroStatus() === 'ENTREGUE_NO_PRAZO'" (click)="filtroStatus.set('ENTREGUE_NO_PRAZO')">
          <div class="kpi-icon kpi-icon-green">
            <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().noPrazo }}</strong>
            <span class="kpi-sub">Entregues no Prazo</span>
          </div>
        </div>

        <div class="kpi-stat kpi-orange" [class.kpi-active]="filtroStatus() === 'ENTREGUE_FORA_DO_PRAZO'" (click)="filtroStatus.set('ENTREGUE_FORA_DO_PRAZO')">
          <div class="kpi-icon kpi-icon-orange">
            <svg viewBox="0 0 24 24" class="ico"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().comAtraso }}</strong>
            <span class="kpi-sub">Fora do Prazo (Com Atraso)</span>
          </div>
        </div>

        <div class="kpi-stat kpi-yellow" [class.kpi-active]="filtroStatus() === 'PENDENTE'" (click)="filtroStatus.set('PENDENTE')">
          <div class="kpi-icon kpi-icon-yellow">
            <svg viewBox="0 0 24 24" class="ico"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
          </div>
          <div>
            <strong class="kpi-num">{{ kpis().pendentes }}</strong>
            <span class="kpi-sub">Restam na Semana</span>
          </div>
        </div>
      </div>

      <!-- Gráficos lado a lado -->
      <div class="charts-grid">
        <section class="card chart-card">
          <div class="chart-card-head">
            <div>
              <h3>Distribuição das entregas</h3>
              <p class="muted chart-sub">Comparativo semanal por situação de entrega</p>
            </div>
            <span class="chart-badge">{{ kpis().equipe }} responsáveis</span>
          </div>

          <div class="bar-chart-wrap">
            <svg viewBox="0 0 560 232" class="bar-chart-svg" role="img" aria-label="Distribuição das entregas">
              @for (tick of yTicks(); track tick.valor) {
                <line x1="42" [attr.y1]="tick.y" x2="540" [attr.y2]="tick.y" class="chart-grid-line" />
                <text x="34" [attr.y]="tick.y + 4" text-anchor="end" class="chart-axis-text">{{ tick.valor }}</text>
              }
              <line x1="42" y1="24" x2="42" y2="192" class="chart-axis-line" />
              <line x1="42" y1="192" x2="540" y2="192" class="chart-axis-line" />

              <rect x="76" [attr.y]="barY(kpis().noPrazo)" width="124" [attr.height]="barH(kpis().noPrazo)" rx="6" fill="#16A34A" class="chart-bar" />
              <text x="138" [attr.y]="barY(kpis().noPrazo) - 7" text-anchor="middle" class="chart-val-text">{{ kpis().noPrazo }}</text>
              <text x="138" y="214" text-anchor="middle" class="chart-axis-text">No Prazo</text>

              <rect x="228" [attr.y]="barY(kpis().comAtraso)" width="124" [attr.height]="barH(kpis().comAtraso)" rx="6" fill="#EA580C" class="chart-bar" />
              <text x="290" [attr.y]="barY(kpis().comAtraso) - 7" text-anchor="middle" class="chart-val-text">{{ kpis().comAtraso }}</text>
              <text x="290" y="214" text-anchor="middle" class="chart-axis-text">Com Atraso</text>

              <rect x="380" [attr.y]="barY(kpis().pendentes)" width="124" [attr.height]="barH(kpis().pendentes)" rx="6" fill="#EAB308" class="chart-bar" />
              <text x="442" [attr.y]="barY(kpis().pendentes) - 7" text-anchor="middle" class="chart-val-text">{{ kpis().pendentes }}</text>
              <text x="442" y="214" text-anchor="middle" class="chart-axis-text">Pendentes</text>
            </svg>
          </div>
        </section>

        <section class="card chart-card">
          <div class="chart-card-head">
            <div>
              <h3>Proporção</h3>
              <p class="muted chart-sub">Taxa geral de conclusão da semana</p>
            </div>
          </div>

          <div class="donut-wrap">
            <div class="donut-box">
              <svg viewBox="0 0 180 180" class="donut-svg" role="img" aria-label="Proporção das entregas">
                <circle cx="90" cy="90" r="62" class="donut-track" />
                @for (seg of donutSegments(); track seg.label) {
                  @if (seg.dash > 0) {
                    <circle
                      cx="90"
                      cy="90"
                      r="62"
                      fill="none"
                      [attr.stroke]="seg.color"
                      stroke-width="22"
                      [attr.stroke-dasharray]="seg.dash + ' ' + donutCirc"
                      [attr.stroke-dashoffset]="seg.offset"
                    />
                  }
                }
              </svg>
              <div class="donut-center">
                <strong>{{ taxaEntrega() }}%</strong>
                <small>Entregues</small>
              </div>
            </div>

            <div class="donut-legend">
              <span class="leg"><i class="dot-green"></i> No Prazo ({{ kpis().noPrazo }})</span>
              <span class="leg"><i class="dot-orange"></i> Com Atraso ({{ kpis().comAtraso }})</span>
              <span class="leg"><i class="dot-yellow"></i> Pendentes ({{ kpis().pendentes }})</span>
            </div>
          </div>
        </section>
      </div>

      <!-- Tabela: Coordenadores e Supervisores -->
      <section class="card">
        <div class="section-header">
          <div>
            <h3>{{ auth.isCoordenador() ? 'Equipe da Minha Coordenação' : 'Coordenadores e Supervisores' }}</h3>
            <p class="muted table-sub">Acompanhamento individual de entregas, status na coordenação, atrasos e edições</p>
          </div>
          <div class="filters">
            <input
              type="text"
              placeholder="Buscar nome..."
              [ngModel]="buscaResponsavel()"
              (ngModelChange)="buscaResponsavel.set($event)"
            />
            <select [ngModel]="filtroStatus()" (ngModelChange)="filtroStatus.set($event)">
              <option value="TODOS">Todos</option>
              <option value="ENTREGUE_NO_PRAZO">No prazo</option>
              <option value="ENTREGUE_FORA_DO_PRAZO">Com atraso</option>
              <option value="ENVIADO_COORDENACAO">Na Coordenação</option>
              <option value="AGUARDANDO_LIBERACAO">Aguardando Liberação</option>
              <option value="PENDENTE">Pendentes</option>
            </select>
          </div>
        </div>

        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Função</th>
                <th>Coordenação</th>
                <th>Status</th>
                <th>Envio</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (item of entregasFiltradas(); track item.usuarioId) {
                <tr>
                  <td class="card-primary-cell" data-label="Nome"><strong>{{ item.responsavel }}</strong></td>
                  <td data-label="Função">{{ labelFuncao(item.funcao) }}</td>
                  <td data-label="Coordenação">
                    @if (item.coordenacaoNome || item.divisao) {
                      <span class="divisao-badge">{{ item.coordenacaoNome || item.divisao }}</span>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td data-label="Status">
                    <div class="status-cell-wrap">
                      <span class="status-badge" [attr.data-status]="item.status">
                        {{ labelStatus(item.status) }}
                      </span>
                      @if (item.atrasoPrazoInterno && item.status === 'ENVIADO_COORDENACAO') {
                        <span class="edited-badge">Após prazo interno</span>
                      }
                      @if (item.editada) {
                        <span class="edited-badge">Editada · v{{ item.versaoAtual || 2 }}</span>
                      }
                      @if (item.statusEdicao === 'AGUARDANDO_APROVACAO') {
                        <span class="status-badge" data-status="AGUARDANDO_LIBERACAO">Edição solicitada</span>
                      }
                    </div>
                  </td>
                  <td class="tabular" data-label="Envio">
                    @if (item.dataEnvio) {
                      {{ item.dataEnvio | date:'dd/MM/yyyy HH:mm' }}
                    } @else if (item.dataEnvioCoordenacao) {
                      <span class="muted">{{ item.dataEnvioCoordenacao | date:'dd/MM/yyyy HH:mm' }} (coord.)</span>
                    } @else {
                      —
                    }
                  </td>
                  <td class="card-actions-cell" data-label="Ações" style="text-align:right;">
                    <app-action-menu
                      [items]="acoesDashboard(item)"
                      [disabled]="acoesDashboard(item).length === 0"
                      (action)="executarAcaoDashboard(item, $event)"
                    />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty-cell">Nenhum responsável encontrado.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- Modal Enviar Bloco da Coordenação ao Diretor -->
    @if (modalEnviarBlocoAberto()) {
      <div class="modal-backdrop no-print" (click)="modalEnviarBlocoAberto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">ENVIO CONSOLIDADO DA COORDENAÇÃO</span>
              <h3>Enviar Bloco ao Diretor de Ensino</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="modalEnviarBlocoAberto.set(false)">Fechar</button>
          </div>

          <p class="muted" style="margin-top:0;">
            Serão enviadas ao Diretor de Ensino a <strong>sua rotina</strong> e todas as rotinas já entregues pelos seus supervisores para a semana de
            <strong>{{ formatarDataBr(semanaSelecionada()) }}</strong>.
          </p>

          <div class="bloco-confirm-box">
            <div><strong>Prontas para enviar neste bloco:</strong> {{ prontasParaEnviarBloco().length }}</div>
            <ul class="bloco-list">
              @for (m of prontasParaEnviarBloco(); track m.usuarioId) {
                <li>✓ {{ m.responsavel }} ({{ labelFuncao(m.funcao) }})</li>
              } @empty {
                <li class="muted">Nenhuma rotina pronta ainda.</li>
              }
            </ul>

            @if (pendentesNoEnvioBloco().length > 0) {
              <div style="margin-top:0.65rem;color:var(--orange-dark);">
                <strong>Ainda pendentes ({{ pendentesNoEnvioBloco().length }}):</strong>
              </div>
              <ul class="bloco-list">
                @for (m of pendentesNoEnvioBloco(); track m.usuarioId) {
                  <li>• {{ m.responsavel }} (precisará solicitar liberação individual ao Diretor)</li>
                }
              </ul>
            }
          </div>

          <div class="field" style="margin-top:0.85rem;">
            <label>Observação do Coordenador (opcional)</label>
            <textarea
              rows="3"
              [ngModel]="observacaoBloco()"
              (ngModelChange)="observacaoBloco.set($event)"
              placeholder="Ex.: Supervisor X em licença médica; demais rotas conferidas..."
            ></textarea>
          </div>

          <div class="modal-actions" style="justify-content:flex-end;">
            <button type="button" class="btn-ghost" (click)="modalEnviarBlocoAberto.set(false)">Cancelar</button>
            <button type="button" class="btn-success" [disabled]="enviandoBloco()" (click)="confirmarEnviarBloco()">
              {{ enviandoBloco() ? 'Enviando Bloco...' : 'Confirmar Envio do Bloco' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal Configurar Prazo Interno (Coordenador) -->
    @if (modalPrazoInternoAberto()) {
      <div class="modal-backdrop no-print" (click)="modalPrazoInternoAberto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">PRAZO DA COORDENAÇÃO</span>
              <h3>Configurar Prazo Interno dos Supervisores</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="modalPrazoInternoAberto.set(false)">Fechar</button>
          </div>

          <p class="muted" style="margin-top:0;font-size:0.85rem;">
            Define até quando os supervisores da sua coordenação devem enviar as rotas para você antes do envio do bloco ao Diretor de Ensino.
          </p>

          <div class="field">
            <label>Dia limite interno em relação à segunda-feira da rotina</label>
            <select [ngModel]="prazoInternoDiaOffset()" (ngModelChange)="prazoInternoDiaOffset.set(+$event)">
              @for (op of opcoesDiaPrazo; track op.offset) {
                <option [value]="op.offset">{{ op.label }}</option>
              }
            </select>
          </div>

          <div class="field">
            <label>Horário limite interno</label>
            <input type="time" [ngModel]="prazoInternoHora()" (ngModelChange)="prazoInternoHora.set($event)" />
          </div>

          <label class="check-row">
            <input type="checkbox" [ngModel]="aplicarRascunhosInterno()" (ngModelChange)="aplicarRascunhosInterno.set($event)" />
            Aplicar aos rascunhos abertos da equipe desta semana em diante
          </label>

          <div class="modal-actions" style="margin-top: 1.25rem;justify-content:flex-end;">
            <button type="button" class="btn-ghost" (click)="modalPrazoInternoAberto.set(false)">Cancelar</button>
            <button type="button" class="btn-primary" [disabled]="salvandoPrazo()" (click)="salvarConfigPrazoInterno()">
              {{ salvandoPrazo() ? 'Salvando...' : 'Salvar Prazo Interno' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal Relatório Individual -->
    @if (rotinaDetalhe(); as det) {
      <div class="modal-backdrop" (click)="rotinaDetalhe.set(null)">
        <div class="modal modal-lg print-report-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header no-print">
            <div>
              <span class="eyebrow">RELATÓRIO INDIVIDUAL</span>
              <h3>{{ det.responsavelNome }} — Semana {{ formatarDataBr(det.dataInicioSemana) }}</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="rotinaDetalhe.set(null)">Fechar</button>
          </div>

          <div class="print-sheet">
            <div class="print-meta-grid">
              <div><span class="muted">Responsável:</span> <strong>{{ det.responsavelNome }}</strong></div>
              <div><span class="muted">Função / Coordenação:</span> <strong>{{ labelFuncao(det.funcao) }} @if (det.coordenacaoNome) { · {{ det.coordenacaoNome }} }</strong></div>
              <div><span class="muted">Semana:</span> <strong>{{ formatarDataBr(det.dataInicioSemana) }} a {{ formatarDataBr(somarDias(det.dataInicioSemana, 4)) }}</strong></div>
              <div><span class="muted">Enviado em:</span> <strong>{{ det.dataEnvio ? (det.dataEnvio | date:'dd/MM/yyyy HH:mm') : (det.dataEnvioCoordenacao ? (det.dataEnvioCoordenacao | date:'dd/MM/yyyy HH:mm') + ' (coord.)' : '—') }}</strong></div>
              <div style="grid-column: 1 / -1;display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">
                <span class="status-badge" [attr.data-status]="det.status">{{ labelStatus(det.status) }}</span>
                @if (det.editada) {
                  <span class="edited-badge">Editada · v{{ det.versaoAtual }}</span>
                }
              </div>
            </div>

            @if (det.justificativaAtraso) {
              <div class="alert alert-warning">
                <strong>Justificativa de atraso:</strong> {{ det.justificativaAtraso }}
                @if (det.justificativaPdfNome) {
                  <div class="no-print" style="margin-top:0.5rem;">
                    <button
                      type="button"
                      class="btn-xs btn-ghost"
                      (click)="pdfRotinaId.set(det.id); pdfNome.set(det.justificativaPdfNome!)"
                    >
                      📄 Visualizar PDF anexado ({{ det.justificativaPdfNome }})
                    </button>
                  </div>
                }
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
                      <td><strong>{{ it.diaSemana }}</strong><br /><small class="muted">{{ formatarDataBr(it.dataAtividade) }}</small></td>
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

          <div class="modal-actions no-print" style="margin-top:1.25rem;justify-content:space-between;flex-wrap:wrap;">
            <label class="check-row">
              <input type="checkbox" [ngModel]="incluirHistoricoRelatorio()" (ngModelChange)="incluirHistoricoRelatorio.set($event)" />
              Incluir histórico de edições no PDF/Excel
            </label>
            <div class="actions-col">
              @if (det.editada) {
                <button type="button" class="btn-ghost" (click)="historicoRotinaId.set(det.id); historicoTitulo.set(det.responsavelNome + ' — Histórico de Versões')">
                  Ver Versões Anteriores
                </button>
              }
              <button type="button" class="btn-success" (click)="dashboardService.baixarIndividual(det.id, 'excel', det.responsavelNome, incluirHistoricoRelatorio())">
                Baixar Excel
              </button>
              <button type="button" class="btn-ghost" (click)="dashboardService.baixarIndividual(det.id, 'pdf', det.responsavelNome, incluirHistoricoRelatorio())">
                Baixar PDF Institucional
              </button>
              <button type="button" class="btn-primary" (click)="imprimir()">
                Imprimir (A4 Paisagem)
              </button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Modal Relatório Geral Consolidado -->
    @if (modalGeralAberto()) {
      <div class="modal-backdrop" (click)="modalGeralAberto.set(false)">
        <div class="modal modal-lg print-report-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header no-print">
            <div>
              <span class="eyebrow">CONSOLIDADO SEMANAL</span>
              <h3>{{ blocoSelecionado() ? 'Relatório do Bloco — ' + blocoSelecionado()?.coordenacaoNome : 'Relatório Geral Consolidado' }}</h3>
              <p class="subtitle">Semana de {{ formatarDataBr(semanaSelecionada()) }} a {{ formatarDataBr(sextaSemana()) }}</p>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="modalGeralAberto.set(false)">Fechar</button>
          </div>

          <div class="print-sheet">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Responsável</th>
                    <th>Função</th>
                    <th>Coordenação</th>
                    <th>Status</th>
                    <th>Enviado em</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of entregasPorCoordenacao(); track item.usuarioId) {
                    <tr class="print-avoid-break">
                      <td><strong>{{ item.responsavel }}</strong></td>
                      <td>{{ labelFuncao(item.funcao) }}</td>
                      <td>{{ item.coordenacaoNome || item.divisao || '—' }}</td>
                      <td>
                        <div class="status-cell-wrap">
                          <span class="status-badge" [attr.data-status]="item.status">{{ labelStatus(item.status) }}</span>
                          @if (item.editada) {
                            <span class="edited-badge">Editada</span>
                          }
                        </div>
                      </td>
                      <td class="tabular">{{ item.dataEnvio ? (item.dataEnvio | date:'dd/MM/yyyy HH:mm') : '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="modal-actions no-print" style="margin-top:1.25rem;justify-content:space-between;flex-wrap:wrap;">
            <label class="check-row">
              <input type="checkbox" [ngModel]="incluirHistoricoRelatorio()" (ngModelChange)="incluirHistoricoRelatorio.set($event)" />
              Incluir histórico de edições no PDF/Excel
            </label>
            <div class="actions-col">
              <button type="button" class="btn-success" (click)="dashboardService.baixarGeral(semanaSelecionada(), 'excel', { coordenacaoId: filtroCoordenacaoId(), incluirHistorico: incluirHistoricoRelatorio() })">
                Exportar Excel Multi-Abas
              </button>
              <button type="button" class="btn-ghost" (click)="dashboardService.baixarGeral(semanaSelecionada(), 'pdf', { coordenacaoId: filtroCoordenacaoId(), incluirHistorico: incluirHistoricoRelatorio() })">
                Baixar PDF Institucional
              </button>
              <button type="button" class="btn-primary" (click)="imprimir()">
                Imprimir (A4 Paisagem)
              </button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Modal Configurar Prazo Oficial (Diretor / Admin) -->
    @if (modalPrazoAberto()) {
      <div class="modal-backdrop no-print" (click)="modalPrazoAberto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">DIRETORIA DE ENSINO</span>
              <h3>Configurar Prazo Oficial Semanal</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="modalPrazoAberto.set(false)">Fechar</button>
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

          <div class="modal-actions" style="margin-top: 1.25rem;justify-content:flex-end;">
            <button type="button" class="btn-ghost" (click)="modalPrazoAberto.set(false)">Cancelar</button>
            <button type="button" class="btn-primary" [disabled]="salvandoPrazo()" (click)="salvarConfigPrazo()">
              {{ salvandoPrazo() ? 'Salvando...' : 'Salvar Prazo' }}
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
      [rotinaId]="pdfRotinaId()"
      [nomeArquivo]="pdfNome()"
      (fechar)="pdfRotinaId.set(null)"
    />
  `
})
export class DashboardComponent implements OnInit {
  dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private coordenacaoService = inject(CoordenacaoService);
  auth = inject(AuthService);
  prefs = inject(AppPreferencesService);
  private toast = inject(ToastService);

  formatarDataBr = formatarDataBr;
  somarDias = somarDias;
  readonly donutCirc = 2 * Math.PI * 62;

  opcoesDiaPrazo = [
    { offset: -5, label: 'Quarta-feira da semana anterior' },
    { offset: -4, label: 'Quinta-feira da semana anterior' },
    { offset: -3, label: 'Sexta-feira da semana anterior' },
    { offset: -2, label: 'Sábado da semana anterior' },
    { offset: -1, label: 'Domingo da semana anterior' },
    { offset: 0, label: 'Segunda-feira (início da semana)' },
    { offset: 1, label: 'Terça-feira da semana' },
    { offset: 2, label: 'Quarta-feira da semana' },
    { offset: 3, label: 'Quinta-feira da semana' },
    { offset: 4, label: 'Sexta-feira da semana' }
  ];

  semanaSelecionada = this.prefs.semana;
  resumo = signal<DashboardSemanalResponse | null>(null);
  rotinaDetalhe = signal<RotinaResponse | null>(null);
  modalGeralAberto = signal(false);
  incluirHistoricoRelatorio = signal(true);

  historicoRotinaId = signal<string | null>(null);
  historicoTitulo = signal<string | null>(null);
  pdfRotinaId = signal<string | null>(null);
  pdfNome = signal<string | null>(null);

  filtroCoordenacaoId = signal<string>('TODAS');
  filtroStatus = signal<string>('TODOS');
  buscaResponsavel = signal<string>('');

  modalPrazoAberto = signal(false);
  prazoDiaOffset = signal(0);
  prazoHora = signal('12:00');
  aplicarRascunhos = signal(true);
  prazoAtualizadoInfo = signal<string | null>(null);
  salvandoPrazo = signal(false);

  modalPrazoInternoAberto = signal(false);
  prazoInternoDiaOffset = signal(-1);
  prazoInternoHora = signal('18:00');
  aplicarRascunhosInterno = signal(true);

  modalEnviarBlocoAberto = signal(false);
  observacaoBloco = signal('');
  enviandoBloco = signal(false);

  @ViewChild('blocosTrack') blocosTrackRef?: ElementRef<HTMLElement>;

  podeRolarEsq = signal(false);
  podeRolarDir = signal(false);
  temScrollBlocos = signal(false);

  sextaSemana = computed(() => somarDias(this.semanaSelecionada(), 4));
  relacaoSemana = computed(() => this.prefs.descreverRelacaoSemana(this.semanaSelecionada()));
  blocos = computed(() => this.resumo()?.blocos ?? []);

  blocosOrdenados = computed<BlocoCoordenacaoResumo[]>(() => {
    const lista = [...this.blocos()];
    return lista.sort((a, b) => {
      const demandasA = (a.aguardandoLiberacao ?? 0) + (a.aguardandoEdicao ?? 0);
      const demandasB = (b.aguardandoLiberacao ?? 0) + (b.aguardandoEdicao ?? 0);

      // 1º: Blocos com demandas pendentes (atraso ou edição) sempre vêm primeiro
      const temDemA = demandasA > 0 ? 1 : 0;
      const temDemB = demandasB > 0 ? 1 : 0;
      if (temDemA !== temDemB) return temDemB - temDemA;
      if (demandasA !== demandasB) return demandasB - demandasA;

      // 2º: Blocos ainda não enviados ao Diretor vêm antes dos já enviados
      if (a.blocoEnviado !== b.blocoEnviado) return a.blocoEnviado ? 1 : -1;

      // 3º: Maior número de pendentes primeiro
      if (a.pendentes !== b.pendentes) return b.pendentes - a.pendentes;

      // 4º: Ordem alfabética como desempate
      return a.coordenacaoNome.localeCompare(b.coordenacaoNome, 'pt-BR');
    });
  });

  minhaCoordenacaoBloco = computed<BlocoCoordenacaoResumo | null>(() => this.blocos()[0] ?? null);

  blocoSelecionado = computed<BlocoCoordenacaoResumo | null>(() => {
    const id = this.filtroCoordenacaoId();
    if (id === 'TODAS') return null;
    return this.blocos().find((b) => b.coordenacaoId === id) ?? null;
  });

  entregasPorCoordenacao = computed(() => {
    const lista = this.resumo()?.entregas ?? [];
    const cid = this.filtroCoordenacaoId();
    if (cid === 'TODAS') return lista;
    return lista.filter((e) => e.coordenacaoId === cid);
  });

  prontasParaEnviarBloco = computed(() => {
    const uid = this.auth.user()?.id;
    return this.entregasPorCoordenacao().filter(
      (e) =>
        e.status === 'ENVIADO_COORDENACAO' ||
        e.status === 'ENTREGUE_NO_PRAZO' ||
        e.status === 'ENTREGUE_FORA_DO_PRAZO' ||
        (e.usuarioId === uid && !!e.rotinaId)
    );
  });

  pendentesNoEnvioBloco = computed(() => {
    const prontos = new Set(this.prontasParaEnviarBloco().map((e) => e.usuarioId));
    return this.entregasPorCoordenacao().filter((e) => !prontos.has(e.usuarioId));
  });

  kpis = computed(() => {
    const lista = this.entregasPorCoordenacao();
    const noPrazo = lista.filter((e) => e.status === 'ENTREGUE_NO_PRAZO').length;
    const comAtraso = lista.filter((e) => e.status === 'ENTREGUE_FORA_DO_PRAZO').length;
    const naCoordenacao = lista.filter((e) => e.status === 'ENVIADO_COORDENACAO').length;
    const pendentes = lista.length - noPrazo - comAtraso;
    return { equipe: lista.length, noPrazo, comAtraso, naCoordenacao, pendentes };
  });

  taxaEntrega = computed(() => {
    const k = this.kpis();
    if (k.equipe === 0) return 0;
    return Math.round(((k.noPrazo + k.comAtraso) / k.equipe) * 100);
  });

  yMax = computed(() => {
    const k = this.kpis();
    return Math.max(4, k.noPrazo, k.comAtraso, k.pendentes);
  });

  yTicks = computed(() => {
    const max = this.yMax();
    const steps = 4;
    const ticks: { valor: number; y: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const valor = Math.round((max / steps) * i);
      const y = 192 - (i / steps) * 156;
      ticks.push({ valor, y });
    }
    return ticks;
  });

  donutSegments = computed(() => {
    const k = this.kpis();
    const total = k.noPrazo + k.comAtraso + k.pendentes;
    if (total === 0) return [];

    const gap = 4;
    const raw = [
      { label: 'No Prazo', value: k.noPrazo, color: '#16A34A' },
      { label: 'Com Atraso', value: k.comAtraso, color: '#EA580C' },
      { label: 'Pendentes', value: k.pendentes, color: '#EAB308' }
    ].filter((s) => s.value > 0);

    let acumulado = 0;
    return raw.map((s) => {
      const fullDash = (s.value / total) * this.donutCirc;
      const dash = raw.length > 1 ? Math.max(2, fullDash - gap) : fullDash;
      const offset = -acumulado;
      acumulado += fullDash;
      return { ...s, dash, offset };
    });
  });

  entregasFiltradas = computed(() => {
    const lista = this.entregasPorCoordenacao();
    const status = this.filtroStatus();
    const termo = this.buscaResponsavel().trim().toLowerCase();

    return lista.filter((e) => {
      const bateNome = !termo || e.responsavel.toLowerCase().includes(termo);
      const bateStatus =
        status === 'TODOS' ||
        (status === 'PENDENTE'
          ? e.status === 'PENDENTE' ||
            e.status === 'RASCUNHO' ||
            e.status === 'ENVIADO_COORDENACAO' ||
            e.status === 'LIBERADO_ATRASO' ||
            e.status === 'AGUARDANDO_LIBERACAO'
          : e.status === status);
      return bateNome && bateStatus;
    });
  });

  ngOnInit(): void {
    this.prefs.sincronizarSemanaInicial().subscribe(() => this.carregarResumo());
  }

  progressoBloco(b: BlocoCoordenacaoResumo): number {
    if (!b.totalMembros) return 0;
    return Math.round(((b.entreguesNoPrazo + b.entreguesForaDoPrazo) / b.totalMembros) * 100);
  }

  @HostListener('window:resize')
  aoRedimensionar(): void {
    this.atualizarEstadoScrollBlocos();
  }

  selecionarCoordenacaoFiltro(coordenacaoId: string): void {
    this.filtroCoordenacaoId.set(coordenacaoId);
    if (coordenacaoId !== 'TODAS') {
      this.centralizarBlocoNoCarrossel(coordenacaoId);
    }
  }

  alternarBloco(coordenacaoId: string): void {
    const proximo = this.filtroCoordenacaoId() === coordenacaoId ? 'TODAS' : coordenacaoId;
    this.filtroCoordenacaoId.set(proximo);
    if (proximo !== 'TODAS') {
      this.centralizarBlocoNoCarrossel(proximo);
    }
  }

  scrollBlocos(direcao: -1 | 1): void {
    const el = this.blocosTrackRef?.nativeElement;
    if (!el) return;
    const passo = Math.max(300, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: direcao * passo, behavior: 'smooth' });
  }

  atualizarEstadoScrollBlocos(): void {
    const el = this.blocosTrackRef?.nativeElement;
    if (!el) {
      this.podeRolarEsq.set(false);
      this.podeRolarDir.set(false);
      this.temScrollBlocos.set(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    this.temScrollBlocos.set(maxScroll > 6);
    this.podeRolarEsq.set(el.scrollLeft > 4);
    this.podeRolarDir.set(el.scrollLeft < maxScroll - 4);
  }

  private centralizarBlocoNoCarrossel(coordenacaoId: string): void {
    setTimeout(() => {
      const el = this.blocosTrackRef?.nativeElement;
      if (!el) return;
      const card = el.querySelector(`[data-coord-id="${coordenacaoId}"]`) as HTMLElement | null;
      card?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      this.atualizarEstadoScrollBlocos();
    }, 0);
  }

  barH(valor: number): number {
    if (valor <= 0) return 0;
    return Math.max(6, (valor / this.yMax()) * 156);
  }

  barY(valor: number): number {
    return 192 - this.barH(valor);
  }

  alterarSemana(data: string): void {
    if (!data) return;
    this.prefs.selecionarSemana(data);
    this.carregarResumo();
  }

  navegarSemana(deltaDias: number): void {
    this.prefs.navegarSemana(deltaDias);
    this.carregarResumo();
  }

  irParaSemanaPadrao(): void {
    this.prefs.voltarParaSemanaPadrao();
    this.carregarResumo();
  }

  carregarResumo(): void {
    this.dashboardService.obterResumoSemanal(this.semanaSelecionada()).subscribe((res) => {
      this.resumo.set(res);
      this.prefs.aguardandoLiberacaoCount.set((res.aguardandoLiberacao ?? 0) + (res.aguardandoEdicao ?? 0));
      setTimeout(() => this.atualizarEstadoScrollBlocos(), 50);
    });
  }

  abrirModalEnviarBloco(): void {
    this.observacaoBloco.set('');
    this.modalEnviarBlocoAberto.set(true);
  }

  confirmarEnviarBloco(): void {
    this.enviandoBloco.set(true);
    this.coordenacaoService.enviarMeuBloco(this.semanaSelecionada(), this.observacaoBloco()).subscribe({
      next: (res) => {
        this.enviandoBloco.set(false);
        this.modalEnviarBlocoAberto.set(false);
        this.toast.success(
          `Bloco enviado ao Diretor! ${res.totalEnviadasNoBloco} entregue(s)` +
          (res.totalPendentesNoBloco > 0 ? `, ${res.totalPendentesNoBloco} pendente(s).` : '.')
        );
        this.carregarResumo();
      },
      error: (err) => {
        this.enviandoBloco.set(false);
        this.toast.error(err.error?.message || 'Erro ao enviar bloco da coordenação.');
      }
    });
  }

  abrirConfigPrazoInterno(): void {
    const meu = this.minhaCoordenacaoBloco();
    if (meu) {
      this.prazoInternoDiaOffset.set(meu.prazoInternoDiaOffset ?? -1);
      this.prazoInternoHora.set((meu.prazoInternoHora || '18:00').slice(0, 5));
      this.aplicarRascunhosInterno.set(true);
      this.modalPrazoInternoAberto.set(true);
      return;
    }
    this.coordenacaoService.obterMinha().subscribe({
      next: (c) => {
        this.prazoInternoDiaOffset.set(c.prazoInternoDiaOffset ?? -1);
        this.prazoInternoHora.set((c.prazoInternoHora || '18:00').slice(0, 5));
        this.aplicarRascunhosInterno.set(true);
        this.modalPrazoInternoAberto.set(true);
      },
      error: (err) => this.toast.error(err.error?.message || 'Não foi possível carregar o prazo interno.')
    });
  }

  salvarConfigPrazoInterno(): void {
    this.salvandoPrazo.set(true);
    this.coordenacaoService
      .atualizarPrazoInterno({
        diaOffset: this.prazoInternoDiaOffset(),
        horaLimite: this.prazoInternoHora(),
        aplicarAosRascunhosAbertos: this.aplicarRascunhosInterno()
      })
      .subscribe({
        next: () => {
          this.salvandoPrazo.set(false);
          this.modalPrazoInternoAberto.set(false);
          this.toast.success('Prazo interno dos supervisores atualizado!');
          this.carregarResumo();
        },
        error: (err) => {
          this.salvandoPrazo.set(false);
          this.toast.error(err.error?.message || 'Erro ao salvar prazo interno.');
        }
      });
  }

  acoesDashboard(item: ResumoEntregaSemanal): ActionMenuItem[] {
    if (!item.rotinaId) return [];
    const lista: ActionMenuItem[] = [];
    const gestorDiretoria = this.auth.isGestorDiretoria();
    const entregue = item.status === 'ENTREGUE_NO_PRAZO' || item.status === 'ENTREGUE_FORA_DO_PRAZO';
    const naCoord = item.status === 'ENVIADO_COORDENACAO';

    if (gestorDiretoria && item.statusEdicao === 'AGUARDANDO_APROVACAO') {
      lista.push({ id: 'aprovar-edicao', label: 'Aprovar Edição', tone: 'success' });
      lista.push({ id: 'recusar-edicao', label: 'Recusar Edição', tone: 'warning' });
    }
    if (gestorDiretoria && (item.status === 'AGUARDANDO_LIBERACAO' || item.status === 'RASCUNHO')) {
      lista.push({ id: 'liberar-atraso', label: 'Liberar Envio com Atraso', tone: 'warning', dividerBefore: lista.length > 0 });
    }
    if (entregue || naCoord) {
      lista.push({ id: 'ver-relatorio', label: 'Visualizar Rotina (A4)', dividerBefore: lista.length > 0 });
      lista.push({ id: 'baixar-pdf', label: 'Baixar PDF Institucional', tone: 'primary' });
      lista.push({ id: 'baixar-excel', label: 'Baixar Excel (.xlsx)', tone: 'success' });
    }
    if (item.editada) {
      lista.push({ id: 'historico', label: `Histórico de Versões (v${item.versaoAtual || 2})`, dividerBefore: lista.length > 0 });
    }
    if (item.justificativaPdfNome) {
      lista.push({ id: 'anexo-pdf', label: 'Visualizar Anexo PDF', dividerBefore: !item.editada && lista.length > 0 });
    }
    return lista;
  }

  executarAcaoDashboard(item: ResumoEntregaSemanal, acaoId: string): void {
    if (!item.rotinaId) return;
    switch (acaoId) {
      case 'aprovar-edicao':
        this.aprovarEdicao(item);
        break;
      case 'recusar-edicao':
        this.recusarEdicao(item);
        break;
      case 'liberar-atraso':
        this.liberarAtraso(item.rotinaId);
        break;
      case 'ver-relatorio':
        this.abrirRelatorioIndividual(item.rotinaId);
        break;
      case 'baixar-pdf':
        this.dashboardService.baixarIndividual(item.rotinaId, 'pdf', item.responsavel, this.incluirHistoricoRelatorio());
        break;
      case 'baixar-excel':
        this.dashboardService.baixarIndividual(item.rotinaId, 'excel', item.responsavel, this.incluirHistoricoRelatorio());
        break;
      case 'historico':
        this.abrirHistorico(item);
        break;
      case 'anexo-pdf':
        if (item.justificativaPdfNome) {
          this.pdfRotinaId.set(item.rotinaId);
          this.pdfNome.set(item.justificativaPdfNome);
        }
        break;
    }
  }

  abrirRelatorioIndividual(rotinaId: string): void {
    this.rotinaService.buscarPorId(rotinaId).subscribe((res) => this.rotinaDetalhe.set(res));
  }

  abrirHistorico(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.historicoTitulo.set(`${item.responsavel} — Semana ${formatarDataBr(this.semanaSelecionada())}`);
    this.historicoRotinaId.set(item.rotinaId);
  }

  aprovarEdicao(item: ResumoEntregaSemanal): void {
    if (!item.rotinaId) return;
    this.rotinaService.aprovarEdicao(item.rotinaId).subscribe({
      next: () => {
        this.toast.success(`Edição aprovada para ${item.responsavel}.`);
        this.carregarResumo();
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
        this.carregarResumo();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao recusar edição.')
    });
  }

  imprimir(): void {
    window.print();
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
          this.prefs.atualizarDiaOffset(this.prazoDiaOffset());
          this.toast.success('Prazo semanal oficial atualizado!');
          this.carregarResumo();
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
        this.toast.success('Envio com atraso liberado.');
        this.carregarResumo();
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao liberar envio.')
    });
  }

  labelFuncao(funcao: string | null | undefined): string {
    if (funcao === 'COORDENADOR') return 'Coordenador';
    if (funcao === 'SUPERVISOR') return 'Supervisor';
    return funcao || '—';
  }

  labelStatus(status: StatusRotina): string {
    const mapa: Record<StatusRotina, string> = {
      ENTREGUE_NO_PRAZO: 'Entregue no Prazo',
      ENTREGUE_FORA_DO_PRAZO: 'Entregue Fora do Prazo (Com Atraso)',
      ENVIADO_COORDENACAO: 'Na Coordenação',
      AGUARDANDO_LIBERACAO: 'Aguardando Liberação de Atraso',
      LIBERADO_ATRASO: 'Liberado (Atraso)',
      RASCUNHO: 'Pendente',
      PENDENTE: 'Pendente'
    };
    return mapa[status] ?? status;
  }
}
