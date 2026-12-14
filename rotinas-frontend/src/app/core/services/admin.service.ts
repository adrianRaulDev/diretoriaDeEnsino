import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  CoordenacaoResponse,
  EscolaResponse,
  Funcao,
  MailSettingsResponse,
  Perfil,
  SolicitacaoAcessoResponse,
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
    senha: string;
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

  listarSolicitacoes() {
    return this.http.get<SolicitacaoAcessoResponse[]>(`${this.base}/solicitacoes`);
  }

  aprovarSolicitacao(id: string, escolasIds: string[] = []) {
    return this.http.post<UsuarioResponse>(`${this.base}/solicitacoes/${id}/aprovar`, { escolasIds });
  }

  recusarSolicitacao(id: string, motivo?: string) {
    return this.http.post<void>(`${this.base}/solicitacoes/${id}/recusar`, { motivo });
  }

  obterConfigEmail() {
    return this.http.get<MailSettingsResponse>(`${this.base}/email`);
  }

  atualizarConfigEmail(payload: {
    ativo: boolean;
    host: string | null;
    porta: number;
    usuario: string | null;
    senha: string | null;
    remetenteEmail: string | null;
    remetenteNome: string;
    usarTls: boolean;
    usarSsl: boolean;
    appUrl: string | null;
  }) {
    return this.http.put<MailSettingsResponse>(`${this.base}/email`, payload);
  }

  testarEmail(destinatario: string) {
    return this.http.post<{ message: string }>(`${this.base}/email/testar`, { destinatario });
  }
}
