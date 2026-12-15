import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ConfiguracaoPrazo } from '../models/api.models';
import { obterSegundaFeira, somarDias } from '../utils/date.util';

const VISIT_GOAL_KEY = 'rotinas_visit_goal_v1';

@Injectable({ providedIn: 'root' })
export class AppPreferencesService {
  private http = inject(HttpClient);

  readonly semana = signal<string>(obterSegundaFeira());
  readonly visitGoal = signal<number>(this.loadVisitGoal());
  readonly aguardandoLiberacaoCount = signal<number>(0);
  readonly prazoDiaOffset = signal<number | null>(null);

  readonly entregaAntecipada = computed(() => (this.prazoDiaOffset() ?? 0) < 0);
  readonly semanaPadrao = computed(() =>
    this.entregaAntecipada() ? somarDias(obterSegundaFeira(), 7) : obterSegundaFeira()
  );

  private usuarioEscolheuSemana = false;
  private prazoCarregado = false;
  private carregandoPrazo$: Observable<number> | null = null;

  sincronizarSemanaInicial(): Observable<string> {
    return this.carregarDiaOffset().pipe(
      map(() => {
        if (!this.usuarioEscolheuSemana) {
          this.semana.set(this.semanaPadrao());
        }
        return this.semana();
      })
    );
  }

  resolverSemanaPadrao(): Observable<string> {
    return this.carregarDiaOffset().pipe(map(() => this.semanaPadrao()));
  }

  selecionarSemana(data: string): void {
    if (!data) return;
    this.usuarioEscolheuSemana = true;
    this.semana.set(obterSegundaFeira(data));
  }

  navegarSemana(deltaDias: number): void {
    this.usuarioEscolheuSemana = true;
    this.semana.set(somarDias(this.semana(), deltaDias));
  }

  voltarParaSemanaPadrao(): void {
    this.usuarioEscolheuSemana = false;
    this.semana.set(this.semanaPadrao());
  }

  atualizarDiaOffset(diaOffset: number): void {
    this.prazoDiaOffset.set(diaOffset);
    this.prazoCarregado = true;
    if (!this.usuarioEscolheuSemana) {
      this.semana.set(this.semanaPadrao());
    }
  }

  resetarSessao(): void {
    this.usuarioEscolheuSemana = false;
    this.prazoCarregado = false;
    this.carregandoPrazo$ = null;
    this.prazoDiaOffset.set(null);
    this.semana.set(obterSegundaFeira());
  }

  descreverRelacaoSemana(segundaIso: string): string | null {
    const atual = obterSegundaFeira();
    const proxima = somarDias(atual, 7);
    const anterior = somarDias(atual, -7);
    if (segundaIso === proxima) {
      return this.entregaAntecipada() ? 'Próxima semana · entrega ativa' : 'Próxima semana';
    }
    if (segundaIso === atual) {
      return this.entregaAntecipada() ? 'Semana atual (em execução)' : 'Semana atual';
    }
    if (segundaIso === anterior) {
      return 'Semana anterior';
    }
    return null;
  }

  setVisitGoal(goal: number): void {
    const valid = Math.max(1, Math.min(30, Math.round(Number(goal) || 4)));
    this.visitGoal.set(valid);
    localStorage.setItem(VISIT_GOAL_KEY, String(valid));
  }

  private carregarDiaOffset(): Observable<number> {
    if (this.prazoCarregado) {
      return of(this.prazoDiaOffset() ?? 0);
    }
    if (!this.carregandoPrazo$) {
      this.carregandoPrazo$ = this.http
        .get<ConfiguracaoPrazo>(`${environment.apiUrl}/configuracoes/prazo`)
        .pipe(
          map((cfg) => cfg.diaOffset ?? 0),
          tap((offset) => {
            this.prazoDiaOffset.set(offset);
            this.prazoCarregado = true;
          }),
          catchError(() => {
            this.prazoDiaOffset.set(0);
            this.prazoCarregado = true;
            return of(0);
          }),
          finalize(() => {
            this.carregandoPrazo$ = null;
          }),
          shareReplay(1)
        );
    }
    return this.carregandoPrazo$;
  }

  private loadVisitGoal(): number {
    const raw = localStorage.getItem(VISIT_GOAL_KEY);
    const num = raw ? Number(raw) : 4;
    return Number.isFinite(num) && num >= 1 ? num : 4;
  }
}
