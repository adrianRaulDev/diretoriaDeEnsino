import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { AppPreferencesService } from '../../core/services/app-preferences.service';
import { ToastService } from '../../core/services/toast.service';
import { ActionMenuComponent, ActionMenuItem } from '../../shared/action-menu.component';
import {
  CoordenacaoResponse,
  EscolaResponse,
  Funcao,
  Perfil,
  RecuperacaoSenhaResponse,
  UsuarioResponse
} from '../../core/models/api.models';

type AdminTab = 'COORDENACOES' | 'USUARIOS' | 'ESCOLAS' | 'RECUPERACOES' | 'PRAZO';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DatePipe, ActionMenuComponent],
  template: `
    <div class="page-header">
      <div>
        <span class="eyebrow">CONFIGURAÇÕES DO SISTEMA</span>
        <h2>Administração</h2>
        <p class="subtitle">Gestão de coordenações, usuários, matriz de escolas, recuperações de senha e prazo semanal</p>
      </div>
    </div>

    <div class="pill-tabs" style="margin-bottom: 1.25rem;">
      <button type="button" [class.active]="aba() === 'COORDENACOES'" (click)="aba.set('COORDENACOES')">
        Coordenações ({{ coordenacoes().length }})
      </button>
      <button type="button" [class.active]="aba() === 'USUARIOS'" (click)="aba.set('USUARIOS')">
        Usuários ({{ usuarios().length }})
      </button>
      <button type="button" [class.active]="aba() === 'ESCOLAS'" (click)="aba.set('ESCOLAS')">
        Escolas e Vínculos ({{ escolas().length }})
      </button>
      <button type="button" [class.active]="aba() === 'RECUPERACOES'" (click)="aba.set('RECUPERACOES')">
        Recuperação de Senha
        @if (pendentesRecuperacaoCount() > 0) {
          <span class="badge-inline">{{ pendentesRecuperacaoCount() }}</span>
        }
      </button>
      <button type="button" [class.active]="aba() === 'PRAZO'" (click)="abrirAbaPrazo()">
        Prazo Oficial & Meta
      </button>
    </div>

    <!-- ABA 1: COORDENAÇÕES (substitui Divisão) -->
    @if (aba() === 'COORDENACOES') {
      <section class="card">
        <h3 style="margin-bottom:1rem;">Nova Coordenação</h3>
        <form [formGroup]="coordForm" (ngSubmit)="criarCoordenacao()" class="inline-form-grid">
          <div class="field">
            <label>Nome da Coordenação *</label>
            <input formControlName="nome" placeholder="Ex: Anos Iniciais, Educação Infantil..." />
          </div>
          <div class="field">
            <label>Coordenador Responsável</label>
            <select formControlName="coordenadorId">
              <option value="">Definir depois</option>
              @for (u of potenciaisCoordenadores(); track u.id) {
                <option [value]="u.id">{{ u.nome }} ({{ u.funcao || u.perfil }})</option>
              }
            </select>
          </div>
          <div class="field">
            <label>Prazo Interno (Dia)</label>
            <select formControlName="prazoInternoDiaOffset">
              @for (op of opcoesDiaPrazo; track op.offset) {
                <option [ngValue]="op.offset">{{ op.label }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>Prazo Interno (Hora)</label>
            <input type="time" formControlName="prazoInternoHora" />
          </div>
          <div class="field" style="justify-content: flex-end;">
            <button class="btn-primary" type="submit" [disabled]="coordForm.invalid">Cadastrar Coordenação</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h3 style="margin-bottom:1rem;">Coordenações Cadastradas</h3>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Coordenação</th>
                <th>Coordenador Responsável</th>
                <th>Prazo Interno</th>
                <th>Equipe</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (c of coordenacoes(); track c.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Coordenação"><strong>{{ c.nome }}</strong></td>
                  <td data-label="Coordenador">
                    <select
                      class="inline-select"
                      [ngModel]="c.coordenadorId || ''"
                      (ngModelChange)="alterarCoordenadorDaCoord(c, $event)"
                    >
                      <option value="">Sem coordenador</option>
                      @for (u of potenciaisCoordenadores(); track u.id) {
                        <option [value]="u.id">{{ u.nome }}</option>
                      }
                    </select>
                  </td>
                  <td class="tabular" data-label="Prazo Interno">
                    {{ labelDiaOffset(c.prazoInternoDiaOffset) }} às {{ (c.prazoInternoHora || '18:00').slice(0, 5) }}
                  </td>
                  <td class="tabular" data-label="Equipe"><strong>{{ c.totalMembros }}</strong> membro(s)</td>
                  <td data-label="Status">
                    <span class="status-badge" [attr.data-status]="c.ativa ? 'ENTREGUE_NO_PRAZO' : 'ENTREGUE_FORA_DO_PRAZO'">
                      {{ c.ativa ? 'Ativa' : 'Inativa' }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ações" style="text-align:right;">
                    <app-action-menu
                      label="Ações"
                      [items]="acoesCoordenacao(c)"
                      (action)="executarAcaoCoordenacao(c, $event)"
                    />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty-cell">Nenhuma coordenação cadastrada.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 2: USUÁRIOS -->
    @if (aba() === 'USUARIOS') {
      <section class="card">
        <h3 style="margin-bottom:1rem;">Cadastrar Usuário</h3>
        <form [formGroup]="usuarioForm" (ngSubmit)="criarUsuario()" class="inline-form-grid">
          <div class="field">
            <label>Nome *</label>
            <input formControlName="nome" placeholder="Nome completo" />
          </div>
          <div class="field">
            <label>E-mail *</label>
            <input type="email" formControlName="email" placeholder="email@edu.br" />
          </div>
          <div class="field">
            <label>Senha Inicial Padrão</label>
            <input value="12345678 (automática)" readonly />
          </div>
          <div class="field">
            <label>Perfil *</label>
            <select formControlName="perfil">
              <option value="SUPERVISOR">Coordenador / Supervisor</option>
              <option value="DIRETOR_ENSINO">Diretor(a) de Ensino</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          @if (usuarioForm.controls.perfil.value === 'SUPERVISOR') {
            <div class="field">
              <label>Função *</label>
              <select formControlName="funcao">
                <option value="SUPERVISOR">Supervisor</option>
                <option value="COORDENADOR">Coordenador</option>
              </select>
            </div>
            <div class="field">
              <label>Coordenação</label>
              <select formControlName="coordenacaoId">
                <option value="">Sem coordenação</option>
                @for (c of coordenacoesAtivas(); track c.id) {
                  <option [value]="c.id">{{ c.nome }}</option>
                }
              </select>
            </div>
          }
          <div class="field" style="justify-content: flex-end;">
            <button class="btn-primary" type="submit" [disabled]="usuarioForm.invalid">Cadastrar</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h3 style="margin-bottom:1rem;">Usuários Cadastrados</h3>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil / Função</th>
                <th>Coordenação</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (u of usuarios(); track u.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Nome"><strong>{{ u.nome }}</strong></td>
                  <td data-label="E-mail">{{ u.email }}</td>
                  <td data-label="Perfil">{{ u.perfil }} {{ u.funcao ? '(' + u.funcao + ')' : '' }}</td>
                  <td data-label="Coordenação">
                    @if (u.perfil === 'SUPERVISOR') {
                      <select
                        class="inline-select"
                        [ngModel]="u.coordenacaoId || ''"
                        (ngModelChange)="alterarCoordenacaoUsuario(u, $event)"
                      >
                        <option value="">Sem coordenação</option>
                        @for (c of coordenacoesAtivas(); track c.id) {
                          <option [value]="c.id">{{ c.nome }}</option>
                        }
                      </select>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td data-label="Status">
                    <span class="status-badge" [attr.data-status]="u.ativo ? 'ENTREGUE_NO_PRAZO' : 'ENTREGUE_FORA_DO_PRAZO'">
                      {{ u.ativo ? 'Ativo' : 'Inativo' }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ações" style="text-align:right;">
                    <app-action-menu
                      label="Ações"
                      [items]="acoesUsuario(u)"
                      (action)="executarAcaoUsuario(u, $event)"
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 3: ESCOLAS & MATRIZ DE VÍNCULOS -->
    @if (aba() === 'ESCOLAS') {
      <section class="card">
        <h3 style="margin-bottom:1rem;">Nova Escola</h3>
        <form [formGroup]="escolaForm" (ngSubmit)="criarEscola()" class="inline-form-grid">
          <div class="field">
            <label>Nome da Escola *</label>
            <input formControlName="nome" placeholder="Ex: U.E. Gomes de Souza" />
          </div>
          <div class="field">
            <label>Endereço</label>
            <input formControlName="endereco" placeholder="Rua / Bairro" />
          </div>
          <div class="field" style="justify-content: flex-end;">
            <button class="btn-primary" type="submit" [disabled]="escolaForm.invalid">Cadastrar Escola</button>
          </div>
        </form>
      </section>

      <section class="card">
        <div class="section-header">
          <div>
            <h3>Matriz de Vinculação de Escolas</h3>
            <p class="muted table-sub">Marque ou desmarque as caixas para vincular escolas aos coordenadores e supervisores</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Responsável</th>
                @for (e of escolasAtivas(); track e.id) {
                  <th style="text-align:center;">{{ e.nome }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (u of supervisores(); track u.id) {
                <tr>
                  <td>
                    <strong>{{ u.nome }}</strong>
                    @if (u.coordenacaoNome || u.divisao) {
                      <br /><span class="divisao-badge" style="margin-top:4px;">{{ u.coordenacaoNome || u.divisao }}</span>
                    }
                  </td>
                  @for (e of escolasAtivas(); track e.id) {
                    <td style="text-align:center;">
                      <input
                        type="checkbox"
                        class="matrix-check"
                        [checked]="possuiEscola(u, e.id)"
                        (change)="alternarVinculoMatriz(u, e.id)"
                        [attr.aria-label]="'Vincular ' + e.nome + ' a ' + u.nome"
                      />
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="escolasAtivas().length + 1" class="empty-cell">
                    Cadastre coordenadores ou supervisores na aba Usuários.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <h3 style="margin-bottom:1rem;">Escolas Cadastradas</h3>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Escola</th>
                <th>Endereço</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (e of escolas(); track e.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Escola"><strong>{{ e.nome }}</strong></td>
                  <td data-label="Endereço">{{ e.endereco || '—' }}</td>
                  <td data-label="Status">
                    <span class="status-badge" [attr.data-status]="e.ativa ? 'ENTREGUE_NO_PRAZO' : 'ENTREGUE_FORA_DO_PRAZO'">
                      {{ e.ativa ? 'Ativa' : 'Inativa' }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ações" style="text-align:right;">
                    <app-action-menu
                      label="Ações"
                      [items]="acoesEscola(e)"
                      (action)="executarAcaoEscola(e, $event)"
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 4: RECUPERAÇÃO DE SENHA -->
    @if (aba() === 'RECUPERACOES') {
      <section class="card">
        <div class="section-header">
          <div>
            <h3>Solicitações de Recuperação de Senha</h3>
            <p class="muted table-sub">
              Ao aprovar, a senha do usuário volta automaticamente para <strong>12345678</strong> e o aviso para troca de senha aparece no próximo login.
            </p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="responsive-cards">
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Perfil / Função</th>
                <th>Coordenação</th>
                <th>Observação</th>
                <th>Solicitado em</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (r of recuperacoes(); track r.id) {
                <tr>
                  <td class="card-primary-cell" data-label="Usuário">
                    <div>
                      <strong>{{ r.usuarioNome }}</strong><br />
                      <small class="muted">{{ r.usuarioEmail }}</small>
                    </div>
                  </td>
                  <td data-label="Perfil">{{ r.usuarioPerfil }} {{ r.usuarioFuncao ? '(' + r.usuarioFuncao + ')' : '' }}</td>
                  <td data-label="Coordenação">{{ r.coordenacaoNome || '—' }}</td>
                  <td data-label="Observação">{{ r.observacao || '—' }}</td>
                  <td class="tabular" data-label="Data">{{ r.criadoEm | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td data-label="Status">
                    <span
                      class="status-badge"
                      [attr.data-status]="r.status === 'APROVADA' ? 'ENTREGUE_NO_PRAZO' : (r.status === 'RECUSADA' ? 'ENTREGUE_FORA_DO_PRAZO' : 'AGUARDANDO_LIBERACAO')"
                    >
                      {{ r.status }}
                    </span>
                  </td>
                  <td class="card-actions-cell" data-label="Ações">
                    <div class="actions-col" style="justify-content:flex-end;">
                      @if (r.status === 'PENDENTE') {
                        <button type="button" class="btn-xs btn-success" (click)="aprovarRecuperacao(r)">
                          Aprovar (12345678)
                        </button>
                        <button type="button" class="btn-xs btn-warning" (click)="recusarRecuperacao(r)">
                          Recusar
                        </button>
                      } @else {
                        <small class="muted">
                          {{ r.status === 'APROVADA' ? 'Redefinida para 12345678' : (r.motivoRecusa || 'Recusada') }}
                        </small>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="empty-cell">Nenhuma solicitação de recuperação de senha registrada.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- ABA 5: PRAZO OFICIAL & META DE VISITAS -->
    @if (aba() === 'PRAZO') {
      <section class="card" style="max-width:580px;">
        <h3 style="margin-bottom:1rem;">Prazo Oficial Semanal (Diretoria) e Meta de Visitas</h3>

        <div class="field-row">
          <div class="field">
            <label>Dia limite em relação à semana</label>
            <select [ngModel]="prazoDiaOffset()" (ngModelChange)="prazoDiaOffset.set(+$event)">
              @for (op of opcoesDiaPrazo; track op.offset) {
                <option [value]="op.offset">{{ op.label }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>Horário limite</label>
            <input type="time" [ngModel]="prazoHora()" (ngModelChange)="prazoHora.set($event)" />
          </div>
        </div>

        <div class="field">
          <label>Meta mensal de visitas por escola</label>
          <input type="number" min="1" max="30" [ngModel]="metaVisitas()" (ngModelChange)="metaVisitas.set(+$event)" />
        </div>

        <label class="check-row" style="margin-bottom:1.15rem;">
          <input type="checkbox" [ngModel]="aplicarRascunhos()" (ngModelChange)="aplicarRascunhos.set($event)" />
          Aplicar novo prazo também aos rascunhos abertos desta semana em diante
        </label>

        <button type="button" class="btn-primary" [disabled]="salvandoPrazo()" (click)="salvarPrazoEMeta()">
          {{ salvandoPrazo() ? 'Salvando...' : 'Salvar Configurações' }}
        </button>
      </section>
    }

    <!-- Modal: Editar Coordenação -->
    @if (coordenacaoEmEdicao(); as cEdit) {
      <div class="modal-backdrop no-print" (click)="fecharModalEditarCoordenacao()">
        <div class="modal" style="max-width: 520px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">EDIÇÃO DE COORDENAÇÃO</span>
              <h3>Editar Coordenação</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" [disabled]="salvandoEdicao()" (click)="fecharModalEditarCoordenacao()">
              Fechar
            </button>
          </div>

          <form [formGroup]="editCoordForm" (ngSubmit)="salvarEdicaoCoordenacao()">
            <div class="field">
              <label>Nome da Coordenação *</label>
              <input formControlName="nome" placeholder="Ex: Anos Iniciais" />
            </div>

            <div class="field">
              <label>Coordenador Responsável</label>
              <select formControlName="coordenadorId">
                <option value="">Sem coordenador</option>
                @for (u of potenciaisCoordenadores(); track u.id) {
                  <option [value]="u.id">{{ u.nome }} ({{ u.funcao || u.perfil }})</option>
                }
              </select>
            </div>

            <div class="field-row">
              <div class="field">
                <label>Prazo Interno (Dia)</label>
                <select formControlName="prazoInternoDiaOffset">
                  @for (op of opcoesDiaPrazo; track op.offset) {
                    <option [ngValue]="op.offset">{{ op.label }}</option>
                  }
                </select>
              </div>
              <div class="field">
                <label>Prazo Interno (Hora)</label>
                <input type="time" formControlName="prazoInternoHora" />
              </div>
            </div>

            <label class="check-row" style="margin-bottom: 1rem;">
              <input type="checkbox" formControlName="ativa" />
              Coordenação ativa
            </label>

            <div class="modal-actions" style="justify-content: flex-end;">
              <button type="button" class="btn-ghost" [disabled]="salvandoEdicao()" (click)="fecharModalEditarCoordenacao()">
                Cancelar
              </button>
              <button type="submit" class="btn-primary" [disabled]="editCoordForm.invalid || salvandoEdicao()">
                {{ salvandoEdicao() ? 'Salvando...' : 'Salvar Alterações' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal: Editar Usuário -->
    @if (usuarioEmEdicao(); as uEdit) {
      <div class="modal-backdrop no-print" (click)="fecharModalEditarUsuario()">
        <div class="modal" style="max-width: 520px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">EDIÇÃO DE USUÁRIO</span>
              <h3>Editar Usuário</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" [disabled]="salvandoEdicao()" (click)="fecharModalEditarUsuario()">
              Fechar
            </button>
          </div>

          <form [formGroup]="editUsuarioForm" (ngSubmit)="salvarEdicaoUsuario()">
            <div class="field">
              <label>Nome completo *</label>
              <input formControlName="nome" placeholder="Nome completo" />
            </div>

            <div class="field">
              <label>E-mail (identificador da conta)</label>
              <input [value]="uEdit.email" readonly />
            </div>

            <div class="field-row">
              <div class="field">
                <label>Perfil *</label>
                <select formControlName="perfil" (change)="aoAlterarPerfilEdicao()">
                  <option value="SUPERVISOR">Coordenador / Supervisor</option>
                  <option value="DIRETOR_ENSINO">Diretor(a) de Ensino</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              @if (editUsuarioForm.controls.perfil.value === 'SUPERVISOR') {
                <div class="field">
                  <label>Função *</label>
                  <select formControlName="funcao">
                    <option value="SUPERVISOR">Supervisor</option>
                    <option value="COORDENADOR">Coordenador</option>
                  </select>
                </div>
              }
            </div>

            @if (editUsuarioForm.controls.perfil.value === 'SUPERVISOR') {
              <div class="field">
                <label>Coordenação</label>
                <select formControlName="coordenacaoId">
                  <option value="">Sem coordenação</option>
                  @for (c of coordenacoesAtivas(); track c.id) {
                    <option [value]="c.id">{{ c.nome }}</option>
                  }
                </select>
              </div>
            }

            <label class="check-row" style="margin-bottom: 1rem;">
              <input
                type="checkbox"
                formControlName="ativo"
                [disabled]="uEdit.id === auth.user()?.id"
              />
              Usuário ativo
              @if (uEdit.id === auth.user()?.id) {
                <small class="muted">(você não pode inativar sua própria conta)</small>
              }
            </label>

            <div class="modal-actions" style="justify-content: flex-end;">
              <button type="button" class="btn-ghost" [disabled]="salvandoEdicao()" (click)="fecharModalEditarUsuario()">
                Cancelar
              </button>
              <button type="submit" class="btn-primary" [disabled]="editUsuarioForm.invalid || salvandoEdicao()">
                {{ salvandoEdicao() ? 'Salvando...' : 'Salvar Alterações' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal: Editar Escola -->
    @if (escolaEmEdicao(); as eEdit) {
      <div class="modal-backdrop no-print" (click)="fecharModalEditarEscola()">
        <div class="modal" style="max-width: 500px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow">EDIÇÃO DE ESCOLA</span>
              <h3>Editar Escola</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" [disabled]="salvandoEdicao()" (click)="fecharModalEditarEscola()">
              Fechar
            </button>
          </div>

          <form [formGroup]="editEscolaForm" (ngSubmit)="salvarEdicaoEscola()">
            <div class="field">
              <label>Nome da Escola *</label>
              <input formControlName="nome" placeholder="Ex: U.E. Gomes de Souza" />
            </div>

            <div class="field">
              <label>Endereço</label>
              <input formControlName="endereco" placeholder="Rua / Bairro" />
            </div>

            <label class="check-row" style="margin-bottom: 1rem;">
              <input type="checkbox" formControlName="ativa" />
              Escola ativa
            </label>

            <div class="modal-actions" style="justify-content: flex-end;">
              <button type="button" class="btn-ghost" [disabled]="salvandoEdicao()" (click)="fecharModalEditarEscola()">
                Cancelar
              </button>
              <button type="submit" class="btn-primary" [disabled]="editEscolaForm.invalid || salvandoEdicao()">
                {{ salvandoEdicao() ? 'Salvando...' : 'Salvar Alterações' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal de Confirmação de Exclusão de Usuário (somente ADMIN) -->
    @if (auth.perfil() === 'ADMIN' && usuarioParaExcluir(); as alvo) {
      <div class="modal-backdrop no-print" (click)="fecharModalExcluirUsuario()">
        <div class="modal" style="max-width: 480px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow" style="color: var(--danger);">EXCLUSÃO DEFINITIVA</span>
              <h3>Excluir Usuário</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" [disabled]="excluindoUsuario()" (click)="fecharModalExcluirUsuario()">
              Fechar
            </button>
          </div>

          <p style="margin-top: 0;">
            Tem certeza que deseja excluir permanentemente o usuário abaixo?
          </p>

          <div class="delete-user-box">
            <strong>{{ alvo.nome }}</strong>
            <span class="muted">{{ alvo.email }}</span>
            <small class="muted">
              Perfil: {{ alvo.perfil }}{{ alvo.funcao ? ' (' + alvo.funcao + ')' : '' }}
              @if (alvo.coordenacaoNome || alvo.divisao) {
                · Coordenação: {{ alvo.coordenacaoNome || alvo.divisao }}
              }
            </small>
          </div>

          <div class="alert alert-danger" style="margin-top: 0.9rem;">
            <strong>Atenção:</strong> esta ação não pode ser desfeita. Todas as rotinas semanais,
            histórico de versões, vínculos de escolas e notificações deste usuário serão removidos do banco de dados.
          </div>

          <div class="modal-actions" style="margin-top: 1.25rem; justify-content: flex-end;">
            <button type="button" class="btn-ghost" [disabled]="excluindoUsuario()" (click)="fecharModalExcluirUsuario()">
              Cancelar
            </button>
            <button type="button" class="btn-danger" [disabled]="excluindoUsuario()" (click)="confirmarExclusaoUsuario()">
              {{ excluindoUsuario() ? 'Excluindo...' : 'Confirmar Exclusão' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal de Confirmação de Exclusão de Escola (somente ADMIN) -->
    @if (auth.perfil() === 'ADMIN' && escolaParaExcluir(); as escAlvo) {
      <div class="modal-backdrop no-print" (click)="fecharModalExcluirEscola()">
        <div class="modal" style="max-width: 480px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow" style="color: var(--danger);">EXCLUSÃO DEFINITIVA</span>
              <h3>Excluir Escola</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" [disabled]="excluindoEscola()" (click)="fecharModalExcluirEscola()">
              Fechar
            </button>
          </div>

          <p style="margin-top: 0;">
            Tem certeza que deseja excluir permanentemente a escola abaixo?
          </p>

          <div class="delete-user-box">
            <strong>{{ escAlvo.nome }}</strong>
            <span class="muted">{{ escAlvo.endereco || 'Endereço não informado' }}</span>
          </div>

          <div class="alert alert-danger" style="margin-top: 0.9rem;">
            <strong>Impacto da exclusão:</strong> os vínculos com supervisores serão removidos e a escola deixará de aparecer na Frequência de Visitas.
            As rotinas já enviadas preservam o nome do local no histórico (sem deixar registros órfãos).
            Se quiser apenas arquivar mantendo os indicadores mensais, prefira <strong>Inativar</strong>.
          </div>

          <div class="modal-actions" style="margin-top: 1.25rem; justify-content: flex-end;">
            <button type="button" class="btn-ghost" [disabled]="excluindoEscola()" (click)="fecharModalExcluirEscola()">
              Cancelar
            </button>
            <button type="button" class="btn-danger" [disabled]="excluindoEscola()" (click)="confirmarExclusaoEscola()">
              {{ excluindoEscola() ? 'Excluindo...' : 'Confirmar Exclusão' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal de Confirmação de Exclusão de Coordenação (somente ADMIN) -->
    @if (auth.perfil() === 'ADMIN' && coordenacaoParaExcluir(); as coordAlvo) {
      <div class="modal-backdrop no-print" (click)="fecharModalExcluirCoordenacao()">
        <div class="modal" style="max-width: 500px;" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <span class="eyebrow" style="color: var(--danger);">EXCLUSÃO DEFINITIVA</span>
              <h3>Excluir Coordenação</h3>
            </div>
            <button type="button" class="btn-ghost btn-sm" [disabled]="excluindoCoordenacao()" (click)="fecharModalExcluirCoordenacao()">
              Fechar
            </button>
          </div>

          <p style="margin-top: 0;">
            Tem certeza que deseja excluir permanentemente a coordenação abaixo?
          </p>

          <div class="delete-user-box">
            <strong>{{ coordAlvo.nome }}</strong>
            <span class="muted">Coordenador(a): {{ coordAlvo.coordenadorNome || 'Sem coordenador' }}</span>
            <small class="muted">Membros ativos vinculados: <strong>{{ coordAlvo.totalMembros }}</strong></small>
          </div>

          <div class="alert alert-danger" style="margin-top: 0.9rem;">
            <strong>Impacto da exclusão:</strong> os {{ coordAlvo.totalMembros }} membro(s) vinculado(s) ficarão como <strong>Sem coordenação</strong>
            para reatribuição posterior, o histórico de envios de bloco será removido e eventuais rotinas em <em>Na Coordenação</em>
            retornarão automaticamente para <em>Rascunho</em> (sem ficarem travadas). Rotinas já entregues à Diretoria permanecem salvas.
          </div>

          <div class="modal-actions" style="margin-top: 1.25rem; justify-content: flex-end;">
            <button type="button" class="btn-ghost" [disabled]="excluindoCoordenacao()" (click)="fecharModalExcluirCoordenacao()">
              Cancelar
            </button>
            <button type="button" class="btn-danger" [disabled]="excluindoCoordenacao()" (click)="confirmarExclusaoCoordenacao()">
              {{ excluindoCoordenacao() ? 'Excluindo...' : 'Confirmar Exclusão' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class AdminComponent implements OnInit {
  private fb = inject(FormBuilder);
  private adminService = inject(AdminService);
  auth = inject(AuthService);
  private dashboardService = inject(DashboardService);
  private prefs = inject(AppPreferencesService);
  private toast = inject(ToastService);

  opcoesDiaPrazo = [
    { offset: -5, label: 'Quarta (sem. anterior)' },
    { offset: -4, label: 'Quinta (sem. anterior)' },
    { offset: -3, label: 'Sexta (sem. anterior)' },
    { offset: -2, label: 'Sábado (sem. anterior)' },
    { offset: -1, label: 'Domingo (sem. anterior)' },
    { offset: 0, label: 'Segunda-feira' },
    { offset: 1, label: 'Terça-feira' },
    { offset: 2, label: 'Quarta-feira' },
    { offset: 3, label: 'Quinta-feira' },
    { offset: 4, label: 'Sexta-feira' }
  ];

  aba = signal<AdminTab>('COORDENACOES');
  coordenacoes = signal<CoordenacaoResponse[]>([]);
  usuarios = signal<UsuarioResponse[]>([]);
  escolas = signal<EscolaResponse[]>([]);
  recuperacoes = signal<RecuperacaoSenhaResponse[]>([]);
  usuarioParaExcluir = signal<UsuarioResponse | null>(null);
  excluindoUsuario = signal(false);
  escolaParaExcluir = signal<EscolaResponse | null>(null);
  excluindoEscola = signal(false);
  coordenacaoParaExcluir = signal<CoordenacaoResponse | null>(null);
  excluindoCoordenacao = signal(false);
  coordenacaoEmEdicao = signal<CoordenacaoResponse | null>(null);
  usuarioEmEdicao = signal<UsuarioResponse | null>(null);
  escolaEmEdicao = signal<EscolaResponse | null>(null);
  salvandoEdicao = signal(false);

  prazoDiaOffset = signal(0);
  prazoHora = signal('12:00');
  metaVisitas = signal(this.prefs.visitGoal());
  aplicarRascunhos = signal(true);
  salvandoPrazo = signal(false);

  pendentesRecuperacaoCount = computed(() => this.recuperacoes().filter((r) => r.status === 'PENDENTE').length);
  supervisores = computed(() => this.usuarios().filter((u) => u.perfil === 'SUPERVISOR'));
  potenciaisCoordenadores = computed(() => this.usuarios().filter((u) => u.perfil === 'SUPERVISOR' && u.ativo));
  escolasAtivas = computed(() => this.escolas().filter((e) => e.ativa));
  coordenacoesAtivas = computed(() => this.coordenacoes().filter((c) => c.ativa));

  coordForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    coordenadorId: [''],
    prazoInternoDiaOffset: [-1],
    prazoInternoHora: ['18:00']
  });

  escolaForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    endereco: ['']
  });

  usuarioForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    perfil: ['SUPERVISOR' as Perfil, Validators.required],
    funcao: ['SUPERVISOR' as Funcao],
    coordenacaoId: ['']
  });

  editCoordForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    coordenadorId: [''],
    prazoInternoDiaOffset: [-1],
    prazoInternoHora: ['18:00'],
    ativa: [true]
  });

  editUsuarioForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    perfil: ['SUPERVISOR' as Perfil, Validators.required],
    funcao: ['SUPERVISOR' as Funcao],
    coordenacaoId: [''],
    ativo: [true]
  });

  editEscolaForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    endereco: [''],
    ativa: [true]
  });

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(): void {
    this.adminService.listarCoordenacoes().subscribe((c) => this.coordenacoes.set(c));
    this.adminService.listarUsuarios().subscribe((u) => this.usuarios.set(u));
    this.adminService.listarEscolas().subscribe((e) => this.escolas.set(e));
    this.adminService.listarRecuperacoesSenha().subscribe((r) => this.recuperacoes.set(r));
  }

  labelDiaOffset(offset: number): string {
    return this.opcoesDiaPrazo.find((o) => o.offset === offset)?.label ?? `Offset ${offset}`;
  }

  acoesCoordenacao(c: CoordenacaoResponse): ActionMenuItem[] {
    const lista: ActionMenuItem[] = [
      { id: 'editar', label: 'Editar', tone: 'primary' },
      { id: 'status', label: c.ativa ? 'Inativar' : 'Ativar' }
    ];
    if (this.auth.perfil() === 'ADMIN') {
      lista.push({ id: 'excluir', label: 'Excluir', tone: 'danger', dividerBefore: true });
    }
    return lista;
  }

  executarAcaoCoordenacao(c: CoordenacaoResponse, acaoId: string): void {
    switch (acaoId) {
      case 'editar':
        this.abrirModalEditarCoordenacao(c);
        break;
      case 'status':
        this.alternarStatusCoordenacao(c);
        break;
      case 'excluir':
        this.abrirModalExcluirCoordenacao(c);
        break;
    }
  }

  acoesUsuario(u: UsuarioResponse): ActionMenuItem[] {
    const lista: ActionMenuItem[] = [
      { id: 'editar', label: 'Editar', tone: 'primary' },
      { id: 'resetar-senha', label: 'Resetar Senha', tone: 'warning' },
      {
        id: 'status',
        label: u.ativo ? 'Inativar' : 'Ativar',
        disabled: u.id === this.auth.user()?.id
      }
    ];
    if (this.auth.perfil() === 'ADMIN' && u.id !== this.auth.user()?.id) {
      lista.push({ id: 'excluir', label: 'Excluir', tone: 'danger', dividerBefore: true });
    }
    return lista;
  }

  executarAcaoUsuario(u: UsuarioResponse, acaoId: string): void {
    switch (acaoId) {
      case 'editar':
        this.abrirModalEditarUsuario(u);
        break;
      case 'resetar-senha':
        this.resetarSenha(u);
        break;
      case 'status':
        if (u.id !== this.auth.user()?.id) {
          this.alternarStatusUsuario(u);
        }
        break;
      case 'excluir':
        this.abrirModalExcluirUsuario(u);
        break;
    }
  }

  acoesEscola(e: EscolaResponse): ActionMenuItem[] {
    const lista: ActionMenuItem[] = [
      { id: 'editar', label: 'Editar', tone: 'primary' },
      { id: 'status', label: e.ativa ? 'Inativar' : 'Ativar' }
    ];
    if (this.auth.perfil() === 'ADMIN') {
      lista.push({ id: 'excluir', label: 'Excluir', tone: 'danger', dividerBefore: true });
    }
    return lista;
  }

  executarAcaoEscola(e: EscolaResponse, acaoId: string): void {
    switch (acaoId) {
      case 'editar':
        this.abrirModalEditarEscola(e);
        break;
      case 'status':
        this.alternarStatusEscola(e);
        break;
      case 'excluir':
        this.abrirModalExcluirEscola(e);
        break;
    }
  }

  abrirModalEditarCoordenacao(c: CoordenacaoResponse): void {
    this.editCoordForm.reset({
      nome: c.nome,
      coordenadorId: c.coordenadorId || '',
      prazoInternoDiaOffset: c.prazoInternoDiaOffset ?? -1,
      prazoInternoHora: (c.prazoInternoHora || '18:00').slice(0, 5),
      ativa: c.ativa
    });
    this.coordenacaoEmEdicao.set(c);
  }

  fecharModalEditarCoordenacao(): void {
    if (this.salvandoEdicao()) return;
    this.coordenacaoEmEdicao.set(null);
  }

  salvarEdicaoCoordenacao(): void {
    const alvo = this.coordenacaoEmEdicao();
    if (!alvo || this.editCoordForm.invalid) return;
    const v = this.editCoordForm.getRawValue();

    this.salvandoEdicao.set(true);
    this.adminService
      .atualizarCoordenacao(alvo.id, {
        nome: v.nome.trim(),
        coordenadorId: v.coordenadorId || null,
        prazoInternoDiaOffset: Number(v.prazoInternoDiaOffset),
        prazoInternoHora: v.prazoInternoHora || '18:00',
        ativa: v.ativa
      })
      .subscribe({
        next: () => {
          this.salvandoEdicao.set(false);
          this.coordenacaoEmEdicao.set(null);
          this.carregarDados();
          this.toast.success('Coordenação atualizada com sucesso!');
        },
        error: (err) => {
          this.salvandoEdicao.set(false);
          this.toast.error(err.error?.message || 'Erro ao atualizar coordenação.');
        }
      });
  }

  abrirModalEditarUsuario(u: UsuarioResponse): void {
    this.editUsuarioForm.reset({
      nome: u.nome,
      perfil: u.perfil,
      funcao: u.funcao ?? 'SUPERVISOR',
      coordenacaoId: u.coordenacaoId || '',
      ativo: u.ativo
    });
    this.usuarioEmEdicao.set(u);
  }

  aoAlterarPerfilEdicao(): void {
    if (this.editUsuarioForm.controls.perfil.value === 'SUPERVISOR' && !this.editUsuarioForm.controls.funcao.value) {
      this.editUsuarioForm.controls.funcao.setValue('SUPERVISOR');
    }
  }

  fecharModalEditarUsuario(): void {
    if (this.salvandoEdicao()) return;
    this.usuarioEmEdicao.set(null);
  }

  salvarEdicaoUsuario(): void {
    const alvo = this.usuarioEmEdicao();
    if (!alvo || this.editUsuarioForm.invalid) return;
    const v = this.editUsuarioForm.getRawValue();
    const proprioUsuario = alvo.id === this.auth.user()?.id;

    this.salvandoEdicao.set(true);
    this.adminService
      .atualizarUsuario(alvo.id, {
        nome: v.nome.trim(),
        perfil: v.perfil,
        funcao: v.perfil === 'SUPERVISOR' ? (v.funcao || 'SUPERVISOR') : null,
        coordenacaoId: v.perfil === 'SUPERVISOR' && v.coordenacaoId ? v.coordenacaoId : null,
        ativo: proprioUsuario ? true : v.ativo
      })
      .subscribe({
        next: () => {
          this.salvandoEdicao.set(false);
          this.usuarioEmEdicao.set(null);
          this.carregarDados();
          this.toast.success('Usuário atualizado com sucesso!');
        },
        error: (err) => {
          this.salvandoEdicao.set(false);
          this.toast.error(err.error?.message || 'Erro ao atualizar usuário.');
        }
      });
  }

  abrirModalEditarEscola(e: EscolaResponse): void {
    this.editEscolaForm.reset({
      nome: e.nome,
      endereco: e.endereco || '',
      ativa: e.ativa
    });
    this.escolaEmEdicao.set(e);
  }

  fecharModalEditarEscola(): void {
    if (this.salvandoEdicao()) return;
    this.escolaEmEdicao.set(null);
  }

  salvarEdicaoEscola(): void {
    const alvo = this.escolaEmEdicao();
    if (!alvo || this.editEscolaForm.invalid) return;
    const v = this.editEscolaForm.getRawValue();

    this.salvandoEdicao.set(true);
    this.adminService
      .atualizarEscola(alvo.id, {
        nome: v.nome.trim(),
        endereco: v.endereco.trim(),
        ativa: v.ativa
      })
      .subscribe({
        next: () => {
          this.salvandoEdicao.set(false);
          this.escolaEmEdicao.set(null);
          this.carregarDados();
          this.toast.success('Escola atualizada com sucesso!');
        },
        error: (err) => {
          this.salvandoEdicao.set(false);
          this.toast.error(err.error?.message || 'Erro ao atualizar escola.');
        }
      });
  }

  criarCoordenacao(): void {
    if (this.coordForm.invalid) return;
    const v = this.coordForm.getRawValue();
    this.adminService
      .criarCoordenacao({
        nome: v.nome,
        coordenadorId: v.coordenadorId || null,
        prazoInternoDiaOffset: Number(v.prazoInternoDiaOffset),
        prazoInternoHora: v.prazoInternoHora || '18:00',
        ativa: true
      })
      .subscribe({
        next: () => {
          this.coordForm.reset({ nome: '', coordenadorId: '', prazoInternoDiaOffset: -1, prazoInternoHora: '18:00' });
          this.carregarDados();
          this.toast.success('Coordenação cadastrada!');
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao cadastrar coordenação.')
      });
  }

  alterarCoordenadorDaCoord(c: CoordenacaoResponse, novoCoordenadorId: string): void {
    this.adminService
      .atualizarCoordenacao(c.id, {
        nome: c.nome,
        coordenadorId: novoCoordenadorId || null,
        prazoInternoDiaOffset: c.prazoInternoDiaOffset,
        prazoInternoHora: (c.prazoInternoHora || '18:00').slice(0, 5),
        ativa: c.ativa
      })
      .subscribe({
        next: () => {
          this.carregarDados();
          this.toast.success(`Coordenador de ${c.nome} atualizado.`);
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar coordenador.')
      });
  }

  renomearCoordenacao(c: CoordenacaoResponse): void {
    const novoNome = prompt(`Novo nome para a coordenação "${c.nome}":`, c.nome);
    if (!novoNome || !novoNome.trim() || novoNome.trim() === c.nome) return;
    this.adminService
      .atualizarCoordenacao(c.id, {
        nome: novoNome.trim(),
        coordenadorId: c.coordenadorId || null,
        prazoInternoDiaOffset: c.prazoInternoDiaOffset,
        prazoInternoHora: (c.prazoInternoHora || '18:00').slice(0, 5),
        ativa: c.ativa
      })
      .subscribe({
        next: () => {
          this.carregarDados();
          this.toast.success('Coordenação renomeada!');
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao renomear coordenação.')
      });
  }

  alternarStatusCoordenacao(c: CoordenacaoResponse): void {
    this.adminService
      .atualizarCoordenacao(c.id, {
        nome: c.nome,
        coordenadorId: c.coordenadorId || null,
        prazoInternoDiaOffset: c.prazoInternoDiaOffset,
        prazoInternoHora: (c.prazoInternoHora || '18:00').slice(0, 5),
        ativa: !c.ativa
      })
      .subscribe({
        next: () => {
          this.carregarDados();
          this.toast.info(`Coordenação ${!c.ativa ? 'ativada' : 'inativada'}.`);
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao alterar status da coordenação.')
      });
  }

  abrirAbaPrazo(): void {
    this.aba.set('PRAZO');
    this.metaVisitas.set(this.prefs.visitGoal());
    this.dashboardService.obterConfiguracaoPrazo().subscribe((cfg) => {
      this.prazoDiaOffset.set(cfg.diaOffset);
      this.prazoHora.set(cfg.horaLimite.slice(0, 5));
    });
  }

  salvarPrazoEMeta(): void {
    this.salvandoPrazo.set(true);
    this.prefs.setVisitGoal(this.metaVisitas());
    this.dashboardService
      .atualizarConfiguracaoPrazo({
        diaOffset: this.prazoDiaOffset(),
        horaLimite: this.prazoHora(),
        aplicarAosRascunhosAbertos: this.aplicarRascunhos()
      })
      .subscribe({
        next: () => {
          this.salvandoPrazo.set(false);
          this.prefs.atualizarDiaOffset(this.prazoDiaOffset());
          this.toast.success('Prazo oficial e meta de visitas salvos!');
        },
        error: (err) => {
          this.salvandoPrazo.set(false);
          this.toast.error(err.error?.message || 'Erro ao salvar prazo.');
        }
      });
  }

  criarEscola(): void {
    if (this.escolaForm.invalid) return;
    this.adminService.criarEscola(this.escolaForm.getRawValue()).subscribe({
      next: () => {
        this.escolaForm.reset();
        this.carregarDados();
        this.toast.success('Escola cadastrada!');
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao cadastrar escola.')
    });
  }

  alternarStatusEscola(e: EscolaResponse): void {
    this.adminService
      .atualizarEscola(e.id, { nome: e.nome, endereco: e.endereco, ativa: !e.ativa })
      .subscribe(() => {
        this.carregarDados();
        this.toast.info(`Escola ${!e.ativa ? 'ativada' : 'inativada'}.`);
      });
  }

  possuiEscola(u: UsuarioResponse, escolaId: string): boolean {
    return u.escolas.some((e) => e.id === escolaId);
  }

  alternarVinculoMatriz(u: UsuarioResponse, escolaId: string): void {
    const atual = new Set(u.escolas.map((e) => e.id));
    if (atual.has(escolaId)) {
      atual.delete(escolaId);
    } else {
      atual.add(escolaId);
    }
    this.adminService.vincularEscolas(u.id, [...atual]).subscribe({
      next: (atualizado) => {
        this.usuarios.update((list) => list.map((x) => (x.id === u.id ? atualizado : x)));
        this.toast.success(`Vínculos de ${u.nome} atualizados.`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar vínculo.')
    });
  }

  criarUsuario(): void {
    if (this.usuarioForm.invalid) return;
    const v = this.usuarioForm.getRawValue();
    this.adminService
      .criarUsuario({
        nome: v.nome,
        email: v.email,
        perfil: v.perfil,
        funcao: v.perfil === 'SUPERVISOR' ? v.funcao : null,
        coordenacaoId: v.perfil === 'SUPERVISOR' && v.coordenacaoId ? v.coordenacaoId : null
      })
      .subscribe({
        next: () => {
          this.usuarioForm.reset({ perfil: 'SUPERVISOR', funcao: 'SUPERVISOR', coordenacaoId: '' });
          this.carregarDados();
          this.toast.success('Usuário cadastrado com a senha padrão 12345678!');
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao criar usuário.')
      });
  }

  alterarCoordenacaoUsuario(u: UsuarioResponse, novaCoordenacaoId: string): void {
    this.adminService
      .atualizarUsuario(u.id, {
        nome: u.nome,
        perfil: u.perfil,
        funcao: u.funcao ?? null,
        coordenacaoId: novaCoordenacaoId || null,
        ativo: u.ativo
      })
      .subscribe({
        next: () => {
          this.carregarDados();
          this.toast.success(`Coordenação de ${u.nome} atualizada.`);
        },
        error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar coordenação.')
      });
  }

  alternarStatusUsuario(u: UsuarioResponse): void {
    this.adminService
      .atualizarUsuario(u.id, {
        nome: u.nome,
        perfil: u.perfil,
        funcao: u.funcao ?? null,
        coordenacaoId: u.coordenacaoId ?? null,
        ativo: !u.ativo
      })
      .subscribe(() => {
        this.carregarDados();
        this.toast.info(`Usuário ${!u.ativo ? 'ativado' : 'inativado'}.`);
      });
  }

  resetarSenha(u: UsuarioResponse): void {
    const nova = prompt(`Digite a nova senha temporária para ${u.nome} (mín. 6 caracteres):`, '12345678');
    if (!nova || nova.length < 6) {
      if (nova !== null) this.toast.warning('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    this.adminService.resetarSenha(u.id, nova).subscribe({
      next: () => this.toast.success(`Senha de ${u.nome} atualizada!`),
      error: (err) => this.toast.error(err.error?.message || 'Erro ao atualizar senha.')
    });
  }

  abrirModalExcluirUsuario(u: UsuarioResponse): void {
    if (this.auth.perfil() !== 'ADMIN' || u.id === this.auth.user()?.id) return;
    this.usuarioParaExcluir.set(u);
  }

  fecharModalExcluirUsuario(): void {
    if (this.excluindoUsuario()) return;
    this.usuarioParaExcluir.set(null);
  }

  abrirModalExcluirEscola(e: EscolaResponse): void {
    if (this.auth.perfil() !== 'ADMIN') return;
    this.escolaParaExcluir.set(e);
  }

  fecharModalExcluirEscola(): void {
    if (this.excluindoEscola()) return;
    this.escolaParaExcluir.set(null);
  }

  confirmarExclusaoEscola(): void {
    const alvo = this.escolaParaExcluir();
    if (!alvo || this.auth.perfil() !== 'ADMIN') return;

    this.excluindoEscola.set(true);
    this.adminService.excluirEscola(alvo.id).subscribe({
      next: () => {
        this.excluindoEscola.set(false);
        this.escolaParaExcluir.set(null);
        this.carregarDados();
        this.toast.success(`Escola "${alvo.nome}" excluída permanentemente.`);
      },
      error: (err) => {
        this.excluindoEscola.set(false);
        this.toast.error(err.error?.message || 'Erro ao excluir escola.');
      }
    });
  }

  abrirModalExcluirCoordenacao(c: CoordenacaoResponse): void {
    if (this.auth.perfil() !== 'ADMIN') return;
    this.coordenacaoParaExcluir.set(c);
  }

  fecharModalExcluirCoordenacao(): void {
    if (this.excluindoCoordenacao()) return;
    this.coordenacaoParaExcluir.set(null);
  }

  confirmarExclusaoCoordenacao(): void {
    const alvo = this.coordenacaoParaExcluir();
    if (!alvo || this.auth.perfil() !== 'ADMIN') return;

    this.excluindoCoordenacao.set(true);
    this.adminService.excluirCoordenacao(alvo.id).subscribe({
      next: () => {
        this.excluindoCoordenacao.set(false);
        this.coordenacaoParaExcluir.set(null);
        this.carregarDados();
        this.toast.success(`Coordenação "${alvo.nome}" excluída permanentemente.`);
      },
      error: (err) => {
        this.excluindoCoordenacao.set(false);
        this.toast.error(err.error?.message || 'Erro ao excluir coordenação.');
      }
    });
  }

  confirmarExclusaoUsuario(): void {
    const alvo = this.usuarioParaExcluir();
    if (!alvo || this.auth.perfil() !== 'ADMIN') return;

    this.excluindoUsuario.set(true);
    this.adminService.excluirUsuario(alvo.id).subscribe({
      next: () => {
        this.excluindoUsuario.set(false);
        this.usuarioParaExcluir.set(null);
        this.carregarDados();
        this.toast.success(`Usuário ${alvo.nome} excluído permanentemente.`);
      },
      error: (err) => {
        this.excluindoUsuario.set(false);
        this.toast.error(err.error?.message || 'Erro ao excluir usuário.');
      }
    });
  }

  aprovarRecuperacao(r: RecuperacaoSenhaResponse): void {
    this.adminService.aprovarRecuperacaoSenha(r.id).subscribe({
      next: () => {
        this.carregarDados();
        this.toast.success(`Recuperação aprovada! Senha de ${r.usuarioNome} redefinida para 12345678.`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao aprovar recuperação de senha.')
    });
  }

  recusarRecuperacao(r: RecuperacaoSenhaResponse): void {
    const motivo = prompt(`Motivo da recusa para ${r.usuarioNome} (opcional):`) ?? '';
    this.adminService.recusarRecuperacaoSenha(r.id, motivo).subscribe({
      next: () => {
        this.carregarDados();
        this.toast.info(`Solicitação de recuperação de ${r.usuarioNome} recusada.`);
      },
      error: (err) => this.toast.error(err.error?.message || 'Erro ao recusar recuperação de senha.')
    });
  }
}
