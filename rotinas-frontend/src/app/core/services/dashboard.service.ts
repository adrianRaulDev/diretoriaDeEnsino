import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ConfiguracaoPrazo, DashboardSemanalResponse, VisitasEscolaMes } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private api = environment.apiUrl;

  obterResumoSemanal(dataInicioSemana: string) {
    const params = new HttpParams().set('dataInicioSemana', dataInicioSemana);
    return this.http.get<DashboardSemanalResponse>(`${this.api}/dashboard/semanal`, { params });
  }

  obterVisitasMensais(mes: number, ano: number) {
    const params = new HttpParams().set('mes', mes).set('ano', ano);
    return this.http.get<VisitasEscolaMes[]>(`${this.api}/dashboard/visitas-mensais`, { params });
  }

  obterConfiguracaoPrazo() {
    return this.http.get<ConfiguracaoPrazo>(`${this.api}/configuracoes/prazo`);
  }

  atualizarConfiguracaoPrazo(payload: {
    diaOffset: number;
    horaLimite: string;
    aplicarAosRascunhosAbertos: boolean;
  }) {
    return this.http.put<ConfiguracaoPrazo>(`${this.api}/configuracoes/prazo`, payload);
  }

  baixarIndividual(rotinaId: string, formato: 'pdf' | 'excel', nomeResponsavel: string) {
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    return this.http
      .get(`${this.api}/relatorios/rotina/${rotinaId}/${formato}`, { responseType: 'blob' })
      .subscribe((blob) => this.dispararDownload(blob, `rotina-${this.slug(nomeResponsavel)}.${ext}`));
  }

  baixarGeral(dataInicioSemana: string, formato: 'pdf' | 'excel') {
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    const params = new HttpParams().set('dataInicioSemana', dataInicioSemana);
    return this.http
      .get(`${this.api}/relatorios/geral/${formato}`, { params, responseType: 'blob' })
      .subscribe((blob) => this.dispararDownload(blob, `relatorio-geral-${dataInicioSemana}.${ext}`));
  }

  private dispararDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private slug(valor: string): string {
    return valor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  }
}
