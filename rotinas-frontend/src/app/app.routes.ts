import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/login/login.component';
import { ShellComponent } from './layout/shell.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { MinhaRotinaComponent } from './features/minha-rotina/minha-rotina.component';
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
        canActivate: [roleGuard(['ADMIN', 'DIRETOR_ENSINO'])]
      },
      {
        path: 'minha-rotina',
        component: MinhaRotinaComponent,
        canActivate: [roleGuard(['ADMIN', 'SUPERVISOR'])]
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
