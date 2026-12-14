import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/login/login.component';
import { ShellComponent } from './layout/shell.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { MinhaRotinaComponent } from './features/minha-rotina/minha-rotina.component';
import { MeuHistoricoComponent } from './features/meu-historico/meu-historico.component';
import { FrequenciaComponent } from './features/frequencia/frequencia.component';
import { SolicitacoesComponent } from './features/solicitacoes/solicitacoes.component';
import { RelatoriosComponent } from './features/relatorios/relatorios.component';
import { AdminComponent } from './features/admin/admin.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        component: DashboardComponent,
        canActivate: [roleGuard(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])]
      },
      {
        path: 'minha-rotina',
        component: MinhaRotinaComponent,
        canActivate: [roleGuard(['ADMIN', 'SUPERVISOR'])]
      },
      {
        path: 'meu-historico',
        component: MeuHistoricoComponent,
        canActivate: [roleGuard(['ADMIN', 'SUPERVISOR'])]
      },
      {
        path: 'frequencia',
        component: FrequenciaComponent,
        canActivate: [roleGuard(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])]
      },
      {
        path: 'solicitacoes',
        component: SolicitacoesComponent,
        canActivate: [roleGuard(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])]
      },
      {
        path: 'relatorios',
        component: RelatoriosComponent,
        canActivate: [roleGuard(['ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR'])]
      },
      {
        path: 'admin',
        component: AdminComponent,
        canActivate: [roleGuard(['ADMIN'])]
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
    ]
  },
  { path: '**', redirectTo: 'login' }
];
