import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="login-page">
      <div class="card login-card">
        <h1>Sistema de Rotinas Semanais</h1>
        <p class="muted">Acesse com seu e-mail institucional</p>

        <form [formGroup]="form" (ngSubmit)="entrar()">
          <div class="field">
            <label>E-mail</label>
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
            {{ carregando() ? 'Entrando...' : 'Entrar' }}
          </button>
        </form>
      </div>
    </div>
  `
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  carregando = signal(false);
  erro = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', Validators.required]
  });

  entrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);
    const { email, senha } = this.form.getRawValue();

    this.auth.login(email, senha).subscribe({
      next: () => {
        this.carregando.set(false);
        this.router.navigate([this.auth.rotaInicial()]);
      },
      error: (err) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'Não foi possível autenticar.');
      }
    });
  }
}
