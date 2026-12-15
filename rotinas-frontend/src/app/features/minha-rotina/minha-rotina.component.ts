import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { switchMap } from 'rxjs';
import { RotinaService } from '../../core/services/rotina.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';
import { OfflineSyncService } from '../../core/services/offline-sync.service';
import { ToastService } from '../../core/services/toast.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { RotinaHistoricoModalComponent } from '../../shared/rotina-historico-modal.component';
import { PdfPreviewModalComponent } from '../../shared/pdf-preview-modal.component';
import {
  Deslocamento,
  DiaSemana,
  EscolaResponse,
  ItemRotaDto,
  RotinaResponse,
  TipoAcao,
  Turno
} from '../../core/models/api.models';
import { formatarDataBr, obterSegundaFeira, somarDias } from '../../core/utils/date.util';

interface DiaConfig {
  codigo: DiaSemana;
  label: string;
  offset: number;
}

@Component({
  selector: 'app-minha-rotina',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DatePipe,
    RotinaHistoricoModalComponent,
    PdfPreviewModalComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">PLANEJAMENTO SEMANAL</span>
        <h2>Rotina Semanal</h2>
        <p class="subtitle">Segunda a sexta-feira · 2 turnos por dia</p>
      </div>

      <div class="toolbar">
        @if (rotina(); as r) {
          @if (entregue()) {
            <button type="button" class="btn-ghost" (click)="dashboardService.baixarIndividual(r.id, 'pdf', r.responsavelNome, r.editada)">
              Baixar Meu PDF
            </button>
            <button type="button" class="btn-success" (click)="dashboardService.baixarIndividual(r.id, 'excel', r.responsavelNome, r.editada)">
              Excel
            </button>
          }
          @if (r.editada || r.versaoAtual > 1) {
            <button type="button" class="btn-ghost" (click)="abrirHistorico(r)">
              Histórico de Versões (v{{ r.versaoAtual }})
            </button>
          }
          @if (podeSolicitarEdicao()) {
            <button type="button" class="btn-primary" (click)="abrirModalSolicitarEdicao()">
              Solicitar Edição da Rotina
            </button>
          }
        }
        @if (!bloqueado() && !modoEdicaoPosEnvio()) {
          <button type="button" class="btn-ghost" (click)="copiarSemanaAnterior()">
            Copiar Semana Anterior
          </button>
        }
      </div>
    </div>

    @if (rotina(); as r) {
      <section class="card routine-summary-grid">
        <div class="field" style="margin:0;">
          <label>Período / Semana</label>
          <div class="week-nav week-nav-full">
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
              [ngModel]="semanaSelecionada()"
              (ngModelChange)="mudarSemana($event)"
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
          <div class="week-meta-row">
            <small class="muted">{{ formatarDataBr(r.dataInicioSemana) }} a {{ formatarDataBr(somarDias(r.dataInicioSemana, 4)) }}</small>
            @if (relacaoSemana(); as rel) {
              <span class="week-tag" [class.week-tag-active]="semanaSelecionada() === prefs.semanaPadrao()">{{ rel }}</span>
            }
            @if (semanaSelecionada() !== prefs.semanaPadrao()) {
              <button type="button" class="btn-link" style="font-size:0.74rem;" (click)="irParaSemanaPadrao()">
                Semana de entrega
              </button>
            }
          </div>
        </div>

        <div class="field" style="margin:0;">
          <label>Responsável / Coordenação</label>
          <input [value]="(auth.user()?.nome || '') + (r.coordenacaoNome ? ' · ' + r.coordenacaoNome : '')" readonly />
        </div>

        <div class="field" style="margin:0;">
          <label>{{ r.prazoInternoLimite ? 'Prazo Interno (Coord.)' : 'Prazo Oficial (Diretoria)' }}</label>
          <input [value]="((r.prazoInternoLimite || r.prazoLimite) | date:'dd/MM/yyyy HH:mm') || ''" readonly />
          @if (r.prazoInternoLimite) {
            <small class="muted">Oficial Diretoria: {{ r.prazoLimite | date:'dd/MM/yyyy HH:mm' }}</small>
          }
        </div>

        <div class="field" style="margin:0;">
          <label>Status da Semana</label>
          <div style="padding-top:0.35rem;display:flex;flex-wrap:wrap;gap:0.35rem;align-items:center;">
            <span class="status-badge" [attr.data-status]="r.status">{{ r.statusLabel }}</span>
            @if (r.editada) {
              <span class="edited-badge">Editada · v{{ r.versaoAtual }}</span>
            }
          </div>
          <small class="muted">{{ turnosCompletos() }}/10 turnos preenchidos</small>
        </div>
      </section>

      @if (r.justificativaPdfNome) {
        <div class="pdf-chip-bar">
          <span>Anexo PDF da justificativa: <strong>{{ r.justificativaPdfNome }}</strong> ({{ formatarTamanho(r.justificativaPdfTamanho) }})</span>
          <button type="button" class="btn-xs btn-ghost" (click)="pdfVisualizarId.set(r.id); pdfVisualizarNome.set(r.justificativaPdfNome!)">
            Visualizar PDF
          </button>
        </div>
      }

      @if (r.status === 'ENVIADO_COORDENACAO' && !r.blocoCoordenacaoEnviado) {
        <div class="alert alert-info">
          <strong>Rotina enviada para a Coordenação!</strong> Enquanto o Coordenador ainda não tiver enviado o bloco semanal ao Diretor de Ensino, você pode editar os turnos à vontade e clicar em <strong>Salvar Alterações</strong> sem precisar solicitar aprovação.
          @if (r.atrasoPrazoInterno) {
            <br /><small>Observação: entregue após o prazo interno da coordenação.</small>
          }
        </div>
      }
      @if (r.blocoCoordenacaoEnviado && r.status === 'RASCUNHO') {
        <div class="alert alert-warning">
          <strong>Bloco da coordenação já enviado ao Diretor de Ensino.</strong> Para entregar sua rotina agora, conclua o preenchimento e solicite liberação individual de envio em atraso ao Diretor de Ensino.
        </div>
      }
      @if (r.status === 'LIBERADO_ATRASO') {
        <div class="alert alert-info">
          A Diretoria de Ensino liberou seu envio. Ao concluir, a rotina será registrada como <strong>Entregue Fora do Prazo</strong>.
        </div>
      }
      @if (r.status === 'AGUARDANDO_LIBERACAO') {
        <div class="alert alert-warning">
          Solicitação de reabertura enviada. Aguarde a liberação da Diretoria de Ensino.
        </div>
      }
      @if (r.statusEdicao === 'AGUARDANDO_APROVACAO') {
        <div class="alert alert-warning">
          <strong>Solicitação de edição em análise:</strong> aguardando aprovação da Diretoria de Ensino.
          @if (r.motivoSolicitacaoEdicao) { <br /><small>Motivo: “{{ r.motivoSolicitacaoEdicao }}”</small> }
        </div>
      }
      @if (r.statusEdicao === 'LIBERADA') {
        <div class="alert alert-info">
          <strong>Edição aprovada pela Diretoria de Ensino!</strong> Faça os ajustes desejados nos turnos abaixo e clique em
          <strong>Confirmar Edição da Rotina</strong>. A versão atual (v{{ r.versaoAtual }}) será arquivada e o status original
          (<strong>{{ r.statusLabel }}</strong>) será mantido.
        </div>
      }
      @if (r.statusEdicao === 'RECUSADA') {
        <div class="alert alert-danger">
          <strong>Sua última solicitação de edição não foi aprovada.</strong>
          @if (r.motivoRecusaEdicao) { Observação: “{{ r.motivoRecusaEdicao }}” }
        </div>
      }

      <div class="day-tabs" role="tablist">
        @for (dia of dias; track dia.codigo; let i = $index) {
          <button
            type="button"
            role="tab"
            class="day-tab"
            [class.active]="diaAtivo() === i"
            [class.complete]="turnosNoDia(i) === 2"
            [class.partial]="turnosNoDia(i) === 1"
            (click)="diaAtivo.set(i)"
          >
            <div class="day-tab-top">
              <span>{{ dia.label }}</span>
              <span class="day-pill" [class.done]="turnosNoDia(i) === 2" [class.mid]="turnosNoDia(i) === 1">
                {{ turnosNoDia(i) }}/2
              </span>
            </div>
            <small>{{ formatarDataBr(somarDias(r.dataInicioSemana, dia.offset)) }}</small>
          </button>
        }
      </div>

      <form [formGroup]="form">
        <div formArrayName="itens" class="turnos-grid">
          @for (turnoIdx of [diaAtivo() * 2, diaAtivo() * 2 + 1]; track turnoIdx) {
            <div class="card turno-card" [formGroupName]="turnoIdx">
              <div class="turno-header">
                <div>
                  <span
                    class="shift-badge"
                    [class.shift-morning]="itens.at(turnoIdx).get('turno')?.value === 'MATUTINO'"
                    [class.shift-afternoon]="itens.at(turnoIdx).get('turno')?.value === 'VESPERTINO'"
                  >
                    {{ itens.at(turnoIdx).get('turno')?.value === 'MATUTINO' ? '☀ Matutino' : '🌇 Vespertino' }}
                  </span>
                  <h3 style="margin-top:0.35rem;">
                    {{ dias[diaAtivo()].label }} · {{ formatarDataBr(itens.at(turnoIdx).get('dataAtividade')?.value) }}
                  </h3>
                </div>
                @if (!bloqueado() && turnoIdx > 0) {
                  <button type="button" class="btn-xs btn-ghost" (click)="copiarTurnoAnterior(turnoIdx)">
                    Copiar turno anterior
                  </button>
                }
              </div>

              <div class="field-row">
                <div class="field">
                  <label>Ação *</label>
                  <select formControlName="acao">
                    @for (a of acoes; track a.valor) {
                      <option [value]="a.valor">{{ a.label }}</option>
                    }
                  </select>
                </div>

                <div class="field">
                  <label>Escola Vinculada</label>
                  <select
                    [value]="itens.at(turnoIdx).get('escolaId')?.value ?? 'OUTRO'"
                    [disabled]="bloqueado()"
                    (change)="aoSelecionarEscola(turnoIdx, $any($event.target).value)"
                  >
                    <option value="OUTRO">-- Outro local --</option>
                    @for (esc of escolas(); track esc.id) {
                      <option [value]="esc.id">{{ esc.nome }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="field">
                <label>Local *</label>
                <input
                  type="text"
                  formControlName="localDescricao"
                  placeholder="Nome da escola, SEMED ou local da atividade"
                />
              </div>

              <div class="field">
                <label>Deslocamento (Rota) *</label>
                <div class="radio-group-row">
                  <label class="radio-pill" [class.selected]="itens.at(turnoIdx).get('deslocamento')?.value === 'APLICA'">
                    <input type="radio" formControlName="deslocamento" value="APLICA" />
                    <span>APLICA</span>
                  </label>
                  <label class="radio-pill" [class.selected]="itens.at(turnoIdx).get('deslocamento')?.value === 'NAO_SE_APLICA'">
                    <input type="radio" formControlName="deslocamento" value="NAO_SE_APLICA" />
                    <span>NÃO SE APLICA</span>
                  </label>
                </div>
              </div>

              <div class="field" style="margin-bottom:0;">
                <label>Descrição do que será desenvolvido * (mín. 10 caracteres)</label>
                <textarea
                  rows="3"
                  formControlName="descricao"
                  placeholder="Descreva as atividades planejadas para este turno..."
                ></textarea>
                @if (itens.at(turnoIdx).get('descricao')?.touched && itens.at(turnoIdx).get('descricao')?.invalid) {
                  <small class="error-text">Informe ao menos 10 caracteres na descrição.</small>
                }
              </div>
            </div>
          }
        </div>

        <div class="form-footer card sticky-footer">
          <div class="progress-text">
            Turnos completos: <strong class="tabular">{{ turnosCompletos() }} / 10</strong>
            @if (!sync.online()) {
              <small class="muted"> · Modo offline ativo (salvo localmente)</small>
            }
          </div>

          @if (modoEdicaoPosEnvio()) {
            <div class="footer-actions">
              <button type="button" class="btn-ghost" [disabled]="salvando()" (click)="carregarSemana()">
                Descartar Alterações
              </button>
              <button type="button" class="btn-success" [disabled]="salvando()" (click)="confirmarEdicaoPosEnvio()">
                {{ salvando() ? 'Salvando Edição...' : 'Confirmar Edição da Rotina' }}
              </button>
            </div>
          } @else if (!bloqueado()) {
            <div class="footer-actions">
              <button type="button" class="btn-ghost" [disabled]="salvando()" (click)="salvarRascunho()">
                Salvar Rascunho
              </button>
              <button type="button" class="btn-primary" [disabled]="salvando()" (click)="enviarRotina()">
                {{ textoBotaoEnvio(r) }}
              </button>
            </div>
          }
        </div>
      </form>
    }

    <!-- Modal: Prazo encerrado com Anexo PDF opcional -->
    @if (modalReaberturaAberto()) {
      <div class="modal-backdrop">
        <div class="modal">
          <div class="modal-header">
            <div>
              <span class="eyebrow">PRAZO SEMANAL EXPIRADO</span>
              <h3>Solicitar Reabertura de Entrega</h3>
            </div>
          </div>
          <p class="muted">
            O prazo para envio desta rotina terminou. Informe uma justificativa e, se desejar, anexe um comprovante em PDF (máx. 5 MB).
          </p>

          <div class="field">
            <label>Justificativa do atraso * (mín. 10 caracteres)</label>
            <textarea
              rows="4"
              [formControl]="justificativaCtrl"
              placeholder="Explique o motivo do atraso..."
            ></textarea>
          </div>

          <div class="field">
            <label>Anexo PDF (opcional · máx. 5 MB)</label>
            <input type="file" accept=".pdf,application/pdf" (change)="aoSelecionarPdf($event)" />
            @if (arquivoPdf(); as pdf) {
              <div class="pdf-chip">
                <span>📄 {{ pdf.name }} ({{ formatarTamanho(pdf.size) }})</span>
                <button type="button" class="btn-xs btn-ghost" (click)="arquivoPdf.set(null)">Remover</button>
              </div>
            }
          </div>

          <div class="modal-actions" style="justify-content:flex-end;">
            <button type="button" class="btn-ghost" (click)="modalReaberturaAberto.set(false)">
              Cancelar
            </button>
            <button
              type="button"
              class="btn-warning"
              [disabled]="justificativaCtrl.invalid || salvando()"
              (click)="confirmarSolicitacaoReabertura()"
            >
              {{ salvando() ? 'Enviando...' : 'Solicitar Reabertura' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal: Solicitar Edição Pós-Envio -->
    @if (modalEdicaoAberto()) {
      <div class="modal-backdrop" (click)="modalEdicaoAberto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">EDIÇÃO DE ROTINA ENVIADA</span>
              <h3>Solicitar Permissão de Edição</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="modalEdicaoAberto.set(false)">Fechar</button>
          </div>
          <p class="muted">
            A solicitação será enviada à Diretoria de Ensino para aprovação. Caso aprovada, o status original da entrega
            (<strong>{{ rotina()?.statusLabel }}</strong>) será mantido e as alterações ficarão registradas com a tag <strong>Editada</strong>.
          </p>

          <div class="field">
            <label>Motivo da edição * (mín. 10 caracteres)</label>
            <textarea
              rows="4"
              [formControl]="motivoEdicaoCtrl"
              placeholder="Descreva o que precisa ser alterado e por quê..."
            ></textarea>
          </div>

          <div class="modal-actions" style="justify-content:flex-end;">
            <button type="button" class="btn-ghost" (click)="modalEdicaoAberto.set(false)">Cancelar</button>
            <button
              type="button"
              class="btn-primary"
              [disabled]="motivoEdicaoCtrl.invalid || salvando()"
              (click)="confirmarSolicitacaoEdicao()"
            >
              {{ salvando() ? 'Enviando...' : 'Enviar Solicitação ao Diretor' }}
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
      [rotinaId]="pdfVisualizarId()"
      [nomeArquivo]="pdfVisualizarNome()"
      (fechar)="pdfVisualizarId.set(null)"
    />
  `
})
export class MinhaRotinaComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private rotinaService = inject(RotinaService);
  dashboardService = inject(DashboardService);
  private toast = inject(ToastService);
  auth = inject(AuthService);
  prefs = inject(AppPreferencesService);
  sync = inject(OfflineSyncService);

  formatarDataBr = formatarDataBr;
  somarDias = somarDias;

  dias: DiaConfig[] = [
    { codigo: 'SEGUNDA', label: 'Segunda', offset: 0 },
    { codigo: 'TERCA', label: 'Terça', offset: 1 },
    { codigo: 'QUARTA', label: 'Quarta', offset: 2 },
    { codigo: 'QUINTA', label: 'Quinta', offset: 3 },
    { codigo: 'SEXTA', label: 'Sexta', offset: 4 }
  ];

  acoes: { valor: TipoAcao; label: string }[] = [
    { valor: 'ACOMPANHAMENTO', label: 'Acompanhamento' },
    { valor: 'FORMACAO', label: 'Formação' },
    { valor: 'PLANEJAMENTO', label: 'Planejamento' },
    { valor: 'REUNIAO', label: 'Reunião' }
  ];

  semanaSelecionada = signal(obterSegundaFeira());
  diaAtivo = signal(0);
  rotina = signal<RotinaResponse | null>(null);
  escolas = signal<EscolaResponse[]>([]);

  salvando = signal(false);
  modalReaberturaAberto = signal(false);
  justificativaCtrl = new FormControl('', [Validators.required, Validators.minLength(10)]);
  arquivoPdf = signal<File | null>(null);

  modalEdicaoAberto = signal(false);
  motivoEdicaoCtrl = new FormControl('', [Validators.required, Validators.minLength(10)]);

  historicoRotinaId = signal<string | null>(null);
  historicoTitulo = signal<string | null>(null);
  pdfVisualizarId = signal<string | null>(null);
  pdfVisualizarNome = signal<string | null>(null);

  relacaoSemana = computed(() => this.prefs.descreverRelacaoSemana(this.semanaSelecionada()));

    entregue = computed(() => {
    const st = this.rotina()?.status;
    return st === 'ENTREGUE_NO_PRAZO' || st === 'ENTREGUE_FORA_DO_PRAZO';
  });

  modoEdicaoPosEnvio = computed(() => {
    return this.entregue() && this.rotina()?.statusEdicao === 'LIBERADA';
  });

  podeSolicitarEdicao = computed(() => {
    const ed = this.rotina()?.statusEdicao;
    return this.entregue() && (ed === 'NENHUMA' || ed === 'RECUSADA' || !ed);
  });

  bloqueado = computed(() => {
    const r = this.rotina();
    if (!r) return true;
    if (r.podeEditarLivremente) return false;
    if (r.status === 'RASCUNHO' || r.status === 'LIBERADO_ATRASO') return false;
    if (r.status === 'ENVIADO_COORDENACAO' && !r.blocoCoordenacaoEnviado) return false;
    if (this.entregue() && r.statusEdicao === 'LIBERADA') return false;
    return true;
  });

  form = this.fb.group({
    itens: this.fb.array<FormGroup>([])
  });

  get itens(): FormArray<FormGroup> {
    return this.form.controls.itens;
  }

  ngOnInit(): void {
    this.rotinaService.listarMinhasEscolas().subscribe({
      next: (list) => this.escolas.set(list),
      error: () => {}
    });

    const semanaParam = this.route.snapshot.queryParamMap.get('semana');
    if (semanaParam && /^\d{4}-\d{2}-\d{2}$/.test(semanaParam)) {
      this.semanaSelecionada.set(obterSegundaFeira(semanaParam));
      this.carregarSemana();
      return;
    }

    this.prefs.resolverSemanaPadrao().subscribe((semanaPadrao) => {
      this.semanaSelecionada.set(semanaPadrao);
      this.carregarSemana();
    });
  }

  formatarTamanho(bytes?: number | null): string {
    if (!bytes) return '0 KB';
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  aoSelecionarPdf(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) {
      this.toast.error('Selecione apenas arquivos no formato PDF (.pdf).');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.toast.error('O PDF excede o limite de 5 MB.');
      input.value = '';
      return;
    }
    this.arquivoPdf.set(file);
    input.value = '';
  }

  abrirHistorico(r: RotinaResponse): void {
    this.historicoTitulo.set(`Semana de ${formatarDataBr(r.dataInicioSemana)} · Versão atual v${r.versaoAtual}`);
    this.historicoRotinaId.set(r.id);
  }

  abrirModalSolicitarEdicao(): void {
    this.motivoEdicaoCtrl.reset('');
    this.modalEdicaoAberto.set(true);
  }

  confirmarSolicitacaoEdicao(): void {
    const r = this.rotina();
    if (!r || this.motivoEdicaoCtrl.invalid) return;

    this.salvando.set(true);
    this.rotinaService.solicitarEdicao(r.id, this.motivoEdicaoCtrl.value!).subscribe({
      next: (atualizada) => {
        this.salvando.set(false);
        this.modalEdicaoAberto.set(false);
        this.rotina.set(atualizada);
        this.toast.success('Solicitação de edição enviada à Diretoria de Ensino.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.toast.error(err.error?.message || 'Erro ao solicitar edição.');
      }
    });
  }

  confirmarEdicaoPosEnvio(): void {
    const r = this.rotina();
    if (!r) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const primeiroInvalido = this.itens.controls.findIndex((c) => c.invalid);
      if (primeiroInvalido >= 0) {
        this.diaAtivo.set(Math.floor(primeiroInvalido / 2));
      }
      this.toast.warning('Mantenha todos os 10 turnos preenchidos corretamente antes de confirmar.');
      return;
    }

    this.salvando.set(true);
    const payload = this.itens.getRawValue() as ItemRotaDto[];

    this.rotinaService.concluirEdicao(r.id, payload).subscribe({
      next: (editada) => {
        this.salvando.set(false);
        this.rotina.set(editada);
        this.montarFormulario(editada);
        this.toast.success(`Edição salva (v${editada.versaoAtual})! Status original mantido: ${editada.statusLabel}.`);
      },
      error: (err) => {
        this.salvando.set(false);
        this.toast.error(err.error?.message || 'Erro ao salvar edição da rotina.');
      }
    });
  }

  textoBotaoEnvio(r: RotinaResponse): string {
    if (r.status === 'LIBERADO_ATRASO') return 'Enviar Rotina (Com Atraso)';
    if (r.status === 'ENVIADO_COORDENACAO' && !r.blocoCoordenacaoEnviado) return 'Salvar Alterações';
    if (r.coordenacaoId && !this.auth.isCoordenador()) return 'Enviar para Coordenação';
    if (r.coordenacaoId && this.auth.isCoordenador()) return 'Marcar Pronta para o Bloco';
    return 'Enviar Rotina Semanal';
  }

  mudarSemana(data: string): void {
    if (!data) return;
    this.semanaSelecionada.set(obterSegundaFeira(data));
    this.carregarSemana();
  }

  navegarSemana(deltaDias: number): void {
    this.semanaSelecionada.set(somarDias(this.semanaSelecionada(), deltaDias));
    this.carregarSemana();
  }

  irParaSemanaPadrao(): void {
    this.semanaSelecionada.set(this.prefs.semanaPadrao());
    this.carregarSemana();
  }

  carregarSemana(): void {
    this.rotinaService.buscarOuCriarSemana(this.semanaSelecionada()).subscribe({
      next: (r) => {
        this.rotina.set(r);
        const draftLocal = this.sync.carregarRascunhoLocal(r.dataInicioSemana);
        if (draftLocal && (r.status === 'RASCUNHO' || r.status === 'LIBERADO_ATRASO') && r.itens.length === 0) {
          this.montarFormulario({ ...r, itens: draftLocal.itens });
          this.toast.info('Rascunho local recuperado do dispositivo.');
        } else {
          this.montarFormulario(r);
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao carregar rotina.')
    });
  }

  copiarSemanaAnterior(): void {
    const semanaAnt = somarDias(this.semanaSelecionada(), -7);
    const atual = this.rotina();
    if (!atual) return;

    this.rotinaService.buscarOuCriarSemana(semanaAnt).subscribe({
      next: (anterior) => {
        if (!anterior.itens || anterior.itens.length === 0) {
          this.toast.warning('A semana anterior não possui turnos preenchidos.');
          return;
        }
        const itensAdaptados = anterior.itens.map((it) => {
          const diaCfg = this.dias.find((d) => d.codigo === it.diaSemana);
          return {
            ...it,
            id: undefined,
            dataAtividade: somarDias(atual.dataInicioSemana, diaCfg?.offset ?? 0)
          };
        });
        this.montarFormulario({ ...atual, itens: itensAdaptados });
        this.toast.success('Turnos copiados da semana anterior! Revise e salve.');
      },
      error: () => this.toast.error('Não foi possível consultar a semana anterior.')
    });
  }

  copiarTurnoAnterior(index: number): void {
    if (index <= 0) return;
    const prev = this.itens.at(index - 1).getRawValue();
    this.itens.at(index).patchValue({
      acao: prev.acao,
      escolaId: prev.escolaId,
      localDescricao: prev.localDescricao,
      deslocamento: prev.deslocamento,
      descricao: prev.descricao
    });
    this.toast.info('Dados copiados do turno anterior.');
  }

  private montarFormulario(r: RotinaResponse): void {
    this.itens.clear();
    const turnos: Turno[] = ['MATUTINO', 'VESPERTINO'];

    for (const dia of this.dias) {
      const dataDia = somarDias(r.dataInicioSemana, dia.offset);
      for (const turno of turnos) {
        const existente = r.itens.find((i) => i.diaSemana === dia.codigo && i.turno === turno);
        this.itens.push(
          this.fb.group({
            diaSemana: [dia.codigo, Validators.required],
            dataAtividade: [existente?.dataAtividade ?? dataDia, Validators.required],
            turno: [turno, Validators.required],
            acao: [existente?.acao ?? 'ACOMPANHAMENTO', Validators.required],
            escolaId: [existente?.escolaId ?? null],
            localDescricao: [existente?.localDescricao ?? '', Validators.required],
            deslocamento: [existente?.deslocamento ?? ('APLICA' as Deslocamento), Validators.required],
            descricao: [existente?.descricao ?? '', [Validators.required, Validators.minLength(10)]]
          })
        );
      }
    }

    if (this.bloqueado()) {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
  }

  aoSelecionarEscola(index: number, valor: string): void {
    const grupo = this.itens.at(index);
    if (valor === 'OUTRO') {
      grupo.patchValue({ escolaId: null, localDescricao: '' });
      return;
    }
    const esc = this.escolas().find((e) => e.id === valor);
    grupo.patchValue({ escolaId: valor, localDescricao: esc?.nome ?? '' });
  }

  turnosNoDia(diaIndex: number): number {
    const m = this.itens.at(diaIndex * 2)?.valid ? 1 : 0;
    const v = this.itens.at(diaIndex * 2 + 1)?.valid ? 1 : 0;
    return m + v;
  }

  turnosCompletos(): number {
    return this.itens.controls.filter((c) => c.valid).length;
  }

  salvarRascunho(): void {
    const r = this.rotina();
    if (!r) return;

    const itensPreenchidos = (this.itens.getRawValue() as ItemRotaDto[]).filter(
      (i) => i.localDescricao.trim() && i.descricao.trim().length >= 10
    );

    if (itensPreenchidos.length === 0) {
      this.toast.warning('Preencha ao menos um turno completo (local e descrição com 10+ caracteres).');
      return;
    }

    if (!this.sync.online()) {
      this.sync.enfileirarRascunho(r.id, r.dataInicioSemana, itensPreenchidos);
      this.toast.warning('Sem internet: rascunho enfileirado para sincronizar automaticamente.');
      return;
    }

    this.salvando.set(true);
    this.rotinaService.salvarRascunho(r.id, itensPreenchidos).subscribe({
      next: (atualizada) => {
        this.salvando.set(false);
        this.rotina.set(atualizada);
        this.sync.limparRascunhoLocal(r.dataInicioSemana);
        this.toast.success('Rascunho salvo com sucesso.');
      },
      error: (err) => {
        this.salvando.set(false);
        if (err.status === 0) {
          this.sync.enfileirarRascunho(r.id, r.dataInicioSemana, itensPreenchidos);
          this.toast.warning('Falha de conexão: rascunho salvo localmente na fila de sincronização.');
        } else {
          this.toast.error(err.error?.message || 'Erro ao salvar rascunho.');
        }
      }
    });
  }

  enviarRotina(): void {
    const r = this.rotina();
    if (!r) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const primeiroInvalido = this.itens.controls.findIndex((c) => c.invalid);
      if (primeiroInvalido >= 0) {
        this.diaAtivo.set(Math.floor(primeiroInvalido / 2));
      }
      this.toast.warning('Preencha todos os 10 turnos (Segunda a Sexta, Matutino e Vespertino) antes de enviar.');
      return;
    }

    if (!this.sync.online()) {
      const payload = this.itens.getRawValue() as ItemRotaDto[];
      this.sync.enfileirarRascunho(r.id, r.dataInicioSemana, payload);
      this.toast.warning('Você está offline. Salvamos seu rascunho localmente; reconecte para enviar.');
      return;
    }

    this.salvando.set(true);
    const payload = this.itens.getRawValue() as ItemRotaDto[];

    this.rotinaService
      .salvarRascunho(r.id, payload)
      .pipe(switchMap(() => this.rotinaService.enviar(r.id)))
      .subscribe({
        next: (enviada) => {
          this.salvando.set(false);
          this.rotina.set(enviada);
          this.sync.limparRascunhoLocal(r.dataInicioSemana);
          this.montarFormulario(enviada);
          this.toast.success(`Rotina enviada com sucesso (${enviada.statusLabel}).`);
        },
        error: (err) => {
          this.salvando.set(false);
          if (err.error?.code === 'PRAZO_EXPIRADO') {
            this.justificativaCtrl.reset('');
            this.arquivoPdf.set(null);
            this.modalReaberturaAberto.set(true);
          } else {
            this.toast.error(err.error?.message || 'Erro ao enviar rotina.');
          }
        }
      });
  }

  confirmarSolicitacaoReabertura(): void {
    const r = this.rotina();
    if (!r || this.justificativaCtrl.invalid) return;

    this.salvando.set(true);
    this.rotinaService.solicitarReabertura(r.id, this.justificativaCtrl.value!, this.arquivoPdf()).subscribe({
      next: () => {
        this.salvando.set(false);
        this.modalReaberturaAberto.set(false);
        this.arquivoPdf.set(null);
        this.carregarSemana();
        this.toast.success('Solicitação de reabertura enviada à Diretoria de Ensino.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.toast.error(err.error?.message || 'Erro ao solicitar reabertura.');
      }
    });
  }
}
