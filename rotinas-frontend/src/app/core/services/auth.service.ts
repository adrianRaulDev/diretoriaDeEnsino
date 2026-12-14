import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginResponse, PerfilOuRole } from '../models/api.models';

const STORAGE_KEY = 'rotinas_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private _user = signal<LoginResponse | null>(this.carregarDoStorage());

  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._user()?.token);
  readonly perfil = computed(() => this._user()?.perfil ?? null);
  readonly isCoordenador = computed(
    () => this._user()?.perfil === 'SUPERVISOR' && this._user()?.funcao === 'COORDENADOR'
  );
  readonly isGestorDiretoria = computed(
    () => this._user()?.perfil === 'ADMIN' || this._user()?.perfil === 'DIRETOR_ENSINO'
  );
  readonly deveExibirAlertaSenha = computed(
    () => !!this._user()?.precisaTrocarSenha && !this._user()?.ocultarAlertaTrocaSenha
  );

  login(email: string, senha: string) {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { email, senha })
      .pipe(
        tap((res) => {
          this.salvarNoStorage(res);
        })
      );
  }

  solicitarRecuperacaoSenha(email: string, observacao?: string) {
    return this.http.post<{ message: string }>(`${environment.apiUrl}/auth/esqueci-senha`, {
      email,
      observacao: observacao?.trim() || null
    });
  }

  alterarSenha(senhaAtual: string, novaSenha: string) {
    return this.http
      .patch<{ message: string }>(`${environment.apiUrl}/auth/alterar-senha`, {
        senhaAtual,
        novaSenha
      })
      .pipe(
        tap(() => {
          const atual = this._user();
          if (atual) {
            this.salvarNoStorage({
              ...atual,
              precisaTrocarSenha: false,
              ocultarAlertaTrocaSenha: false
            });
          }
        })
      );
  }

  ocultarAlertaTrocaSenha() {
    return this.http
      .patch<void>(`${environment.apiUrl}/auth/ocultar-alerta-senha`, {})
      .pipe(
        tap(() => {
          const atual = this._user();
          if (atual) {
            this.salvarNoStorage({
              ...atual,
              ocultarAlertaTrocaSenha: true
            });
          }
        })
      );
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return this._user()?.token ?? null;
  }

  hasAnyRole(perfis: PerfilOuRole[]): boolean {
    const atual = this.perfil();
    if (!atual) return false;
    if (perfis.includes(atual)) return true;
    if (perfis.includes('COORDENADOR') && this.isCoordenador()) return true;
    return false;
  }

  rotaInicial(): string {
    if (this.isGestorDiretoria() || this.isCoordenador()) {
      return '/dashboard';
    }
    return '/minha-rotina';
  }

  private salvarNoStorage(res: LoginResponse): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(res));
    this._user.set(res);
  }

  private carregarDoStorage(): LoginResponse | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LoginResponse) : null;
    } catch {
      return null;
    }
  }
}
