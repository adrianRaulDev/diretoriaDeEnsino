import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FiltroRelatorioPeriodo, TipoPeriodoRelatorio } from '../core/models/api.models';
import { obterSegundaFeira } from '../core/utils/date.util';

interface OpcaoNumero {
  valor: number;
  label: string;
}

@Component({
  selector: 'app-filtro-periodo-relatorio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="report-filter-bar">
      <div class="field" style="margin:0;min-width:165px;">
        <label>Recorte de Período</label>
        <select [ngModel]="filtro().tipoPeriodo" (ngModelChange)="alterarTipo($event)">
          <option value="SEMANAL">Semanal</option>
          <option value="MENSAL">Mensal</option>
          <option value="BIMESTRE">Bimestre</option>
          <option value="TRIMESTRE">Trimestre</option>
          <option value="SEMESTRE">Semestre</option>
          <option value="ANUAL">Anual (Ano inteiro)</option>
          <option value="PERSONALIZADO">Personalizado (De / Até)</option>
        </select>
      </div>

      @if (filtro().tipoPeriodo === 'SEMANAL') {
        <div class="field" style="margin:0;min-width:160px;">
          <label>Semana de referência</label>
          <input type="date" [ngModel]="filtro().dataInicio" (ngModelChange)="alterarSemana($event)" />
        </div>
      } @else if (filtro().tipoPeriodo === 'PERSONALIZADO') {
        <div class="field" style="margin:0;min-width:155px;">
          <label>Data Inicial</label>
          <input type="date" [ngModel]="filtro().dataInicio" (ngModelChange)="atualizar({ dataInicio: $event })" />
        </div>
        <div class="field" style="margin:0;min-width:155px;">
          <label>Data Final</label>
          <input type="date" [ngModel]="filtro().dataFim" (ngModelChange)="atualizar({ dataFim: $event })" />
        </div>
      } @else {
        <div class="field" style="margin:0;min-width:110px;">
          <label>Ano</label>
          <select [ngModel]="filtro().ano" (ngModelChange)="atualizar({ ano: +$event })">
            @for (ano of anosDisponiveis; track ano) {
              <option [ngValue]="ano">{{ ano }}</option>
            }
          </select>
        </div>

        @if (filtro().tipoPeriodo !== 'ANUAL') {
          <div class="field" style="margin:0;min-width:210px;">
            <label>Período</label>
            <select [ngModel]="filtro().numeroPeriodo" (ngModelChange)="atualizar({ numeroPeriodo: +$event })">
              @for (op of opcoesNumero(); track op.valor) {
                <option [ngValue]="op.valor">{{ op.label }}</option>
              }
            </select>
          </div>
        }
      }
    </div>
  `
})
export class FiltroPeriodoRelatorioComponent {
  filtro = input.required<FiltroRelatorioPeriodo>();
  filtroChange = output<FiltroRelatorioPeriodo>();

  readonly anosDisponiveis: number[];

  constructor() {
    const atual = new Date().getFullYear();
    this.anosDisponiveis = [atual - 1, atual, atual + 1];
  }

  opcoesNumero(): OpcaoNumero[] {
    switch (this.filtro().tipoPeriodo) {
      case 'MENSAL':
        return [
          { valor: 1, label: 'Janeiro' }, { valor: 2, label: 'Fevereiro' },
          { valor: 3, label: 'Março' }, { valor: 4, label: 'Abril' },
          { valor: 5, label: 'Maio' }, { valor: 6, label: 'Junho' },
          { valor: 7, label: 'Julho' }, { valor: 8, label: 'Agosto' },
          { valor: 9, label: 'Setembro' }, { valor: 10, label: 'Outubro' },
          { valor: 11, label: 'Novembro' }, { valor: 12, label: 'Dezembro' }
        ];
      case 'BIMESTRE':
        return [
          { valor: 1, label: '1º Bimestre (Jan–Fev)' },
          { valor: 2, label: '2º Bimestre (Mar–Abr)' },
          { valor: 3, label: '3º Bimestre (Mai–Jun)' },
          { valor: 4, label: '4º Bimestre (Jul–Ago)' },
          { valor: 5, label: '5º Bimestre (Set–Out)' },
          { valor: 6, label: '6º Bimestre (Nov–Dez)' }
        ];
      case 'TRIMESTRE':
        return [
          { valor: 1, label: '1º Trimestre (Jan–Mar)' },
          { valor: 2, label: '2º Trimestre (Abr–Jun)' },
          { valor: 3, label: '3º Trimestre (Jul–Set)' },
          { valor: 4, label: '4º Trimestre (Out–Dez)' }
        ];
      case 'SEMESTRE':
        return [
          { valor: 1, label: '1º Semestre (Jan–Jun)' },
          { valor: 2, label: '2º Semestre (Jul–Dez)' }
        ];
      default:
        return [];
    }
  }

  alterarTipo(tipoPeriodo: TipoPeriodoRelatorio): void {
    const mesAtual = new Date().getMonth() + 1;
    let numeroPeriodo: number | null = null;
    if (tipoPeriodo === 'MENSAL') numeroPeriodo = mesAtual;
    else if (tipoPeriodo === 'BIMESTRE') numeroPeriodo = Math.ceil(mesAtual / 2);
    else if (tipoPeriodo === 'TRIMESTRE') numeroPeriodo = Math.ceil(mesAtual / 3);
    else if (tipoPeriodo === 'SEMESTRE') numeroPeriodo = mesAtual <= 6 ? 1 : 2;

    this.atualizar({ tipoPeriodo, numeroPeriodo });
  }

  alterarSemana(data: string): void {
    if (!data) return;
    this.atualizar({ dataInicio: obterSegundaFeira(data) });
  }

  atualizar(patch: Partial<FiltroRelatorioPeriodo>): void {
    this.filtroChange.emit({ ...this.filtro(), ...patch });
  }
}
