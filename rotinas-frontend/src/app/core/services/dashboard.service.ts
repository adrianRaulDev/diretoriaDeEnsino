import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  ConfiguracaoPrazo,
  DashboardSemanalResponse,
  FiltroRelatorioPeriodo,
  RelatorioPeriodoResumoResponse,
  VisitasEscolaMes
} from '../models/api.models';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private api = environment.apiUrl;

  obterResumoSemanal(dataInicioSemana: string, coordenacaoId?: string | null) {
    let params = new HttpParams().set('dataInicioSemana', dataInicioSemana);
    if (coordenacaoId && coordenacaoId !== 'TODAS') {
      params = params.set('coordenacaoId', coordenacaoId);
    }
    return this.http.get<DashboardSemanalResponse>(`${this.api}/dashboard/semanal`, { params });
  }

  obterVisitasMensais(mes: number, ano: number, coordenacaoId?: string | null) {
    let params = new HttpParams().set('mes', mes).set('ano', ano);
    if (coordenacaoId && coordenacaoId !== 'TODAS') {
      params = params.set('coordenacaoId', coordenacaoId);
    }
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

  obterResumoPeriodoRelatorio(filtro: FiltroRelatorioPeriodo) {
    const params = this.montarParamsPeriodo(filtro, false);
    return this.http.get<RelatorioPeriodoResumoResponse>(`${this.api}/relatorios/periodo/resumo`, { params });
  }

  baixarPeriodo(filtro: FiltroRelatorioPeriodo, formato: 'pdf' | 'excel') {
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    const params = this.montarParamsPeriodo(filtro, true);
    const sufixo = filtro.tipoPeriodo.toLowerCase();
    return this.http
      .get(`${this.api}/relatorios/periodo/${formato}`, { params, responseType: 'blob' })
      .subscribe({
        next: (blob) => this.dispararDownload(blob, `relatorio-${sufixo}-${filtro.ano}.${ext}`),
        error: () => this.toast.error('Não foi possível gerar o relatório para o período selecionado.')
      });
  }

  baixarIndividual(
    rotinaId: string,
    formato: 'pdf' | 'excel',
    nomeResponsavel: string,
    incluirHistorico = false
  ) {
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    const params = new HttpParams().set('incluirHistorico', String(incluirHistorico));
    return this.http
      .get(`${this.api}/relatorios/rotina/${rotinaId}/${formato}`, { params, responseType: 'blob' })
      .subscribe({
        next: (blob) => this.dispararDownload(blob, `rotina-${this.slug(nomeResponsavel)}.${ext}`),
        error: () => this.toast.error('Erro ao baixar relatório individual.')
      });
  }

  baixarGeral(
    dataInicioSemana: string,
    formato: 'pdf' | 'excel',
    opcoes?: { coordenacaoId?: string | null; divisao?: string; incluirHistorico?: boolean }
  ) {
    const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
    let params = new HttpParams().set('dataInicioSemana', dataInicioSemana);
    if (opcoes?.coordenacaoId && opcoes.coordenacaoId !== 'TODAS') {
      params = params.set('coordenacaoId', opcoes.coordenacaoId);
    } else if (opcoes?.divisao && opcoes.divisao !== 'TODAS') {
      params = params.set('divisao', opcoes.divisao);
    }
    if (opcoes?.incluirHistorico) {
      params = params.set('incluirHistorico', 'true');
    }
    return this.http
      .get(`${this.api}/relatorios/geral/${formato}`, { params, responseType: 'blob' })
      .subscribe({
        next: (blob) => this.dispararDownload(blob, `relatorio-geral-${dataInicioSemana}.${ext}`),
        error: () => this.toast.error('Erro ao gerar relatório geral consolidado.')
      });
  }

  private montarParamsPeriodo(filtro: FiltroRelatorioPeriodo, incluirHistorico: boolean): HttpParams {
    let params = new HttpParams()
      .set('tipoPeriodo', filtro.tipoPeriodo)
      .set('ano', String(filtro.ano))
      .set('apenasEditadas', String(filtro.apenasEditadas));

    if (filtro.numeroPeriodo != null) {
      params = params.set('numeroPeriodo', String(filtro.numeroPeriodo));
    }
    if (filtro.tipoPeriodo === 'SEMANAL' && filtro.dataInicio) {
      params = params.set('dataInicio', filtro.dataInicio);
    }
    if (filtro.tipoPeriodo === 'PERSONALIZADO') {
      if (filtro.dataInicio) params = params.set('dataInicio', filtro.dataInicio);
      if (filtro.dataFim) params = params.set('dataFim', filtro.dataFim);
    }
    if (filtro.coordenacaoId && filtro.coordenacaoId !== 'TODAS') {
      params = params.set('coordenacaoId', filtro.coordenacaoId);
    } else if (filtro.divisao && filtro.divisao !== 'TODAS') {
      params = params.set('divisao', filtro.divisao);
    }
    if (filtro.status) {
      params = params.set('status', filtro.status);
    }
    if (incluirHistorico) {
      params = params.set('incluirHistorico', String(filtro.incluirHistorico));
    }
    return params;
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
