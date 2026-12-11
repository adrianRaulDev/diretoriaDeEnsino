import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ItemRotaDto, SyncQueueItem } from '../models/api.models';
import { RotinaService } from './rotina.service';
import { ToastService } from './toast.service';

const QUEUE_KEY = 'rotinas_sync_queue_v1';
const DRAFT_PREFIX = 'rotinas_local_draft_';

@Injectable({ providedIn: 'root' })
export class OfflineSyncService {
  private rotinaService = inject(RotinaService);
  private toast = inject(ToastService);

  readonly online = signal<boolean>(navigator.onLine);
  readonly syncing = signal<boolean>(false);
  readonly pendingCount = signal<number>(this.lerFila().length);

  constructor() {
    window.addEventListener('online', () => {
      this.online.set(true);
      this.toast.info('Conexão restabelecida. Sincronizando pendências...');
      void this.processarFila();
    });
    window.addEventListener('offline', () => {
      this.online.set(false);
      this.toast.warning('Você está offline. Suas alterações serão salvas localmente.');
    });

    if (navigator.onLine && this.pendingCount() > 0) {
      void this.processarFila();
    }
  }

  salvarRascunhoLocal(semana: string, itens: ItemRotaDto[]): void {
    try {
      localStorage.setItem(DRAFT_PREFIX + semana, JSON.stringify({ updatedAt: new Date().toISOString(), itens }));
    } catch {
      // ignora quota cheia
    }
  }

  carregarRascunhoLocal(semana: string): { updatedAt: string; itens: ItemRotaDto[] } | null {
    try {
      const raw = localStorage.getItem(DRAFT_PREFIX + semana);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  limparRascunhoLocal(semana: string): void {
    localStorage.removeItem(DRAFT_PREFIX + semana);
  }

  enfileirarRascunho(rotinaId: string, dataInicioSemana: string, itens: ItemRotaDto[]): void {
    const fila = this.lerFila().filter((q) => q.rotinaId !== rotinaId);
    fila.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      rotinaId,
      dataInicioSemana,
      itens,
      queuedAt: new Date().toISOString()
    });
    this.gravarFila(fila);
    this.salvarRascunhoLocal(dataInicioSemana, itens);
  }

  async processarFila(): Promise<void> {
    if (!navigator.onLine || this.syncing()) return;
    const fila = this.lerFila();
    if (fila.length === 0) return;

    this.syncing.set(true);
    const restantes: SyncQueueItem[] = [];
    let sincronizados = 0;

    for (const item of fila) {
      try {
        await firstValueFrom(this.rotinaService.salvarRascunho(item.rotinaId, item.itens));
        this.limparRascunhoLocal(item.dataInicioSemana);
        sincronizados++;
      } catch {
        restantes.push(item);
      }
    }

    this.gravarFila(restantes);
    this.syncing.set(false);

    if (sincronizados > 0) {
      this.toast.success(`${sincronizados} rascunho(s) sincronizado(s) com o servidor!`);
    }
  }

  private lerFila(): SyncQueueItem[] {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      return raw ? (JSON.parse(raw) as SyncQueueItem[]) : [];
    } catch {
      return [];
    }
  }

  private gravarFila(fila: SyncQueueItem[]): void {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(fila));
    this.pendingCount.set(fila.length);
  }
}
