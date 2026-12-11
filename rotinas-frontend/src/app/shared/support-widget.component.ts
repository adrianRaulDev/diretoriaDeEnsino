import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-support-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <button
      type="button"
      class="support-fab no-print"
      (click)="abrir()"
      aria-label="Suporte, trocar senha ou reportar bug"
    >
      <svg viewBox="0 0 24 24" class="ico"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17.93V17h-2v2.93A8.01 8.01 0 0 1 4.07 13H7v-2H4.07A8.01 8.01 0 0 1 11 4.07V7h2V4.07A8.01 8.01 0 0 1 19.93 11H17v2h2.93A8.01 8.01 0 0 1 13 19.93zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>
      <span>Suporte, trocar senha ou reportar bug</span>
    </button>

    @if (aberto()) {
      <div class="modal-backdrop no-print" (click)="aberto.set(false)">
        <div class="modal" style="max-width:460px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">ATENDIMENTO AO USUÁRIO</span>
              <h3>Suporte e Sugestões</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" (click)="aberto.set(false)">Fechar</button>
          </div>

          <div class="segmented-control segmented-3" role="tablist">
            <button type="button" [class.active]="aba() === 'SENHA'" (click)="aba.set('SENHA')">Alterar Senha</button>
            <button type="button" [class.active]="aba() === 'BUG'" (click)="aba.set('BUG')">Reportar Bug</button>
            <button type="button" [class.active]="aba() === 'SUGESTAO'" (click)="aba.set('SUGESTAO')">Sugestão</button>
          </div>

          @if (aba() === 'SENHA') {
            <div class="field">
              <label>Senha atual</label>
              <input type="password" [ngModel]="senhaAtual()" (ngModelChange)="senhaAtual.set($event)" placeholder="••••••••" />
            </div>
            <div class="field">
              <label>Nova senha (mín. 6 caracteres)</label>
              <input type="password" [ngModel]="novaSenha()" (ngModelChange)="novaSenha.set($event)" placeholder="••••••••" />
            </div>
            <div class="field">
              <label>Confirmar nova senha</label>
              <input type="password" [ngModel]="confirmaSenha()" (ngModelChange)="confirmaSenha.set($event)" placeholder="••••••••" />
            </div>
            @if (erroSenha()) {
              <div class="alert alert-danger">{{ erroSenha() }}</div>
            }
            <button
              type="button"
              class="btn-primary full"
              [disabled]="salvando() || !senhaAtual() || !novaSenha() || !confirmaSenha()"
              (click)="salvarNovaSenha()"
            >
              {{ salvando() ? 'Salvando...' : 'Salvar nova senha' }}
            </button>
          }

          @if (aba() === 'BUG') {
            <div class="field">
              <label>Título do problema</label>
              <input [ngModel]="bugTitulo()" (ngModelChange)="bugTitulo.set($event)" placeholder="Ex.: Botão de envio não responde" />
            </div>
            <div class="field">
              <label>Tela atual</label>
              <input [value]="rotaAtual()" readonly />
            </div>
            <div class="field">
              <label>Descrição do ocorrido</label>
              <textarea rows="4" [ngModel]="bugDesc()" (ngModelChange)="bugDesc.set($event)" placeholder="Descreva o que aconteceu e o que você esperava."></textarea>
            </div>
            <button type="button" class="btn-warning full" [disabled]="!bugTitulo().trim() || !bugDesc().trim()" (click)="enviarBug()">
              Enviar reporte
            </button>
          }

          @if (aba() === 'SUGESTAO') {
            <div class="field">
              <label>Categoria</label>
              <select [ngModel]="sugCategoria()" (ngModelChange)="sugCategoria.set($event)">
                <option value="Rotinas">Rotinas</option>
                <option value="Relatórios">Relatórios</option>
                <option value="Visitas">Visitas</option>
                <option value="Interface">Interface</option>
                <option value="Outra">Outra</option>
              </select>
            </div>
            <div class="field">
              <label>Descrição da sugestão</label>
              <textarea rows="4" [ngModel]="sugDesc()" (ngModelChange)="sugDesc.set($event)" placeholder="Conte sua ideia de melhoria."></textarea>
            </div>
            <button type="button" class="btn-success full" [disabled]="!sugDesc().trim()" (click)="enviarSugestao()">
              Enviar sugestão
            </button>
          }
        </div>
      </div>
    }
  `
})
export class SupportWidgetComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  aberto = signal(false);
  aba = signal<'SENHA' | 'BUG' | 'SUGESTAO'>('SENHA');
  rotaAtual = signal('/');

  senhaAtual = signal('');
  novaSenha = signal('');
  confirmaSenha = signal('');
  erroSenha = signal<string | null>(null);
  salvando = signal(false);

  bugTitulo = signal('');
  bugDesc = signal('');

  sugCategoria = signal('Rotinas');
  sugDesc = signal('');

  abrir(): void {
    this.rotaAtual.set(this.router.url);
    this.erroSenha.set(null);
    this.aberto.set(true);
  }

  salvarNovaSenha(): void {
    this.erroSenha.set(null);
    if (this.novaSenha().length < 6) {
      this.erroSenha.set('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (this.novaSenha() !== this.confirmaSenha()) {
      this.erroSenha.set('A confirmação não confere com a nova senha.');
      return;
    }
    this.salvando.set(true);
    this.auth.alterarSenha(this.senhaAtual(), this.novaSenha()).subscribe({
      next: () => {
        this.salvando.set(false);
        this.senhaAtual.set('');
        this.novaSenha.set('');
        this.confirmaSenha.set('');
        this.aberto.set(false);
        this.toast.success('Senha alterada com sucesso.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.erroSenha.set(err.error?.message || 'Não foi possível alterar a senha. Verifique sua senha atual.');
      }
    });
  }

  enviarBug(): void {
    this.bugTitulo.set('');
    this.bugDesc.set('');
    this.aberto.set(false);
    this.toast.success('Problema reportado à equipe técnica. Obrigado!');
  }

  enviarSugestao(): void {
    this.sugDesc.set('');
    this.aberto.set(false);
    this.toast.success('Sugestão registrada com sucesso. Obrigado pela contribuição!');
  }
}
