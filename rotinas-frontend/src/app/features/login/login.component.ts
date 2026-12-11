import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { Funcao, Perfil } from '../../core/models/api.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="login-page">
      <div class="card login-card">
        <div class="login-top">
          <div class="brand-lockup">
            <span class="brand-dot"></span>
            <div>
              <span class="brand">ROTINAS<span class="brand-accent">.EDU</span></span>
              <small class="brand-sub">Diretoria de Ensino</small>
            </div>
          </div>
          <button type="button" class="btn-icon" (click)="theme.toggle()" title="Alternar tema">
            {{ theme.theme() === 'dark' ? '☀️' : '🌙' }}
          </button>
        </div>

        <div class="pill-tabs" style="margin: 1.25rem 0;">
          <button type="button" [class.active]="aba() === 'LOGIN'" (click)="aba.set('LOGIN')">Entrar</button>
          <button type="button" [class.active]="aba() === 'SOLICITAR'" (click)="aba.set('SOLICITAR')">Solicitar Acesso</button>
        </div>

        @if (aba() === 'LOGIN') {
          <form [formGroup]="loginForm" (ngSubmit)="entrar()">
            <div class="field">
              <label>E-mail institucional</label>
              <input type="email" formControlName="email" placeholder="usuario@rotinas.edu.br" />
            </div>

            <div class="field">
              <label>Senha</label>
              <input type="password" formControlName="senha" placeholder="••••••••" />
            </div>

            @if (erro()) {
              <div class="alert alert-danger">{{ erro() }}</div>
            }

            <button type="submit" class="btn-primary full" [disabled]="carregando()">
              {{ carregando() ? 'Entrando...' : 'Entrar no Sistema' }}
            </button>
          </form>
        } @else {
          <form [formGroup]="solicitacaoForm" (ngSubmit)="enviarSolicitacao()">
            <div class="field">
              <label>Nome completo *</label>
              <input formControlName="nome" placeholder="Seu nome completo" />
            </div>
            <div class="field">
              <label>E-mail *</label>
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
            <div class="field">
              <label>Observação / Escolas que acompanha</label>
              <textarea rows="2" formControlName="observacao" placeholder="Opcional: informe sua lotação ou escolas..."></textarea>
            </div>

            @if (erro()) {
              <div class="alert alert-danger">{{ erro() }}</div>
            }

            <button type="submit" class="btn-primary full" [disabled]="carregando() || solicitacaoForm.invalid">
              {{ carregando() ? 'Enviando...' : 'Enviar Solicitação de Acesso' }}
            </button>
          </form>
        }
      </div>
    </div>
  `
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  theme = inject(ThemeService);

  aba = signal<'LOGIN' | 'SOLICITAR'>('LOGIN');
  carregando = signal(false);
  erro = signal<string | null>(null);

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
    observacao: ['']
  });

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
        this.toast.success('Bem-vindo(a) de volta!');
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
      observacao: v.observacao
    }).subscribe({
      next: (res) => {
        this.carregando.set(false);
        this.toast.success(res.message);
        this.solicitacaoForm.reset({ perfilSolicitado: 'SUPERVISOR', funcaoSolicitada: 'SUPERVISOR' });
        this.aba.set('LOGIN');
      },
      error: (err) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'Erro ao registrar solicitação.');
      }
    });
  }
}
