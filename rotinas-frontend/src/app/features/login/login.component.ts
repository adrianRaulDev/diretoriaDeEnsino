import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { CoordenacaoOpcaoDto, Funcao, Perfil } from '../../core/models/api.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="institutional-ribbon" aria-hidden="true"></div>

    <div class="login-shell">
      <aside class="login-brand-panel">
        <div class="login-brand-content">
          <div class="brand-lockup brand-lockup-light">
            <div class="brand-emblem brand-emblem-light">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 3 1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z"/></svg>
            </div>
            <div>
              <span class="brand">Diretoria de Ensino</span>
              <small class="brand-sub">Portal Institucional de Rotinas</small>
            </div>
          </div>

          <h1 class="login-hero-title">
            Acompanhamento pedagógico organizado, pontual e transparente.
          </h1>
          <p class="login-hero-desc">
            Centralize as rotas semanais de supervisores e coordenadores, acompanhe entregas em tempo real e emita relatórios consolidados em PDF e Excel.
          </p>

          <ul class="login-pillars">
            <li>
              <span class="pillar-dot dot-blue"></span>
              <span>Planejamento semanal estruturado em 10 turnos</span>
            </li>
            <li>
              <span class="pillar-dot dot-green"></span>
              <span>Indicadores de pontualidade e cobertura de visitas escolares</span>
            </li>
            <li>
              <span class="pillar-dot dot-yellow"></span>
              <span>Configuração flexível de prazos pela Diretoria de Ensino</span>
            </li>
            <li>
              <span class="pillar-dot dot-orange"></span>
              <span>Funcionamento offline em campo com sincronização automática</span>
            </li>
          </ul>
        </div>

        <div class="login-brand-footer">
          <div class="palette-bar" aria-hidden="true">
            <span class="seg-blue"></span>
            <span class="seg-green"></span>
            <span class="seg-yellow"></span>
            <span class="seg-orange"></span>
          </div>
          <small>Sistema de Gestão de Rotinas Semanais · Rede Municipal de Ensino</small>
        </div>
      </aside>

      <section class="login-form-panel">
        <div class="login-mobile-topbar">
          <div class="brand-lockup login-mobile-brand">
            <div class="brand-emblem">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 3 1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z"/></svg>
            </div>
            <div>
              <span class="brand">Diretoria de Ensino</span>
              <small class="brand-sub">Rotinas Semanais</small>
            </div>
          </div>

          <div class="login-top-actions">
            <button type="button" class="btn-icon" (click)="theme.toggle()" [title]="theme.theme() === 'light' ? 'Modo escuro executivo' : 'Modo claro institucional'">
            @if (theme.theme() === 'dark') {
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5v3m0 14v3M4.22 5.64l2.12 2.12m11.32 11.31 2.12 2.12M2 12h3m14 0h3M4.22 18.36l2.12-2.12m11.32-11.31 2.12-2.12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>
            } @else {
              <svg viewBox="0 0 24 24" class="ico"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            }
            </button>
          </div>
        </div>

        <div class="card login-card">
          <div class="login-card-header">
            <span class="eyebrow">ACESSO RESTRITO</span>
            <h2>{{ aba() === 'LOGIN' ? 'Entrar no Sistema' : 'Solicitar Acesso' }}</h2>
            <p class="muted">
              {{ aba() === 'LOGIN' ? 'Utilize seu e-mail institucional e senha.' : 'Preencha seus dados para análise do administrador.' }}
            </p>
          </div>

          <div class="segmented-control" role="tablist">
            <button type="button" role="tab" [class.active]="aba() === 'LOGIN'" (click)="trocarAba('LOGIN')">Entrar</button>
            <button type="button" role="tab" [class.active]="aba() === 'SOLICITAR'" (click)="trocarAba('SOLICITAR')">Solicitar Acesso</button>
          </div>

          @if (aba() === 'LOGIN') {
            <form [formGroup]="loginForm" (ngSubmit)="entrar()">
              <div class="field">
                <label>E-mail institucional</label>
                <input type="email" formControlName="email" placeholder="usuario@rotinas.edu.br" autocomplete="email" />
              </div>

              <div class="field">
                <label>Senha</label>
                <div class="password-input">
                  <input
                    [type]="mostrarSenha() ? 'text' : 'password'"
                    formControlName="senha"
                    placeholder="••••••••"
                    autocomplete="current-password"
                  />
                  <button type="button" class="btn-link toggle-pwd" (click)="mostrarSenha.set(!mostrarSenha())">
                    {{ mostrarSenha() ? 'Ocultar' : 'Mostrar' }}
                  </button>
                </div>
              </div>

              @if (erro()) {
                <div class="alert alert-danger">{{ erro() }}</div>
              }

              <button type="submit" class="btn-primary full btn-lg" [disabled]="carregando()">
                {{ carregando() ? 'Autenticando...' : 'Entrar no Portal' }}
              </button>
            </form>
          } @else {
            <form [formGroup]="solicitacaoForm" (ngSubmit)="enviarSolicitacao()">
              <div class="field">
                <label>Nome completo *</label>
                <input formControlName="nome" placeholder="Seu nome completo" />
              </div>
              <div class="field">
                <label>E-mail institucional *</label>
                <input type="email" formControlName="email" placeholder="seu.email@edu.br" />
              </div>
              <div class="field">
                <label>Defina sua senha * (mín. 6 caracteres)</label>
                <input type="password" formControlName="senha" placeholder="••••••••" />
              </div>
              <div class="field-row">
                <div class="field">
                  <label>Perfil *</label>
                  <select formControlName="perfilSolicitado">
                    <option value="SUPERVISOR">Supervisor / Coordenador</option>
                    <option value="DIRETOR_ENSINO">Diretor(a) de Ensino</option>
                  </select>
                </div>
                @if (solicitacaoForm.controls.perfilSolicitado.value === 'SUPERVISOR') {
                  <div class="field">
                    <label>Função *</label>
                    <select formControlName="funcaoSolicitada">
                      <option value="SUPERVISOR">Supervisor</option>
                      <option value="COORDENADOR">Coordenador</option>
                    </select>
                  </div>
                }
              </div>
              @if (solicitacaoForm.controls.perfilSolicitado.value === 'SUPERVISOR') {
                <div class="field">
                  <label>Coordenação</label>
                  <select formControlName="coordenacaoId">
                    <option value="">Selecione a coordenação...</option>
                    @for (c of coordenacoes(); track c.id) {
                      <option [value]="c.id">{{ c.nome }}</option>
                    }
                  </select>
                </div>
              }
              <div class="field">
                <label>Observação / Escolas que acompanha</label>
                <textarea rows="2" formControlName="observacao" placeholder="Opcional: informe sua lotação ou escolas..."></textarea>
              </div>

              @if (erro()) {
                <div class="alert alert-danger">{{ erro() }}</div>
              }

              <button type="submit" class="btn-primary full btn-lg" [disabled]="carregando() || solicitacaoForm.invalid">
                {{ carregando() ? 'Enviando...' : 'Enviar Solicitação' }}
              </button>
            </form>
          }
        </div>
      </section>
    </div>
  `
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  theme = inject(ThemeService);

  aba = signal<'LOGIN' | 'SOLICITAR'>('LOGIN');
  carregando = signal(false);
  mostrarSenha = signal(false);
  erro = signal<string | null>(null);
  coordenacoes = signal<CoordenacaoOpcaoDto[]>([]);

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', Validators.required]
  });

  solicitacaoForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
    perfilSolicitado: ['SUPERVISOR' as Perfil, Validators.required],
    funcaoSolicitada: ['SUPERVISOR' as Funcao],
    coordenacaoId: [''],
    observacao: ['']
  });

  ngOnInit(): void {
    this.auth.listarCoordenacoesPublicas().subscribe({
      next: (list) => {
        this.coordenacoes.set(list);
        if (list.length > 0 && !this.solicitacaoForm.controls.coordenacaoId.value) {
          this.solicitacaoForm.controls.coordenacaoId.setValue(list[0].id);
        }
      },
      error: () => {}
    });
  }

  trocarAba(nova: 'LOGIN' | 'SOLICITAR'): void {
    this.aba.set(nova);
    this.erro.set(null);
  }

  entrar(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);
    const { email, senha } = this.loginForm.getRawValue();

    this.auth.login(email, senha).subscribe({
      next: () => {
        this.carregando.set(false);
        this.toast.success('Sessão iniciada com sucesso.');
        this.router.navigate([this.auth.rotaInicial()]);
      },
      error: (err) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'Não foi possível autenticar.');
      }
    });
  }

  enviarSolicitacao(): void {
    if (this.solicitacaoForm.invalid) return;
    this.carregando.set(true);
    this.erro.set(null);
    const v = this.solicitacaoForm.getRawValue();

    this.auth.solicitarAcesso({
      nome: v.nome,
      email: v.email,
      senha: v.senha,
      perfilSolicitado: v.perfilSolicitado,
      funcaoSolicitada: v.perfilSolicitado === 'SUPERVISOR' ? v.funcaoSolicitada : null,
      coordenacaoId: v.perfilSolicitado === 'SUPERVISOR' && v.coordenacaoId ? v.coordenacaoId : null,
      observacao: v.observacao
    }).subscribe({
      next: (res) => {
        this.carregando.set(false);
        this.toast.success(res.message);
        this.solicitacaoForm.reset({
          perfilSolicitado: 'SUPERVISOR',
          funcaoSolicitada: 'SUPERVISOR',
          coordenacaoId: this.coordenacoes()[0]?.id ?? ''
        });
        this.aba.set('LOGIN');
      },
      error: (err) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'Erro ao registrar solicitação.');
      }
    });
  }
}
