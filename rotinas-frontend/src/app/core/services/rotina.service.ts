import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EscolaResponse, ItemRotaDto, MeuHistoricoRotinaItem, RotinaResponse, RotinaVersaoResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class RotinaService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/rotinas`;

  buscarOuCriarSemana(dataInicioSemana: string) {
    const params = new HttpParams().set('dataInicioSemana', dataInicioSemana);
    return this.http.get<RotinaResponse>(`${this.base}/minha-semana`, { params });
  }

  listarMeuHistorico(ano?: number | null, status?: string | null) {
    let params = new HttpParams();
    if (ano) params = params.set('ano', String(ano));
    if (status) params = params.set('status', status);
    return this.http.get<MeuHistoricoRotinaItem[]>(`${this.base}/meu-historico`, { params });
  }

  buscarPorId(rotinaId: string) {
    return this.http.get<RotinaResponse>(`${this.base}/${rotinaId}`);
  }

  listarMinhasEscolas() {
    return this.http.get<EscolaResponse[]>(`${this.base}/minhas-escolas`);
  }

  salvarRascunho(rotinaId: string, itens: ItemRotaDto[]) {
    return this.http.put<RotinaResponse>(`${this.base}/${rotinaId}/rascunho`, { itens });
  }

  enviar(rotinaId: string) {
    return this.http.post<RotinaResponse>(`${this.base}/${rotinaId}/enviar`, {});
  }

  solicitarReabertura(rotinaId: string, justificativa: string, arquivoPdf?: File | null) {
    if (arquivoPdf) {
      const formData = new FormData();
      formData.append('justificativa', justificativa);
      formData.append('arquivo', arquivoPdf, arquivoPdf.name);
      return this.http.post<void>(`${this.base}/${rotinaId}/solicitar-reabertura`, formData);
    }
    return this.http.post<void>(`${this.base}/${rotinaId}/solicitar-reabertura`, { justificativa });
  }

  baixarJustificativaPdf(rotinaId: string) {
    return this.http.get(`${this.base}/${rotinaId}/justificativa-pdf`, { responseType: 'blob' });
  }

  liberarAtraso(rotinaId: string) {
    return this.http.post<void>(`${this.base}/${rotinaId}/liberar-atraso`, {});
  }

  solicitarEdicao(rotinaId: string, motivo: string) {
    return this.http.post<RotinaResponse>(`${this.base}/${rotinaId}/solicitar-edicao`, { motivo });
  }

  aprovarEdicao(rotinaId: string) {
    return this.http.post<void>(`${this.base}/${rotinaId}/aprovar-edicao`, {});
  }

  recusarEdicao(rotinaId: string, motivo?: string) {
    return this.http.post<void>(`${this.base}/${rotinaId}/recusar-edicao`, { motivo: motivo || null });
  }

  concluirEdicao(rotinaId: string, itens: ItemRotaDto[]) {
    return this.http.put<RotinaResponse>(`${this.base}/${rotinaId}/concluir-edicao`, { itens });
  }

  listarVersoes(rotinaId: string) {
    return this.http.get<RotinaVersaoResponse[]>(`${this.base}/${rotinaId}/versoes`);
  }
}
