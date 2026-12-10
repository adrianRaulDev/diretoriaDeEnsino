import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EscolaResponse, Funcao, Perfil, UsuarioResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin`;

  listarUsuarios() {
    return this.http.get<UsuarioResponse[]>(`${this.base}/usuarios`);
  }

  criarUsuario(payload: {
    nome: string;
    email: string;
    senha: string;
    perfil: Perfil;
    funcao?: Funcao | null;
    escolasIds?: string[];
  }) {
    return this.http.post<UsuarioResponse>(`${this.base}/usuarios`, payload);
  }

  vincularEscolas(usuarioId: string, escolasIds: string[]) {
    return this.http.put<UsuarioResponse>(`${this.base}/usuarios/${usuarioId}/escolas`, { escolasIds });
  }

  listarEscolas() {
    return this.http.get<EscolaResponse[]>(`${this.base}/escolas`);
  }

  criarEscola(payload: { nome: string; endereco?: string }) {
    return this.http.post<EscolaResponse>(`${this.base}/escolas`, payload);
  }
}
