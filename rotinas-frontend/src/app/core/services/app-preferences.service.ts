import { Injectable, signal } from '@angular/core';
import { obterSegundaFeira } from '../utils/date.util';

const VISIT_GOAL_KEY = 'rotinas_visit_goal_v1';

@Injectable({ providedIn: 'root' })
export class AppPreferencesService {
  readonly semana = signal<string>(obterSegundaFeira());
  readonly visitGoal = signal<number>(this.loadVisitGoal());
  readonly aguardandoLiberacaoCount = signal<number>(0);

  setVisitGoal(goal: number): void {
    const valid = Math.max(1, Math.min(30, Math.round(Number(goal) || 4)));
    this.visitGoal.set(valid);
    localStorage.setItem(VISIT_GOAL_KEY, String(valid));
  }

  private loadVisitGoal(): number {
    const raw = localStorage.getItem(VISIT_GOAL_KEY);
    const num = raw ? Number(raw) : 4;
    return Number.isFinite(num) && num >= 1 ? num : 4;
  }
}
