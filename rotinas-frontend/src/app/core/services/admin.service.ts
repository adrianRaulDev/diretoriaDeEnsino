import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  CoordenacaoResponse,
  EscolaResponse,
  Funcao,
  Perfil,
  RecuperacaoSenhaResponse,
  UsuarioResponse
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin`;

  listarCoordenacoes() {
    return this.http.get<CoordenacaoResponse[]>(`${this.base}/coordenacoes`);
  }

  criarCoordenacao(payload: {
    nome: string;
    coordenadorId?: string | null;
    prazoInternoDiaOffset?: number;
    prazoInternoHora?: string;
    ativa?: boolean;
  }) {
    return this.http.post<CoordenacaoResponse>(`${this.base}/coordenacoes`, payload);
  }

  atualizarCoordenacao(id: string, payload: {
    nome: string;
    coordenadorId?: string | null;
    prazoInternoDiaOffset?: number;
    prazoInternoHora?: string;
    ativa?: boolean;
  }) {
    return this.http.put<CoordenacaoResponse>(`${this.base}/coordenacoes/${id}`, payload);
  }

  excluirCoordenacao(coordenacaoId: string) {
    return this.http.delete<void>(`${this.base}/coordenacoes/${coordenacaoId}`);
  }

  listarUsuarios() {
    return this.http.get<UsuarioResponse[]>(`${this.base}/usuarios`);
  }

  criarUsuario(payload: {
    nome: string;
    email: string;
    senha?: string | null;
    perfil: Perfil;
    funcao?: Funcao | null;
    coordenacaoId?: string | null;
    divisao?: string | null;
    escolasIds?: string[];
  }) {
    return this.http.post<UsuarioResponse>(`${this.base}/usuarios`, payload);
  }

  atualizarUsuario(usuarioId: string, payload: {
    nome: string;
    perfil: Perfil;
    funcao?: Funcao | null;
    coordenacaoId?: string | null;
    divisao?: string | null;
    ativo: boolean;
  }) {
    return this.http.put<UsuarioResponse>(`${this.base}/usuarios/${usuarioId}`, payload);
  }

  resetarSenha(usuarioId: string, novaSenha: string) {
    return this.http.patch<void>(`${this.base}/usuarios/${usuarioId}/senha`, { novaSenha });
  }

  excluirUsuario(usuarioId: string) {
    return this.http.delete<void>(`${this.base}/usuarios/${usuarioId}`);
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

  atualizarEscola(escolaId: string, payload: { nome: string; endereco?: string; ativa: boolean }) {
    return this.http.put<EscolaResponse>(`${this.base}/escolas/${escolaId}`, payload);
  }

  excluirEscola(escolaId: string) {
    return this.http.delete<void>(`${this.base}/escolas/${escolaId}`);
  }

  listarRecuperacoesSenha() {
    return this.http.get<RecuperacaoSenhaResponse[]>(`${this.base}/recuperacoes-senha`);
  }

  aprovarRecuperacaoSenha(id: string) {
    return this.http.post<RecuperacaoSenhaResponse>(`${this.base}/recuperacoes-senha/${id}/aprovar`, {});
  }

  recusarRecuperacaoSenha(id: string, motivo?: string) {
    return this.http.post<void>(`${this.base}/recuperacoes-senha/${id}/recusar`, { motivo: motivo || null });
  }
}
