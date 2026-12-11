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
import { switchMap } from 'rxjs';
import { RotinaService } from '../../core/services/rotina.service';
import { AuthService } from '../../core/services/auth.service';
import { OfflineSyncService } from '../../core/services/offline-sync.service';
import { ToastService } from '../../core/services/toast.service';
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
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">PLANEJAMENTO SEMANAL</span>
        <h2>Rotina Semanal</h2>
        <p class="subtitle">Segunda a sexta-feira · 2 turnos por dia</p>
      </div>

      <div class="toolbar">
        @if (!bloqueado()) {
          <button type="button" class="btn-ghost" (click)="copiarSemanaAnterior()">
            Copiar Semana Anterior
          </button>
        }
      </div>
    </div>

    @if (rotina(); as r) {
      <!-- Card Resumo (inspirado no protótipo do Lovable) -->
      <section class="card routine-summary-grid">
        <div class="field" style="margin:0;">
          <label>Período / Semana</label>
          <input
            type="date"
            [ngModel]="semanaSelecionada()"
            (ngModelChange)="mudarSemana($event)"
          />
          <small class="muted">{{ formatarDataBr(r.dataInicioSemana) }} a {{ formatarDataBr(somarDias(r.dataInicioSemana, 4)) }}</small>
        </div>

        <div class="field" style="margin:0;">
          <label>Responsável</label>
          <input [value]="auth.user()?.nome || ''" readonly />
        </div>

        <div class="field" style="margin:0;">
          <label>Prazo Limite</label>
          <input [value]="(r.prazoLimite | date:'dd/MM/yyyy HH:mm') || ''" readonly />
        </div>

        <div class="field" style="margin:0;">
          <label>Status da Semana</label>
          <div style="padding-top:0.4rem;">
            <span class="status-badge" [attr.data-status]="r.status">{{ r.statusLabel }}</span>
          </div>
          <small class="muted">{{ turnosCompletos() }}/10 turnos preenchidos</small>
        </div>
      </section>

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

          @if (!bloqueado()) {
            <div class="footer-actions">
              <button type="button" class="btn-ghost" [disabled]="salvando()" (click)="salvarRascunho()">
                Salvar Rascunho
              </button>
              <button type="button" class="btn-primary" [disabled]="salvando()" (click)="enviarRotina()">
                {{ r.status === 'LIBERADO_ATRASO' ? 'Enviar Rotina (Com Atraso)' : 'Enviar Rotina Semanal' }}
              </button>
            </div>
          }
        </div>
      </form>
    }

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
            O prazo para envio desta rotina terminou. Informe uma justificativa para que a
            Diretoria de Ensino libere o envio em atraso.
          </p>

          <div class="field">
            <label>Justificativa do atraso * (mín. 10 caracteres)</label>
            <textarea
              rows="4"
              [formControl]="justificativaCtrl"
              placeholder="Explique o motivo do atraso..."
            ></textarea>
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
              Solicitar Reabertura
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class MinhaRotinaComponent implements OnInit {
  private fb = inject(FormBuilder);
  private rotinaService = inject(RotinaService);
  private toast = inject(ToastService);
  auth = inject(AuthService);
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

  bloqueado = computed(() => {
    const st = this.rotina()?.status;
    return st !== 'RASCUNHO' && st !== 'LIBERADO_ATRASO';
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
    this.carregarSemana();
  }

  mudarSemana(data: string): void {
    if (!data) return;
    this.semanaSelecionada.set(obterSegundaFeira(data));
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
    this.rotinaService.solicitarReabertura(r.id, this.justificativaCtrl.value!).subscribe({
      next: () => {
        this.salvando.set(false);
        this.modalReaberturaAberto.set(false);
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
