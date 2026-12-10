import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { NotificacaoService } from '../core/services/notificacao.service';
import { RotinaService } from '../core/services/rotina.service';
import { NotificacaoResponse } from '../core/models/api.models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
  template: `
    <header class="topbar">
      <div class="topbar-left">
        <span class="brand">Gestão de Rotinas</span>
        <nav class="nav-links">
          @if (auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO'])) {
            <a routerLink="/dashboard" routerLinkActive="active">Dashboard</a>
          }
          @if (auth.hasAnyRole(['ADMIN', 'SUPERVISOR'])) {
            <a routerLink="/minha-rotina" routerLinkActive="active">Minha Rotina</a>
          }
          @if (auth.hasAnyRole(['ADMIN'])) {
            <a routerLink="/admin" routerLinkActive="active">Administração</a>
          }
        </nav>
      </div>

      <div class="topbar-right">
        <div class="notif-wrapper">
          <button class="btn-icon" (click)="alternarPainel()" title="Notificações">
            Notificações
            @if (notifService.naoLidas() > 0) {
              <span class="badge-count">{{ notifService.naoLidas() }}</span>
            }
          </button>

          @if (painelAberto()) {
            <div class="notif-panel">
              <div class="notif-header">
                <strong>Notificações</strong>
                <button class="btn-link" (click)="painelAberto.set(false)">Fechar</button>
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
                          Marcar lida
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
          {{ auth.user()?.nome }} <small>({{ auth.perfil() }})</small>
        </span>
        <button class="btn-outline-light" (click)="auth.logout()">Sair</button>
      </div>
    </header>

    <main class="container">
      <router-outlet />
    </main>
  `
})
export class ShellComponent implements OnInit {
  auth = inject(AuthService);
  notifService = inject(NotificacaoService);
  private rotinaService = inject(RotinaService);
  private destroyRef = inject(DestroyRef);

  painelAberto = signal(false);

  ngOnInit(): void {
    this.notifService.carregarContagem();
    interval(60_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.notifService.carregarContagem());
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
    this.rotinaService.liberarAtraso(n.rotinaId).subscribe(() => {
      if (!n.lida) this.notifService.marcarComoLida(n.id).subscribe();
      alert('Envio em atraso liberado com sucesso!');
    });
  }
}
