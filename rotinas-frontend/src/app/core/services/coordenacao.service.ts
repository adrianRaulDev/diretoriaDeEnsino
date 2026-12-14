import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CoordenacaoResponse, EnvioBlocoResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CoordenacaoService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/coordenacoes`;

  listar() {
    return this.http.get<CoordenacaoResponse[]>(this.base);
  }

  obterMinha() {
    return this.http.get<CoordenacaoResponse>(`${this.base}/minha`);
  }

  atualizarPrazoInterno(payload: {
    diaOffset: number;
    horaLimite: string;
    aplicarAosRascunhosAbertos: boolean;
  }) {
    return this.http.put<CoordenacaoResponse>(`${this.base}/minha/prazo-interno`, payload);
  }

  enviarMeuBloco(dataInicioSemana: string, observacao?: string | null) {
    return this.http.post<EnvioBlocoResponse>(`${this.base}/minha/enviar-bloco`, {
      dataInicioSemana,
      observacao: observacao || null
    });
  }
}
