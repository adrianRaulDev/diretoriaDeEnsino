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
        <h2>Minha Rotina Semanal</h2>
        <p class="muted">
          Responsável: <strong>{{ auth.user()?.nome }}</strong>
          @if (auth.user()?.funcao) { ({{ auth.user()?.funcao }}) }
        </p>
      </div>

      <div class="toolbar">
        <label class="inline-label">
          Semana (início):
          <input
            type="date"
            [ngModel]="semanaSelecionada()"
            (ngModelChange)="mudarSemana($event)"
          />
        </label>
      </div>
    </div>

    @if (rotina(); as r) {
      <div class="status-banner" [attr.data-status]="r.status">
        <div>
          <strong>Status: {{ r.statusLabel }}</strong>
          <span class="sep">|</span>
          <span>Prazo limite: {{ r.prazoLimite | date:'dd/MM/yyyy HH:mm' }}</span>
          @if (r.status === 'LIBERADO_ATRASO') {
            <p class="banner-note">
              Envio liberado pelo Diretor de Ensino. Ao concluir, a rotina será registrada como entregue fora do prazo.
            </p>
          }
          @if (r.status === 'AGUARDANDO_LIBERACAO') {
            <p class="banner-note">
              Solicitação enviada. Aguarde a liberação do Diretor de Ensino.
            </p>
          }
        </div>
      </div>

      @if (mensagem()) {
        <div class="alert" [class.alert-success]="!erroMensagem()" [class.alert-danger]="erroMensagem()">
          {{ mensagem() }}
        </div>
      }

      <div class="day-tabs">
        @for (dia of dias; track dia.codigo; let i = $index) {
          <button
            type="button"
            class="day-tab"
            [class.active]="diaAtivo() === i"
            [class.complete]="diaCompleto(i)"
            (click)="diaAtivo.set(i)"
          >
            {{ dia.label }}
            <small>{{ formatarDataBr(somarDias(r.dataInicioSemana, dia.offset)) }}</small>
          </button>
        }
      </div>

      <form [formGroup]="form">
        <div formArrayName="itens" class="turnos-grid">
          @for (turnoIdx of [diaAtivo() * 2, diaAtivo() * 2 + 1]; track turnoIdx) {
            <div class="card turno-card" [formGroupName]="turnoIdx">
              <div class="turno-header">
                <h3>
                  {{ dias[diaAtivo()].label }} —
                  {{ itens.at(turnoIdx).get('turno')?.value === 'MATUTINO' ? 'Turno Matutino' : 'Turno Vespertino' }}
                </h3>
                <span class="muted">
                  {{ formatarDataBr(itens.at(turnoIdx).get('dataAtividade')?.value) }}
                </span>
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
                  <label>Deslocamento *</label>
                  <select formControlName="deslocamento">
                    <option value="APLICA">APLICA</option>
                    <option value="NAO_SE_APLICA">NÃO SE APLICA</option>
                  </select>
                </div>
              </div>

              <div class="field">
                <label>Escola Vinculada (ou Outro Local)</label>
                <select
                  [value]="itens.at(turnoIdx).get('escolaId')?.value ?? 'OUTRO'"
                  [disabled]="bloqueado()"
                  (change)="aoSelecionarEscola(turnoIdx, $any($event.target).value)"
                >
                  <option value="OUTRO">-- Outro local (digitar abaixo) --</option>
                  @for (esc of escolas(); track esc.id) {
                    <option [value]="esc.id">{{ esc.nome }}</option>
                  }
                </select>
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
                <label>Descrição do que será desenvolvido * (mín. 10 caracteres)</label>
                <textarea
                  rows="4"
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

        <div class="form-footer">
          <div class="progress-text">
            Turnos completos: <strong>{{ turnosCompletos() }} / 10</strong>
          </div>

          @if (!bloqueado()) {
            <div class="footer-actions">
              <button type="button" class="btn-ghost" [disabled]="salvando()" (click)="salvarRascunho()">
                Salvar Rascunho
              </button>
              <button type="button" class="btn-primary" [disabled]="salvando()" (click)="enviarRotina()">
                {{ r.status === 'LIBERADO_ATRASO' ? 'Enviar com Atraso' : 'Enviar Rotina Semanal' }}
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
            <h3>Prazo Encerrado — Solicitar Reabertura</h3>
          </div>
          <p class="muted">
            O prazo de entrega desta semana já expirou. Informe uma justificativa para que o
            Diretor(a) de Ensino receba a notificação e libere o envio em atraso.
          </p>

          <div class="field">
            <label>Justificativa do atraso * (mín. 10 caracteres)</label>
            <textarea
              rows="4"
              [formControl]="justificativaCtrl"
              placeholder="Explique o motivo do atraso..."
            ></textarea>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-ghost" (click)="modalReaberturaAberto.set(false)">
              Cancelar
            </button>
            <button
              type="button"
              class="btn-warning"
              [disabled]="justificativaCtrl.invalid || salvando()"
              (click)="confirmarSolicitacaoReabertura()"
            >
              Enviar Solicitação ao Diretor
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
  auth = inject(AuthService);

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
  mensagem = signal<string | null>(null);
  erroMensagem = signal(false);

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
    this.rotinaService.listarMinhasEscolas().subscribe((list) => this.escolas.set(list));
    this.carregarSemana();
  }

  mudarSemana(data: string): void {
    if (!data) return;
    this.semanaSelecionada.set(obterSegundaFeira(data));
    this.carregarSemana();
  }

  carregarSemana(): void {
    this.mensagem.set(null);
    this.rotinaService.buscarOuCriarSemana(this.semanaSelecionada()).subscribe({
      next: (r) => {
        this.rotina.set(r);
        this.montarFormulario(r);
      },
      error: (err) => this.notificar(err.error?.message || 'Erro ao carregar rotina.', true)
    });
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

  diaCompleto(diaIndex: number): boolean {
    const m = this.itens.at(diaIndex * 2);
    const v = this.itens.at(diaIndex * 2 + 1);
    return !!m?.valid && !!v?.valid;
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
      this.notificar('Preencha ao menos um turno completo (local e descrição com 10+ caracteres) para salvar rascunho.', true);
      return;
    }

    this.salvando.set(true);
    this.rotinaService.salvarRascunho(r.id, itensPreenchidos).subscribe({
      next: (atualizada) => {
        this.salvando.set(false);
        this.rotina.set(atualizada);
        this.notificar('Rascunho salvo com sucesso.', false);
      },
      error: (err) => {
        this.salvando.set(false);
        this.notificar(err.error?.message || 'Erro ao salvar rascunho.', true);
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
      this.notificar('Preencha todos os 10 turnos (Segunda a Sexta, Matutino e Vespertino) antes de enviar.', true);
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
          this.montarFormulario(enviada);
          this.notificar(`Rotina enviada com sucesso (${enviada.statusLabel}).`, false);
        },
        error: (err) => {
          this.salvando.set(false);
          if (err.error?.code === 'PRAZO_EXPIRADO') {
            this.justificativaCtrl.reset('');
            this.modalReaberturaAberto.set(true);
          } else {
            this.notificar(err.error?.message || 'Erro ao enviar rotina.', true);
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
        this.notificar('Solicitação de reabertura enviada ao Diretor de Ensino.', false);
      },
      error: (err) => {
        this.salvando.set(false);
        this.notificar(err.error?.message || 'Erro ao solicitar reabertura.', true);
      }
    });
  }

  private notificar(msg: string, erro: boolean): void {
    this.mensagem.set(msg);
    this.erroMensagem.set(erro);
  }
}
