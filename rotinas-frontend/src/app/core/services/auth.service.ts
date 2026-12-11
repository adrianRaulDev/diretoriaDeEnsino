import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Funcao, LoginResponse, Perfil } from '../models/api.models';

const STORAGE_KEY = 'rotinas_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private _user = signal<LoginResponse | null>(this.carregarDoStorage());

  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._user()?.token);
  readonly perfil = computed(() => this._user()?.perfil ?? null);

  login(email: string, senha: string) {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { email, senha })
      .pipe(
        tap((res) => {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(res));
          this._user.set(res);
        })
      );
  }

  solicitarAcesso(payload: {
    nome: string;
    email: string;
    senha: string;
    perfilSolicitado: Perfil;
    funcaoSolicitada?: Funcao | null;
    divisaoSolicitada?: string | null;
    observacao?: string;
  }) {
    return this.http.post<{ message: string }>(`${environment.apiUrl}/auth/solicitar-acesso`, payload);
  }

  alterarSenha(senhaAtual: string, novaSenha: string) {
    return this.http.patch<{ message: string }>(`${environment.apiUrl}/auth/alterar-senha`, {
      senhaAtual,
      novaSenha
    });
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return this._user()?.token ?? null;
  }

  hasAnyRole(perfis: Perfil[]): boolean {
    const atual = this.perfil();
    return !!atual && perfis.includes(atual);
  }

  rotaInicial(): string {
    return this.perfil() === 'SUPERVISOR' ? '/minha-rotina' : '/dashboard';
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
