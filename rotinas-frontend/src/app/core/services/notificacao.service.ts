import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NotificacaoResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class NotificacaoService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/notificacoes`;

  readonly lista = signal<NotificacaoResponse[]>([]);
  readonly naoLidas = signal<number>(0);

  carregarContagem() {
    this.http.get<{ total: number }>(`${this.base}/nao-lidas/contagem`)
      .subscribe({ next: (res) => this.naoLidas.set(res.total), error: () => {} });
  }

  carregarLista() {
    return this.http.get<NotificacaoResponse[]>(this.base).pipe(
      tap((items) => {
        this.lista.set(items);
        this.naoLidas.set(items.filter((i) => !i.lida).length);
      })
    );
  }

  marcarComoLida(id: string) {
    return this.http.patch<void>(`${this.base}/${id}/lida`, {}).pipe(
      tap(() => {
        this.lista.update((arr) => arr.map((n) => (n.id === id ? { ...n, lida: true } : n)));
        this.naoLidas.update((v) => Math.max(0, v - 1));
      })
    );
  }

  marcarTodasComoLidas() {
    return this.http.patch<void>(`${this.base}/todas-lidas`, {}).pipe(
      tap(() => {
        this.lista.update((arr) => arr.map((n) => ({ ...n, lida: true })));
        this.naoLidas.set(0);
      })
    );
  }
}
