import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../../core/services/admin.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ToastService } from '../../core/services/toast.service';
import {
  EscolaResponse,
  Funcao,
  Perfil,
  SolicitacaoAcessoResponse,
  UsuarioResponse
} from '../../core/models/api.models';

type AdminTab = 'USUARIOS' | 'ESCOLAS' | 'SOLICITACOES' | 'PRAZO' | 'EMAIL';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">CONFIGURAÇÕES DO SISTEMA</span>
        <h2>Administração</h2>
        <p class="subtitle">Gestão de usuários, matriz de escolas, solicitações, prazo semanal e e-mail SMTP</p>
      </div>
    </div>

    <div class="pill-tabs" style="margin-bottom: 1.25rem;">
      <button type="button" [class.active]="aba() === 'USUARIOS'" (click)="aba.set('USUARIOS')">
        Usuários ({{ usuarios().length }})
      </button>
      <button type="button" [class.active]="aba() === 'ESCOLAS'" (click)="aba.set('ESCOLAS')">
        Escolas e Vínculos ({{ escolas().length }})
      </button>
      <button type="button" [class.active]="aba() === 'SOLICITACOES'" (click)="aba.set('SOLICITACOES')">
        Solicitações de Acesso
        @if (pendentesCount() > 0) {
          <span class="badge-inline">{{ pendentesCount() }}</span>
        }
      </button>
      <button type="button" [class.active]="aba() === 'PRAZO'" (click)="abrirAbaPrazo()">
        Prazo Semanal & Meta
      </button>
      <button type="button" [class.active]="aba() === 'EMAIL'" (click)="abrirAbaEmail()">
        E-mail SMTP
      </button>
    </div>

    <!-- ABA 1: USUÁRIOS -->
    @if (aba() === 'USUARIOS') {
      <section class="card">
        <h3 style="margin-bottom:1rem;">Cadastrar Usuário</h3>
        <form [formGroup]="usuarioForm" (ngSubmit)="criarUsuario()" class="inline-form-grid">
          <div class="field">
            <label>Nome *</label>
            <input formControlName="nome" placeholder="Nome completo" />
          </div>
          <div class="field">
            <label>E-mail *</label>
            <input type="email" formControlName="email" placeholder="email@edu.br" />
          </div>
          <div class="field">
            <label>Senha * (mín. 6)</label>
            <input type="password" formControlName="senha" placeholder="••••••••" />
          </div>
          <div class="field">
            <label>Perfil *</label>
            <select formControlName="perfil">
              <option value="SUPERVISOR">Supervisor / Coordenador</option>
              <option value="DIRETOR_ENSINO">Diretor(a) de Ensino</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          @if (usuarioForm.controls.perfil.value === 'SUPERVISOR') {
            <div class="field">
              <label>Função *</label>
              <select formControlName="funcao">
                <option value="SUPERVISOR">Supervisor</option>
                <option value="COORDENADOR">Coordenador</option>
              </select>
            </div>
            <div class="field">
              <label>Divisão</label>
              <select formControlName="divisao">
                @for (div of divisoes; track div) {
                  <option [value]="div">{{ div }}</option>
                }
              </select>
            </div>
          }
          <div class="field" style="justify-content: flex-end;">
            <button class="btn-primary" type="submit" [disabled]="usuarioForm.invalid">Cadastrar</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h3 style="margin-bottom:1rem;">Usuários Cadastrados</h3>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil / Função</th>
                <th>Divisão</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (u of usuarios(); track u.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Nome"><strong>{{ u.nome }}</strong></td>
                  <td data-label="E-mail">{{ u.email }}</td>
                  <td data-label="Perfil">{{ u.perfil }} {{ u.funcao ? '(' + u.funcao + ')' : '' }}</td>
                  <td data-label="Divisão">
                    @if (u.perfil === 'SUPERVISOR') {
                      <select
                        class="inline-select"
                        [ngModel]="u.divisao || ''"
                        (ngModelChange)="alterarDivisaoUsuario(u, $event)"
                      >
                        <option value="">Sem divisão</option>
                        @for (div of divisoes; track div) {
                          <option [value]="div">{{ div }}</option>
                        }
                      </select>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td data-label="Status">
                    <span class="status-badge" [attr.data-status]="u.ativo ? 'ENTREGUE_NO_PRAZO' : 'ENTREGUE_FORA_DO_PRAZO'">
                      {{ u.ativo ? 'Ativo' : 'Inativo' }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ações">
                    <div class="actions-col" style="justify-content:flex-end;">
                      <button type="button" class="btn-xs btn-ghost" (click)="alternarStatusUsuario(u)">
                        {{ u.ativo ? 'Inativar' : 'Ativar' }}
                      </button>
                      <button type="button" class="btn-xs btn-warning" (click)="resetarSenha(u)">Resetar Senha</button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 2: ESCOLAS & MATRIZ DE VÍNCULOS (inspirada no protótipo Lovable) -->
    @if (aba() === 'ESCOLAS') {
      <section class="card">
        <h3 style="margin-bottom:1rem;">Nova Escola</h3>
        <form [formGroup]="escolaForm" (ngSubmit)="criarEscola()" class="inline-form-grid">
          <div class="field">
            <label>Nome da Escola *</label>
            <input formControlName="nome" placeholder="Ex: U.E. Gomes de Souza" />
          </div>
          <div class="field">
            <label>Endereço</label>
            <input formControlName="endereco" placeholder="Rua / Bairro" />
          </div>
          <div class="field" style="justify-content: flex-end;">
            <button class="btn-primary" type="submit" [disabled]="escolaForm.invalid">Cadastrar Escola</button>
          </div>
        </form>
      </section>

      <section class="card">
        <div class="section-header">
          <div>
            <h3>Matriz de Vinculação de Escolas</h3>
            <p class="muted table-sub">Marque ou desmarque as caixas para vincular escolas aos supervisores e coordenadores instantaneamente</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Responsável</th>
                @for (e of escolasAtivas(); track e.id) {
                  <th style="text-align:center;">{{ e.nome }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (u of supervisores(); track u.id) {
                <tr>
                  <td>
                    <strong>{{ u.nome }}</strong>
                    @if (u.divisao) {
                      <br /><span class="divisao-badge" style="margin-top:4px;">{{ u.divisao }}</span>
                    }
                  </td>
                  @for (e of escolasAtivas(); track e.id) {
                    <td style="text-align:center;">
                      <input
                        type="checkbox"
                        class="matrix-check"
                        [checked]="possuiEscola(u, e.id)"
                        (change)="alternarVinculoMatriz(u, e.id)"
                        [attr.aria-label]="'Vincular ' + e.nome + ' a ' + u.nome"
                      />
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="escolasAtivas().length + 1" class="empty-cell">
                    Cadastre supervisores ou coordenadores na aba Usuários.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <h3 style="margin-bottom:1rem;">Escolas Cadastradas</h3>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Escola</th>
                <th>Endereço</th>
                <th>Status</th>
                <th style="text-align:right;">Ação</th>
              </tr>
            </thead>
            <tbody>
              @for (e of escolas(); track e.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Escola"><strong>{{ e.nome }}</strong></td>
                  <td data-label="Endereço">{{ e.endereco || '—' }}</td>
                  <td data-label="Status">
                    <span class="status-badge" [attr.data-status]="e.ativa ? 'ENTREGUE_NO_PRAZO' : 'ENTREGUE_FORA_DO_PRAZO'">
                      {{ e.ativa ? 'Ativa' : 'Inativa' }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ação" style="text-align:right;">
                    <button type="button" class="btn-xs btn-ghost" (click)="alternarStatusEscola(e)">
                      {{ e.ativa ? 'Inativar' : 'Ativar' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 3: SOLICITAÇÕES DE ACESSO -->
    @if (aba() === 'SOLICITACOES') {
      <section class="card">
        <h3 style="margin-bottom:1rem;">Solicitações de Acesso</h3>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Solicitante</th>
                <th>Perfil / Função</th>
                <th>Divisão</th>
                <th>Observação</th>
                <th>Data</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (s of solicitacoes(); track s.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Solicitante">
                    <div>
                      <strong>{{ s.nome }}</strong><br />
                      <small class="muted">{{ s.email }}</small>
                    </div>
                  </td>
                  <td data-label="Perfil">{{ s.perfilSolicitado }} {{ s.funcaoSolicitada ? '(' + s.funcaoSolicitada + ')' : '' }}</td>
                  <td data-label="Divisão">{{ s.divisaoSolicitada || '—' }}</td>
                  <td data-label="Observação">{{ s.observacao || '—' }}</td>
                  <td class="tabular" data-label="Data">{{ s.criadoEm | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td data-label="Status">
                    <span
                      class="status-badge"
                      [attr.data-status]="s.status === 'APROVADA' ? 'ENTREGUE_NO_PRAZO' : (s.status === 'RECUSADA' ? 'ENTREGUE_FORA_DO_PRAZO' : 'AGUARDANDO_LIBERACAO')"
                    >
                      {{ s.status }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ações">
                    <div class="actions-col" style="justify-content:flex-end;">
                      @if (s.status === 'PENDENTE') {
                        <button type="button" class="btn-xs btn-success" (click)="aprovar(s)">Aprovar</button>
                        <button type="button" class="btn-xs btn-warning" (click)="recusar(s)">Recusar</button>
                      } @else {
                        <small class="muted">{{ s.motivoRecusa || 'Analisada' }}</small>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="empty-cell">Nenhuma solicitação registrada.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 4: PRAZO SEMANAL & META DE VISITAS (inspirada no protótipo Lovable) -->
    @if (aba() === 'PRAZO') {
      <section class="card" style="max-width:580px;">
        <h3 style="margin-bottom:1rem;">Prazo Limite Semanal e Meta de Visitas</h3>

        <div class="field-row">
          <div class="field">
            <label>Dia limite em relação à semana</label>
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
        </div>

        <div class="field">
          <label>Meta mensal de visitas por escola</label>
          <input type="number" min="1" max="30" [ngModel]="metaVisitas()" (ngModelChange)="metaVisitas.set(+$event)" />
        </div>

        <label class="check-row" style="margin-bottom:1.15rem;">
          <input type="checkbox" [ngModel]="aplicarRascunhos()" (ngModelChange)="aplicarRascunhos.set($event)" />
          Aplicar novo prazo também aos rascunhos abertos desta semana em diante
        </label>

        <button type="button" class="btn-primary" [disabled]="salvandoPrazo()" (click)="salvarPrazoEMeta()">
          {{ salvandoPrazo() ? 'Salvando...' : 'Salvar Configurações' }}
        </button>
      </section>
    }

    <!-- ABA 5: E-MAIL SMTP -->
    @if (aba() === 'EMAIL') {
      <section class="card">
        <div class="section-header">
          <div>
            <h3>Configuração de E-mail SMTP</h3>
            <p class="muted table-sub">
              Dispara e-mails automáticos ao enviar rotinas, solicitar reabertura, liberar atraso e aprovar contas.
            </p>
          </div>
          <div class="toolbar">
            <button type="button" class="btn-xs btn-ghost" (click)="aplicarPreset('GMAIL')">Preset Gmail</button>
            <button type="button" class="btn-xs btn-ghost" (click)="aplicarPreset('BREVO')">Preset Brevo</button>
            <button type="button" class="btn-xs btn-ghost" (click)="aplicarPreset('OUTLOOK')">Preset Outlook</button>
          </div>
        </div>

        <form [formGroup]="mailForm" (ngSubmit)="salvarEmail()">
          <label class="check-row" style="margin-bottom: 1rem;">
            <input type="checkbox" formControlName="ativo" />
            <strong>Ativar envio automático de e-mails SMTP</strong>
          </label>

          <div class="field-row">
            <div class="field">
              <label>Servidor Host SMTP</label>
              <input formControlName="host" placeholder="smtp.gmail.com" />
            </div>
            <div class="field">
              <label>Porta *</label>
              <input type="number" formControlName="porta" />
            </div>
          </div>

          <div class="field-row">
            <div class="field">
              <label>Usuário SMTP</label>
              <input formControlName="usuario" placeholder="seu-email@gmail.com" />
            </div>
            <div class="field">
              <label>
                Senha / App Password
                @if (senhaSmtpConfigurada()) {
                  <small class="muted">(já configurada — deixe em branco para manter)</small>
                }
              </label>
              <input type="password" formControlName="senha" placeholder="••••••••••••" />
            </div>
          </div>

          <div class="field-row">
            <div class="field">
              <label>E-mail do Remetente</label>
              <input type="email" formControlName="remetenteEmail" placeholder="nao-responda@edu.br" />
            </div>
            <div class="field">
              <label>Nome do Remetente *</label>
              <input formControlName="remetenteNome" placeholder="Sistema de Rotinas" />
            </div>
          </div>

          <div class="field">
            <label>URL Pública do Sistema (usada nos botões dos e-mails)</label>
            <input formControlName="appUrl" placeholder="https://diretoria-de-ensino-v2.vercel.app" />
          </div>

          <div class="toolbar" style="margin-bottom: 1rem;">
            <label class="check-row">
              <input type="checkbox" formControlName="usarTls" /> STARTTLS (porta 587)
            </label>
            <label class="check-row">
              <input type="checkbox" formControlName="usarSsl" /> SSL/TLS (porta 465)
            </label>
          </div>

          <button type="submit" class="btn-primary" [disabled]="mailForm.invalid || salvandoEmail()">
            {{ salvandoEmail() ? 'Salvando...' : 'Salvar Configuração SMTP' }}
          </button>
        </form>

        <hr class="divider" />

        <div class="test-mail-row">
          <div class="field" style="flex:1;margin:0;">
            <label>Testar envio de e-mail</label>
            <input
              type="email"
              [ngModel]="emailTeste()"
              (ngModelChange)="emailTeste.set($event)"
              placeholder="destinatario@exemplo.com"
            />
          </div>
          <button
            type="button"
            class="btn-success"
            [disabled]="!emailTeste() || testandoEmail()"
            (click)="enviarTesteEmail()"
          >
            {{ testandoEmail() ? 'Enviando...' : 'Enviar E-mail de Teste' }}
          </button>
        </div>
      </section>
    }
  `
})
export class AdminComponent implements OnInit {
  private fb = inject(FormBuilder);
  private adminService = inject(AdminService);
  private dashboardService = inject(DashboardService);
  private prefs = inject(AppPreferencesService);
  private toast = inject(ToastService);

  divisoes = ['Anos Iniciais', 'Anos Finais', 'Educação Especial', 'Educação Infantil', 'EJA', 'Geral'];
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

  aba = signal<AdminTab>('USUARIOS');
  usuarios = signal<UsuarioResponse[]>([]);
  escolas = signal<EscolaResponse[]>([]);
  solicitacoes = signal<SolicitacaoAcessoResponse[]>([]);

  prazoDiaOffset = signal(0);
  prazoHora = signal('12:00');
  metaVisitas = signal(this.prefs.visitGoal());
  aplicarRascunhos = signal(true);
  salvandoPrazo = signal(false);

  senhaSmtpConfigurada = signal(false);
  salvandoEmail = signal(false);
  testandoEmail = signal(false);
  emailTeste = signal('');

  pendentesCount = computed(() => this.solicitacoes().filter((s) => s.status === 'PENDENTE').length);
  supervisores = computed(() => this.usuarios().filter((u) => u.perfil === 'SUPERVISOR'));
  escolasAtivas = computed(() => this.escolas().filter((e) => e.ativa));

  escolaForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    endereco: ['']
  });

  usuarioForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
    perfil: ['SUPERVISOR' as Perfil, Validators.required],
    funcao: ['SUPERVISOR' as Funcao],
    divisao: ['Anos Iniciais']
  });

  mailForm = this.fb.nonNullable.group({
    ativo: [false],
    host: [''],
    porta: [587, [Validators.required, Validators.min(1), Validators.max(65535)]],
    usuario: [''],
    senha: [''],
    remetenteEmail: [''],
    remetenteNome: ['Sistema de Rotinas', Validators.required],
    usarTls: [true],
    usarSsl: [false],
    appUrl: ['https://diretoria-de-ensino-v2.vercel.app']
  });

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(): void {
    this.adminService.listarUsuarios().subscribe((u) => this.usuarios.set(u));
    this.adminService.listarEscolas().subscribe((e) => this.escolas.set(e));
    this.adminService.listarSolicitacoes().subscribe((s) => this.solicitacoes.set(s));
  }

  abrirAbaPrazo(): void {
    this.aba.set('PRAZO');
    this.metaVisitas.set(this.prefs.visitGoal());
    this.dashboardService.obterConfiguracaoPrazo().subscribe((cfg) => {
      this.prazoDiaOffset.set(cfg.diaOffset);
      this.prazoHora.set(cfg.horaLimite.slice(0, 5));
    });
  }

  salvarPrazoEMeta(): void {
    this.salvandoPrazo.set(true);
    this.prefs.setVisitGoal(this.metaVisitas());
    this.dashboardService
      .atualizarConfiguracaoPrazo({
        diaOffset: this.prazoDiaOffset(),
        horaLimite: this.prazoHora(),
        aplicarAosRascunhosAbertos: this.aplicarRascunhos()
      })
      .subscribe({
        next: () => {
          this.salvandoPrazo.set(false);
          this.toast.success('Prazo semanal e meta de visitas salvos!');
        },
        error: (err) => {
          this.salvandoPrazo.set(false);
          this.toast.error(err.error?.message || 'Erro ao salvar prazo.');
        }
      });
  }

  abrirAbaEmail(): void {
    this.aba.set('EMAIL');
    this.adminService.obterConfigEmail().subscribe((cfg) => {
      this.senhaSmtpConfigurada.set(cfg.senhaConfigurada);
      this.mailForm.patchValue({
        ativo: cfg.ativo,
        host: cfg.host ?? '',
        porta: cfg.porta,
        usuario: cfg.usuario ?? '',
        senha: '',
        remetenteEmail: cfg.remetenteEmail ?? '',
        remetenteNome: cfg.remetenteNome,
        usarTls: cfg.usarTls,
        usarSsl: cfg.usarSsl,
        appUrl: cfg.appUrl ?? window.location.origin
      });
    });
  }

  aplicarPreset(tipo: 'GMAIL' | 'BREVO' | 'OUTLOOK'): void {
    if (tipo === 'GMAIL') {
      this.mailForm.patchValue({ host: 'smtp.gmail.com', porta: 587, usarTls: true, usarSsl: false });
    } else if (tipo === 'BREVO') {
      this.mailForm.patchValue({ host: 'smtp-relay.brevo.com', porta: 587, usarTls: true, usarSsl: false });
    } else {
      this.mailForm.patchValue({ host: 'smtp.office365.com', porta: 587, usarTls: true, usarSsl: false });
    }
    this.toast.info(`Preset ${tipo} aplicado.`);
  }

  salvarEmail(): void {
    if (this.mailForm.invalid) return;
    this.salvandoEmail.set(true);
    const v = this.mailForm.getRawValue();
    this.adminService
      .atualizarConfigEmail({
        ativo: v.ativo,
        host: v.host || null,
        porta: Number(v.porta),
        usuario: v.usuario || null,
        senha: v.senha || null,
        remetenteEmail: v.remetenteEmail || null,
        remetenteNome: v.remetenteNome,
        usarTls: v.usarTls,
        usarSsl: v.usarSsl,
        appUrl: v.appUrl || null
      })
      .subscribe({
        next: (cfg) => {
          this.salvandoEmail.set(false);
          this.senhaSmtpConfigurada.set(cfg.senhaConfigurada);
          this.mailForm.patchValue({ senha: '' });
          this.toast.success('Configuração SMTP salva!');
        },
        error: (err) => {
          this.salvandoEmail.set(false);
          this.toast.error(err.error?.message || 'Erro ao salvar SMTP.');
        }
      });
  }

  enviarTesteEmail(): void {
    this.testandoEmail.set(true);
    this.adminService.testarEmail(this.emailTeste()).subscribe({
      next: (res) => {
        this.testandoEmail.set(false);
        this.toast.success(res.message);
      },
      error: (err) => {
        this.testandoEmail.set(false);
        this.toast.error(err.error?.message || 'Falha no envio de teste.');
      }
    });
  }

  criarEscola(): void {
    if (this.escolaForm.invalid) return;
    this.adminService.criarEscola(this.escolaForm.getRawValue()).subscribe({
      next: () => {
        this.escolaForm.reset();
        this.carregarDados();
        this.toast.success('Escola cadastrada!');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao cadastrar escola.')
    });
  }

  alternarStatusEscola(e: EscolaResponse): void {
    this.adminService
      .atualizarEscola(e.id, { nome: e.nome, endereco: e.endereco, ativa: !e.ativa })
      .subscribe(() => {
        this.carregarDados();
        this.toast.info(`Escola ${!e.ativa ? 'ativada' : 'inativada'}.`);
      });
  }

  possuiEscola(u: UsuarioResponse, escolaId: string): boolean {
    return u.escolas.some((e) => e.id === escolaId);
  }

  alternarVinculoMatriz(u: UsuarioResponse, escolaId: string): void {
    const atual = new Set(u.escolas.map((e) => e.id));
    if (atual.has(escolaId)) {
      atual.delete(escolaId);
    } else {
      atual.add(escolaId);
    }
    this.adminService.vincularEscolas(u.id, [...atual]).subscribe({
      next: (atualizado) => {
        this.usuarios.update((list) => list.map((x) => (x.id === u.id ? atualizado : x)));
        this.toast.success(`Vínculos de ${u.nome} atualizados.`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar vínculo.')
    });
  }

  criarUsuario(): void {
    if (this.usuarioForm.invalid) return;
    const v = this.usuarioForm.getRawValue();
    this.adminService
      .criarUsuario({
        nome: v.nome,
        email: v.email,
        senha: v.senha,
        perfil: v.perfil,
        funcao: v.perfil === 'SUPERVISOR' ? v.funcao : null,
        divisao: v.perfil === 'SUPERVISOR' ? v.divisao : null
      })
      .subscribe({
        next: () => {
          this.usuarioForm.reset({ perfil: 'SUPERVISOR', funcao: 'SUPERVISOR', divisao: 'Anos Iniciais' });
          this.carregarDados();
          this.toast.success('Usuário cadastrado!');
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao criar usuário.')
      });
  }

  alterarDivisaoUsuario(u: UsuarioResponse, novaDivisao: string): void {
    this.adminService
      .atualizarUsuario(u.id, {
        nome: u.nome,
        perfil: u.perfil,
        funcao: u.funcao ?? null,
        divisao: novaDivisao || null,
        ativo: u.ativo
      })
      .subscribe({
        next: (atualizado) => {
          this.usuarios.update((list) => list.map((x) => (x.id === u.id ? atualizado : x)));
          this.toast.success(`Divisão de ${u.nome} atualizada.`);
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar divisão.')
      });
  }

  alternarStatusUsuario(u: UsuarioResponse): void {
    this.adminService
      .atualizarUsuario(u.id, {
        nome: u.nome,
        perfil: u.perfil,
        funcao: u.funcao ?? null,
        divisao: u.divisao ?? null,
        ativo: !u.ativo
      })
      .subscribe(() => {
        this.carregarDados();
        this.toast.info(`Usuário ${!u.ativo ? 'ativado' : 'inativado'}.`);
      });
  }

  resetarSenha(u: UsuarioResponse): void {
    const nova = prompt(`Digite a nova senha temporária para ${u.nome} (mín. 6 caracteres):`);
    if (!nova || nova.length < 6) {
      if (nova !== null) this.toast.warning('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    this.adminService.resetarSenha(u.id, nova).subscribe({
      next: () => this.toast.success(`Senha de ${u.nome} atualizada!`),
      error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar senha.')
    });
  }

  aprovar(s: SolicitacaoAcessoResponse): void {
    this.adminService.aprovarSolicitacao(s.id).subscribe({
      next: () => {
        this.carregarDados();
        this.toast.success(`Acesso de ${s.nome} aprovado!`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao aprovar solicitação.')
    });
  }

  recusar(s: SolicitacaoAcessoResponse): void {
    const motivo = prompt(`Motivo da recusa para ${s.nome} (opcional):`) ?? '';
    this.adminService.recusarSolicitacao(s.id, motivo).subscribe({
      next: () => {
        this.carregarDados();
        this.toast.info(`Solicitação de ${s.nome} recusada.`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao recusar solicitação.')
    });
  }
}
