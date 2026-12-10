import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EscolaResponse, ItemRotaDto, RotinaResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class RotinaService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/rotinas`;

  buscarOuCriarSemana(dataInicioSemana: string) {
    const params = new HttpParams().set('dataInicioSemana', dataInicioSemana);
    return this.http.get<RotinaResponse>(`${this.base}/minha-semana`, { params });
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

  solicitarReabertura(rotinaId: string, justificativa: string) {
    return this.http.post<void>(`${this.base}/${rotinaId}/solicitar-reabertura`, { justificativa });
  }

  liberarAtraso(rotinaId: string) {
    return this.http.post<void>(`${this.base}/${rotinaId}/liberar-atraso`, {});
  }
}
