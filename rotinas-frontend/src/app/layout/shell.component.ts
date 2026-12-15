import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { AdminService } from '../core/services/admin.service';
import { NotificacaoService } from '../core/services/notificacao.service';
import { RotinaService } from '../core/services/rotina.service';
import { DashboardService } from '../core/services/dashboard.service';
import { AppPreferencesService } from '../core/services/app-preferences.service';
import { ThemeService } from '../core/services/theme.service';
import { OfflineSyncService } from '../core/services/offline-sync.service';
import { ToastService } from '../core/services/toast.service';
import { SupportWidgetComponent } from '../shared/support-widget.component';
import { NotificacaoResponse } from '../core/models/api.models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, DatePipe, SupportWidgetComponent],
  template: `
    <div class="institutional-ribbon no-print" aria-hidden="true"></div>

    <div class="app-layout" [class.sidebar-collapsed]="sidebarRecolhida()">
      @if (menuMobileAberto()) {
        <div class="sidebar-backdrop no-print" (click)="menuMobileAberto.set(false)"></div>
      }

      <aside class="sidebar no-print" [class.mobile-open]="menuMobileAberto()">
        <div class="sidebar-header">
          <div class="brand-emblem-side" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="ico"><path d="M12 3 1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z"/></svg>
          </div>
          <div class="sidebar-brand-text">
            <strong>Rotas Escolares</strong>
            <small>Diretoria de Ensino</small>
          </div>
        </div>

        <div class="sidebar-section-label">
          {{ perfilLabel() }}
          @if (auth.user()?.coordenacaoNome) {
            <span class="sidebar-coord-sub">{{ auth.user()?.coordenacaoNome }}</span>
          }
        </div>

        <nav class="sidebar-nav" aria-label="Menu principal">
          @if (auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])) {
            <a routerLink="/dashboard" routerLinkActive="active" (click)="menuMobileAberto.set(false)" [title]="auth.isCoordenador() ? 'Painel da Coordenação' : 'Dashboard'">
              <svg viewBox="0 0 24 24" class="ico"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
              <span class="nav-label">{{ auth.isCoordenador() ? 'Painel da Coordenação' : 'Dashboard' }}</span>
            </a>
          }
          @if (auth.hasAnyRole(['ADMIN', 'SUPERVISOR'])) {
            <a routerLink="/minha-rotina" routerLinkActive="active" (click)="menuMobileAberto.set(false)" title="Preencher Rotina">
              <svg viewBox="0 0 24 24" class="ico"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10z"/></svg>
              <span class="nav-label">Preencher Rotina</span>
            </a>
            <a routerLink="/meu-historico" routerLinkActive="active" (click)="menuMobileAberto.set(false)" title="Meu Histórico">
              <svg viewBox="0 0 24 24" class="ico"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg>
              <span class="nav-label">Meu Histórico</span>
            </a>
          }
          @if (auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])) {
            <a routerLink="/frequencia" routerLinkActive="active" (click)="menuMobileAberto.set(false)" title="Frequência de Visitas">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
              <span class="nav-label">Frequência de Visitas</span>
            </a>
            <a routerLink="/solicitacoes" routerLinkActive="active" (click)="menuMobileAberto.set(false)" title="Solicitações">
              <svg viewBox="0 0 24 24" class="ico"><path d="M12 2 1 21h22L12 2zm1 14h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>
              <span class="nav-label">Solicitações</span>
              @if (prefs.aguardandoLiberacaoCount() > 0) {
                <span class="sidebar-badge">{{ prefs.aguardandoLiberacaoCount() }}</span>
              }
            </a>
            <a routerLink="/relatorios" routerLinkActive="active" (click)="menuMobileAberto.set(false)" title="Relatórios">
              <svg viewBox="0 0 24 24" class="ico"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 15h8v2H8v-2zm0-4h8v2H8v-2z"/></svg>
              <span class="nav-label">Relatórios</span>
            </a>
          }
          @if (auth.hasAnyRole(['ADMIN'])) {
            <a routerLink="/admin" routerLinkActive="active" (click)="menuMobileAberto.set(false)" title="Administração">
              <svg viewBox="0 0 24 24" class="ico"><path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54A.49.49 0 0 0 13.9 2h-3.8a.49.49 0 0 0-.49.42l-.36 2.54c-.58.23-1.12.54-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.5.4 1.05.72 1.63.94l.36 2.54c.05.24.25.42.49.42h3.8c.24 0 .44-.18.49-.42l.36-2.54c.58-.23 1.13-.54 1.63-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>
              <span class="nav-label">Administração</span>
            </a>
          }
        </nav>

        <div class="sidebar-footer">
          <div class="palette-bar" style="max-width:100%;" aria-hidden="true">
            <span class="seg-blue"></span>
            <span class="seg-green"></span>
            <span class="seg-yellow"></span>
            <span class="seg-orange"></span>
          </div>
          <small class="sidebar-brand-text">Secretaria de Educação</small>
        </div>
      </aside>

      <div class="app-main-wrap">
        <header class="topbar glass no-print">
          <div class="topbar-bar">
            <div class="topbar-left">
              <button
                type="button"
                class="btn-icon desktop-only"
                (click)="sidebarRecolhida.set(!sidebarRecolhida())"
                title="Recolher / expandir menu lateral"
              >
                <svg viewBox="0 0 24 24" class="ico"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/></svg>
              </button>
              <button
                type="button"
                class="btn-icon mobile-only"
                (click)="menuMobileAberto.set(!menuMobileAberto())"
                title="Abrir menu"
              >
                <svg viewBox="0 0 24 24" class="ico"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/></svg>
              </button>
              <span class="topbar-title-mobile">Rotas Escolares</span>
            </div>

            <div class="topbar-right">
              <button
                type="button"
                class="sync-pill"
                [class.offline]="!sync.online()"
                [class.pending]="sync.pendingCount() > 0"
                (click)="sync.processarFila()"
                [title]="sync.online() ? 'Conexão ativa' : 'Modo offline — dados salvos localmente'"
              >
                <span class="dot"></span>
                <span class="sync-label">
                  @if (!sync.online()) {
                    Offline
                  } @else if (sync.syncing()) {
                    Sincronizando...
                  } @else if (sync.pendingCount() > 0) {
                    {{ sync.pendingCount() }} pendente(s)
                  } @else {
                    Conectado
                  }
                </span>
              </button>

              <button
                type="button"
                class="btn-icon"
                (click)="theme.toggle()"
                [title]="theme.theme() === 'light' ? 'Modo escuro executivo' : 'Modo claro institucional'"
              >
                @if (theme.theme() === 'dark') {
                  <svg viewBox="0 0 24 24" class="ico"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5v3m0 14v3M4.22 5.64l2.12 2.12m11.32 11.31 2.12 2.12M2 12h3m14 0h3M4.22 18.36l2.12-2.12m11.32-11.31 2.12-2.12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>
                } @else {
                  <svg viewBox="0 0 24 24" class="ico"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                }
              </button>

              <div class="notif-wrapper">
                <button type="button" class="btn-icon" (click)="alternarPainel()" title="Notificações">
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
                          <button type="button" class="btn-link" (click)="notifService.marcarTodasComoLidas().subscribe()">Marcar como lidas</button>
                        }
                        <button type="button" class="btn-link" (click)="painelAberto.set(false)">Fechar</button>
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
                            @if (n.tipo === 'SOLICITACAO_RECUPERACAO_SENHA' && n.recuperacaoSenhaId && !n.lida && auth.perfil() === 'ADMIN') {
                              <button type="button" class="btn-xs btn-success" (click)="aprovarRecuperacaoPelaNotificacao(n)">
                                Aprovar (12345678)
                              </button>
                              <button type="button" class="btn-xs btn-warning" (click)="recusarRecuperacaoPelaNotificacao(n)">
                                Recusar
                              </button>
                            }
                            @if (n.tipo === 'SOLICITACAO_REABERTURA' && n.rotinaId && auth.isGestorDiretoria()) {
                              <button type="button" class="btn-xs btn-warning" (click)="liberarPelaNotificacao(n)">
                                Liberar Atraso
                              </button>
                            }
                            @if (n.tipo === 'SOLICITACAO_EDICAO' && n.rotinaId && auth.isGestorDiretoria()) {
                              <button type="button" class="btn-xs btn-success" (click)="aprovarEdicaoPelaNotificacao(n)">
                                Aprovar Edição
                              </button>
                              <button type="button" class="btn-xs btn-warning" (click)="recusarEdicaoPelaNotificacao(n)">
                                Recusar
                              </button>
                            }
                            @if (!n.lida) {
                              <button type="button" class="btn-xs btn-ghost" (click)="notifService.marcarComoLida(n.id).subscribe()">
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

              <div class="user-divider" aria-hidden="true"></div>

              <span class="user-chip">
                <span class="avatar">{{ iniciais() }}</span>
                <span class="user-text">
                  <strong>{{ auth.user()?.nome }}</strong>
                  <small>{{ perfilLabel() }}</small>
                </span>
              </span>

              <button type="button" class="btn-ghost btn-sm" (click)="sair()">Sair</button>
            </div>
          </div>
        </header>

        <main class="main-content">
          <router-outlet />
        </main>
      </div>
    </div>

    <!-- Popup automático recomendando a troca da senha padrão (12345678) -->
    @if (auth.deveExibirAlertaSenha() && !alertaAdiadoNestaSessao()) {
      <div class="modal-backdrop no-print">
        <div class="modal" style="max-width: 470px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow" style="color: var(--orange-dark);">SEGURANÇA DA CONTA</span>
              <h3>Recomendamos trocar sua senha</h3>
            </div>
          </div>

          <div class="alert alert-warning" style="margin-bottom: 1rem;">
            Sua conta está utilizando uma senha padrão ou redefinida (<strong>12345678</strong>).
            Para proteger seu acesso, defina uma senha pessoal agora.
          </div>

          <div class="field">
            <label>Senha atual</label>
            <input
              type="password"
              [ngModel]="alertaSenhaAtual()"
              (ngModelChange)="alertaSenhaAtual.set($event)"
              placeholder="12345678"
              autocomplete="current-password"
            />
          </div>

          <div class="field">
            <label>Nova senha (mín. 6 caracteres)</label>
            <input
              type="password"
              [ngModel]="alertaNovaSenha()"
              (ngModelChange)="alertaNovaSenha.set($event)"
              placeholder="Digite sua nova senha"
              autocomplete="new-password"
            />
          </div>

          <div class="field">
            <label>Confirmar nova senha</label>
            <input
              type="password"
              [ngModel]="alertaConfirmaSenha()"
              (ngModelChange)="alertaConfirmaSenha.set($event)"
              placeholder="Repita a nova senha"
              autocomplete="new-password"
            />
          </div>

          @if (alertaErroSenha()) {
            <div class="alert alert-danger">{{ alertaErroSenha() }}</div>
          }

          <label class="check-row" style="margin: 0.75rem 0 1.15rem;">
            <input
              type="checkbox"
              [ngModel]="naoMostrarNovamente()"
              (ngModelChange)="naoMostrarNovamente.set($event)"
            />
            Não mostrar este aviso novamente
          </label>

          <div class="modal-actions" style="justify-content: space-between; flex-wrap: wrap;">
            <button type="button" class="btn-ghost" [disabled]="salvandoAlertaSenha()" (click)="fecharAlertaSenha()">
              {{ naoMostrarNovamente() ? 'Dispensar aviso' : 'Lembrar depois' }}
            </button>
            <button
              type="button"
              class="btn-primary"
              [disabled]="salvandoAlertaSenha() || !alertaSenhaAtual() || !alertaNovaSenha() || !alertaConfirmaSenha()"
              (click)="trocarSenhaPeloAlerta()"
            >
              {{ salvandoAlertaSenha() ? 'Salvando...' : 'Trocar Senha Agora' }}
            </button>
          </div>
        </div>
      </div>
    }

    <app-support-widget />
  `
})
export class ShellComponent implements OnInit {
  auth = inject(AuthService);
  notifService = inject(NotificacaoService);
  prefs = inject(AppPreferencesService);
  theme = inject(ThemeService);
  sync = inject(OfflineSyncService);
  private adminService = inject(AdminService);
  private dashboardService = inject(DashboardService);
  private rotinaService = inject(RotinaService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  painelAberto = signal(false);
  sidebarRecolhida = signal(false);
  menuMobileAberto = signal(false);

  // Popup de recomendação de troca da senha padrão
  alertaAdiadoNestaSessao = signal(false);
  alertaSenhaAtual = signal('');
  alertaNovaSenha = signal('');
  alertaConfirmaSenha = signal('');
  alertaErroSenha = signal<string | null>(null);
  naoMostrarNovamente = signal(false);
  salvandoAlertaSenha = signal(false);

  ngOnInit(): void {
    this.notifService.carregarContagem();
    this.atualizarPendencias();
    interval(60_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.notifService.carregarContagem();
        this.atualizarPendencias();
      });
  }

  private atualizarPendencias(): void {
    if (!this.auth.hasAnyRole(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])) return;
    this.prefs.sincronizarSemanaInicial().subscribe((sem) => {
      this.dashboardService.obterResumoSemanal(sem).subscribe({
        next: (r) => this.prefs.aguardandoLiberacaoCount.set((r.aguardandoLiberacao ?? 0) + (r.aguardandoEdicao ?? 0)),
        error: () => {}
      });
    });
  }

  sair(): void {
    this.prefs.resetarSessao();
    this.auth.logout();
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
    if (p === 'SUPERVISOR') {
      return this.auth.user()?.funcao === 'COORDENADOR' ? 'Coordenador' : 'Supervisor';
    }
    return 'Administração';
  }

  alternarPainel(): void {
    const abrir = !this.painelAberto();
    this.painelAberto.set(abrir);
    if (abrir) {
      this.notifService.carregarLista().subscribe();
    }
  }

  aprovarRecuperacaoPelaNotificacao(n: NotificacaoResponse): void {
    if (!n.recuperacaoSenhaId) return;
    this.adminService.aprovarRecuperacaoSenha(n.recuperacaoSenhaId).subscribe({
      next: (res) => {
        this.notifService.carregarLista().subscribe();
        this.notifService.carregarContagem();
        this.toast.success(`Recuperação aprovada! Senha de ${res.usuarioNome} redefinida para 12345678.`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao aprovar recuperação de senha.')
    });
  }

  recusarRecuperacaoPelaNotificacao(n: NotificacaoResponse): void {
    if (!n.recuperacaoSenhaId) return;
    const motivo = prompt('Motivo da recusa da recuperação de senha (opcional):') ?? '';
    this.adminService.recusarRecuperacaoSenha(n.recuperacaoSenhaId, motivo).subscribe({
      next: () => {
        this.notifService.carregarLista().subscribe();
        this.notifService.carregarContagem();
        this.toast.info('Solicitação de recuperação de senha recusada.');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao recusar recuperação de senha.')
    });
  }

  liberarPelaNotificacao(n: NotificacaoResponse): void {
    if (!n.rotinaId) return;
    this.rotinaService.liberarAtraso(n.rotinaId).subscribe({
      next: () => {
        if (!n.lida) this.notifService.marcarComoLida(n.id).subscribe();
        this.atualizarPendencias();
        this.toast.success('Envio com atraso liberado.');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao liberar envio.')
    });
  }

  aprovarEdicaoPelaNotificacao(n: NotificacaoResponse): void {
    if (!n.rotinaId) return;
    this.rotinaService.aprovarEdicao(n.rotinaId).subscribe({
      next: () => {
        if (!n.lida) this.notifService.marcarComoLida(n.id).subscribe();
        this.atualizarPendencias();
        this.toast.success('Edição aprovada! O responsável já pode atualizar a rotina.');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao aprovar edição.')
    });
  }

  recusarEdicaoPelaNotificacao(n: NotificacaoResponse): void {
    if (!n.rotinaId) return;
    const motivo = prompt('Motivo da recusa da edição (opcional):') ?? '';
    this.rotinaService.recusarEdicao(n.rotinaId, motivo).subscribe({
      next: () => {
        if (!n.lida) this.notifService.marcarComoLida(n.id).subscribe();
        this.atualizarPendencias();
        this.toast.info('Solicitação de edição recusada.');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao recusar edição.')
    });
  }

  fecharAlertaSenha(): void {
    if (this.naoMostrarNovamente()) {
      this.salvandoAlertaSenha.set(true);
      this.auth.ocultarAlertaTrocaSenha().subscribe({
        next: () => {
          this.salvandoAlertaSenha.set(false);
          this.alertaAdiadoNestaSessao.set(true);
          this.toast.info('Aviso ocultado. Você ainda pode trocar a senha a qualquer momento pelo botão de suporte.');
        },
        error: () => {
          this.salvandoAlertaSenha.set(false);
          this.alertaAdiadoNestaSessao.set(true);
        }
      });
    } else {
      this.alertaAdiadoNestaSessao.set(true);
    }
  }

  trocarSenhaPeloAlerta(): void {
    this.alertaErroSenha.set(null);
    if (this.alertaNovaSenha().length < 6) {
      this.alertaErroSenha.set('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (this.alertaNovaSenha() !== this.alertaConfirmaSenha()) {
      this.alertaErroSenha.set('A confirmação não confere com a nova senha.');
      return;
    }

    this.salvandoAlertaSenha.set(true);
    this.auth.alterarSenha(this.alertaSenhaAtual(), this.alertaNovaSenha()).subscribe({
      next: () => {
        this.salvandoAlertaSenha.set(false);
        this.alertaSenhaAtual.set('');
        this.alertaNovaSenha.set('');
        this.alertaConfirmaSenha.set('');
        this.alertaAdiadoNestaSessao.set(true);
        this.toast.success('Senha atualizada com sucesso!');
      },
      error: (err) => {
        this.salvandoAlertaSenha.set(false);
        this.alertaErroSenha.set(err.error?.message || 'Não foi possível alterar a senha. Verifique sua senha atual.');
      }
    });
  }
}
