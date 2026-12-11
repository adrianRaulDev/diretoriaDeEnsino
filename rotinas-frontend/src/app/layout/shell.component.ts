import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { NotificacaoService } from '../core/services/notificacao.service';
import { RotinaService } from '../core/services/rotina.service';
import { ThemeService } from '../core/services/theme.service';
import { OfflineSyncService } from '../core/services/offline-sync.service';
import { ToastService } from '../core/services/toast.service';
import { NotificacaoResponse } from '../core/models/api.models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
  template: `
    <header class="topbar glass">
      <div class="topbar-left">
        <div class="brand-lockup">
          <span class="brand-dot"></span>
          <div>
            <span class="brand">ROTINAS<span class="brand-accent">.EDU</span></span>
            <small class="brand-sub">Diretoria de Ensino</small>
          </div>
        </div>

        <nav class="nav-links">
          @if (auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO'])) {
            <a routerLink="/dashboard" routerLinkActive="active">
              <svg viewBox="0 0 24 24" class="ico"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
              Dashboard
            </a>
          }
          @if (auth.hasAnyRole(['ADMIN', 'SUPERVISOR'])) {
            <a routerLink="/minha-rotina" routerLinkActive="active">
              <svg viewBox="0 0 24 24" class="ico"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10z"/></svg>
              Minha Rotina
            </a>
          }
          @if (auth.hasAnyRole(['ADMIN'])) {
            <a routerLink="/admin" routerLinkActive="active">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
              Admin
            </a>
          }
        </nav>
      </div>

      <div class="topbar-right">
        <!-- Status de conexão / Fila offline -->
        <button
          type="button"
          class="sync-pill"
          [class.offline]="!sync.online()"
          [class.pending]="sync.pendingCount() > 0"
          (click)="sync.processarFila()"
          [title]="sync.online() ? 'Conexão ativa' : 'Modo offline — dados salvos localmente'"
        >
          <span class="dot"></span>
          @if (!sync.online()) {
            Offline
          } @else if (sync.syncing()) {
            Sincronizando...
          } @else if (sync.pendingCount() > 0) {
            {{ sync.pendingCount() }} pendente(s)
          } @else {
            Online
          }
        </button>

        <button class="btn-icon" (click)="theme.toggle()" [title]="theme.theme() === 'dark' ? 'Tema Claro' : 'Tema Escuro'">
          @if (theme.theme() === 'dark') {
            <svg viewBox="0 0 24 24" class="ico"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5h0v3h0V2zm0 17h0v3h0v-3zM4.22 5.64l2.12 2.12M17.66 19.07l2.12 2.12M2 12h3m14 0h3M4.22 18.36l2.12-2.12M17.66 4.93l2.12-2.12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>
          } @else {
            <svg viewBox="0 0 24 24" class="ico"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          }
        </button>

        <div class="notif-wrapper">
          <button class="btn-icon" (click)="alternarPainel()" title="Notificações">
            <svg viewBox="0 0 24 24" class="ico"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5a6 6 0 1 0-12 0v5l-2 2v1h16v-1l-2-2z"/></svg>
            @if (notifService.naoLidas() > 0) {
              <span class="badge-count">{{ notifService.naoLidas() }}</span>
            }
          </button>

          @if (painelAberto()) {
            <div class="notif-panel">
              <div class="notif-header">
                <strong>Notificações</strong>
                <div class="notif-header-actions">
                  @if (notifService.naoLidas() > 0) {
                    <button class="btn-link" (click)="notifService.marcarTodasComoLidas().subscribe()">Ler todas</button>
                  }
                  <button class="btn-link" (click)="painelAberto.set(false)">Fechar</button>
                </div>
              </div>

              @if (notifService.lista().length === 0) {
                <p class="notif-empty">Nenhuma notificação recente.</p>
              }

              @for (n of notifService.lista(); track n.id) {
                <div class="notif-item" [class.unread]="!n.lida">
                  <p class="notif-msg">{{ n.mensagem }}</p>
                  <div class="notif-meta">
                    <small>{{ n.criadoEm | date:'dd/MM HH:mm' }}</small>
                    <div class="notif-actions">
                      @if (n.tipo === 'SOLICITACAO_REABERTURA' && n.rotinaId && auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO'])) {
                        <button class="btn-xs btn-primary" (click)="liberarPelaNotificacao(n)">
                          Liberar atraso
                        </button>
                      }
                      @if (!n.lida) {
                        <button class="btn-xs btn-ghost" (click)="notifService.marcarComoLida(n.id).subscribe()">
                          Lida
                        </button>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <span class="user-chip">
          <span class="avatar">{{ iniciais() }}</span>
          <span class="user-text">
            <strong>{{ auth.user()?.nome }}</strong>
            <small>{{ perfilLabel() }}</small>
          </span>
        </span>
        <button class="btn-ghost btn-sm" (click)="auth.logout()">Sair</button>
      </div>
    </header>

    <main class="container">
      <router-outlet />
    </main>

    <!-- Navegação flutuante mobile (inspirada no VOLT.FIT) -->
    <nav class="mobile-nav glass">
      @if (auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO'])) {
        <a routerLink="/dashboard" routerLinkActive="active">
          <svg viewBox="0 0 24 24" class="ico"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
          <span>Dashboard</span>
        </a>
      }
      @if (auth.hasAnyRole(['ADMIN', 'SUPERVISOR'])) {
        <a routerLink="/minha-rotina" routerLinkActive="active">
          <svg viewBox="0 0 24 24" class="ico"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10z"/></svg>
          <span>Rotina</span>
        </a>
      }
      @if (auth.hasAnyRole(['ADMIN'])) {
        <a routerLink="/admin" routerLinkActive="active">
          <svg viewBox="0 0 24 24" class="ico"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
          <span>Admin</span>
        </a>
      }
    </nav>
  `
})
export class ShellComponent implements OnInit {
  auth = inject(AuthService);
  notifService = inject(NotificacaoService);
  theme = inject(ThemeService);
  sync = inject(OfflineSyncService);
  private rotinaService = inject(RotinaService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  painelAberto = signal(false);

  ngOnInit(): void {
    this.notifService.carregarContagem();
    interval(60_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.notifService.carregarContagem());
  }

  iniciais(): string {
    const nome = this.auth.user()?.nome ?? 'U';
    return nome
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  }

  perfilLabel(): string {
    const p = this.auth.perfil();
    if (p === 'DIRETOR_ENSINO') return 'Diretor(a) de Ensino';
    if (p === 'SUPERVISOR') return this.auth.user()?.funcao ?? 'Supervisor';
    return 'Administrador';
  }

  alternarPainel(): void {
    const abrir = !this.painelAberto();
    this.painelAberto.set(abrir);
    if (abrir) {
      this.notifService.carregarLista().subscribe();
    }
  }

  liberarPelaNotificacao(n: NotificacaoResponse): void {
    if (!n.rotinaId) return;
    this.rotinaService.liberarAtraso(n.rotinaId).subscribe({
      next: () => {
        if (!n.lida) this.notifService.marcarComoLida(n.id).subscribe();
        this.toast.success('Envio em atraso liberado com sucesso!');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao liberar envio.')
    });
  }
}
