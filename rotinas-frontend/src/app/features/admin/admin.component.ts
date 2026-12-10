import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminService } from '../../core/services/admin.service';
import { EscolaResponse, Funcao, Perfil, UsuarioResponse } from '../../core/models/api.models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <h2>Administração</h2>

    <div class="admin-grid">
      <section class="card">
        <h3>Nova Escola</h3>
        <form [formGroup]="escolaForm" (ngSubmit)="criarEscola()">
          <div class="field">
            <label>Nome da Escola *</label>
            <input formControlName="nome" placeholder="Ex: U.E. Gomes de Souza" />
          </div>
          <div class="field">
            <label>Endereço</label>
            <input formControlName="endereco" placeholder="Rua / Bairro" />
          </div>
          <button class="btn-primary" type="submit" [disabled]="escolaForm.invalid">Cadastrar Escola</button>
        </form>

        <ul class="simple-list">
          @for (e of escolas(); track e.id) {
            <li><strong>{{ e.nome }}</strong> <small class="muted">{{ e.endereco }}</small></li>
          }
        </ul>
      </section>

      <section class="card">
        <h3>Novo Usuário</h3>
        <form [formGroup]="usuarioForm" (ngSubmit)="criarUsuario()">
          <div class="field">
            <label>Nome *</label>
            <input formControlName="nome" />
          </div>
          <div class="field">
            <label>E-mail *</label>
            <input type="email" formControlName="email" />
          </div>
          <div class="field">
            <label>Senha inicial * (mín. 6)</label>
            <input type="password" formControlName="senha" />
          </div>
          <div class="field-row">
            <div class="field">
              <label>Perfil *</label>
              <select formControlName="perfil">
                <option value="SUPERVISOR">Supervisor</option>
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
            }
          </div>
          <button class="btn-primary" type="submit" [disabled]="usuarioForm.invalid">Cadastrar Usuário</button>
        </form>
      </section>
    </div>

    <section class="card">
      <h3>Usuários e Escolas Vinculadas</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Perfil / Função</th>
              <th>Escolas Destinadas</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            @for (u of usuarios(); track u.id) {
              <tr>
                <td><strong>{{ u.nome }}</strong></td>
                <td>{{ u.email }}</td>
                <td>{{ u.perfil }} {{ u.funcao ? '(' + u.funcao + ')' : '' }}</td>
                <td>
                  @for (e of u.escolas; track e.id) {
                    <span class="chip">{{ e.nome }}</span>
                  } @empty {
                    <span class="muted">Nenhuma</span>
                  }
                </td>
                <td>
                  @if (u.perfil === 'SUPERVISOR') {
                    <button class="btn-xs btn-ghost" (click)="abrirVinculo(u)">Vincular Escolas</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (usuarioVinculo(); as uv) {
      <div class="modal-backdrop" (click)="usuarioVinculo.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <h3>Escolas de {{ uv.nome }}</h3>
          <div class="checkbox-list">
            @for (e of escolas(); track e.id) {
              <label class="check-row">
                <input
                  type="checkbox"
                  [checked]="selecionadas().has(e.id)"
                  (change)="toggleEscola(e.id)"
                />
                {{ e.nome }}
              </label>
            }
          </div>
          <div class="modal-actions">
            <button class="btn-ghost" (click)="usuarioVinculo.set(null)">Cancelar</button>
            <button class="btn-primary" (click)="salvarVinculo()">Salvar Vínculos</button>
          </div>
        </div>
      </div>
    }
  `
})
export class AdminComponent implements OnInit {
  private fb = inject(FormBuilder);
  private adminService = inject(AdminService);

  usuarios = signal<UsuarioResponse[]>([]);
  escolas = signal<EscolaResponse[]>([]);
  usuarioVinculo = signal<UsuarioResponse | null>(null);
  selecionadas = signal<Set<string>>(new Set());

  escolaForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    endereco: ['']
  });

  usuarioForm = this.fb.nonNullable.group({
    nome: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
    perfil: ['SUPERVISOR' as Perfil, Validators.required],
    funcao: ['SUPERVISOR' as Funcao]
  });

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(): void {
    this.adminService.listarUsuarios().subscribe((u) => this.usuarios.set(u));
    this.adminService.listarEscolas().subscribe((e) => this.escolas.set(e));
  }

  criarEscola(): void {
    if (this.escolaForm.invalid) return;
    this.adminService.criarEscola(this.escolaForm.getRawValue()).subscribe(() => {
      this.escolaForm.reset();
      this.carregarDados();
    });
  }

  criarUsuario(): void {
    if (this.usuarioForm.invalid) return;
    const v = this.usuarioForm.getRawValue();
    this.adminService
      .criarUsuario({
        nome: v.nome,
        email: v.email,
        senha: v.senha,
        perfil: v.perfil,
        funcao: v.perfil === 'SUPERVISOR' ? v.funcao : null
      })
      .subscribe(() => {
        this.usuarioForm.reset({ perfil: 'SUPERVISOR', funcao: 'SUPERVISOR' });
        this.carregarDados();
      });
  }

  abrirVinculo(u: UsuarioResponse): void {
    this.usuarioVinculo.set(u);
    this.selecionadas.set(new Set(u.escolas.map((e) => e.id)));
  }

  toggleEscola(id: string): void {
    const next = new Set(this.selecionadas());
    next.has(id) ? next.delete(id) : next.add(id);
    this.selecionadas.set(next);
  }

  salvarVinculo(): void {
    const u = this.usuarioVinculo();
    if (!u) return;
    this.adminService.vincularEscolas(u.id, [...this.selecionadas()]).subscribe(() => {
      this.usuarioVinculo.set(null);
      this.carregarDados();
    });
  }
}
