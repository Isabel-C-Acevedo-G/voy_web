import { inject } from '@angular/core';
import { CanMatchFn, Routes } from '@angular/router';

import { AuthService } from './core/services/auth.service';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { roleGuard } from './core/guards/role.guard';

const publicLandingMatch: CanMatchFn = () => !inject(AuthService).isAuthenticated();

export const routes: Routes = [
  {
    path: 'login',
    title: 'Login · VOY',
    data: { public: true },
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    title: 'Registro · VOY',
    data: { public: true },
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'olvidar-clave',
    title: 'Recuperar contraseña · VOY',
    data: { public: true },
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'restablecer-clave',
    title: 'Nueva contraseña · VOY',
    data: { public: true },
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: '',
    title: 'VOY',
    data: { public: true },
    canMatch: [publicLandingMatch],
    loadComponent: () => import('./features/landing/landing').then((m) => m.Landing),
  },
  {
    path: '',
    title: 'Inicio · VOY',
    canActivate: [authGuard],
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'bicicletas',
    title: 'Bicicletas · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ciclista', 'administrador', 'vigilante'] },
    loadComponent: () => import('./features/bicicletas/bicicletas').then((m) => m.Bicicletas),
  },
  {
    path: 'reservas',
    title: 'Reservas · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ciclista', 'administrador', 'vigilante'] },
    loadComponent: () => import('./features/reservas/reservas').then((m) => m.Reservas),
  },
  {
    path: 'perfil',
    title: 'Perfil · VOY',
    canActivate: [authGuard],
    loadComponent: () => import('./features/perfil/perfil').then((m) => m.Perfil),
  },
  {
    path: 'espacios',
    title: 'Espacios · VOY',
    canActivate: [authGuard],
    loadComponent: () => import('./features/espacios/espacios').then((m) => m.Espacios),
  },
  {
    path: 'ingresos',
    title: 'Ingresos · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador', 'vigilante'] },
    loadComponent: () => import('./features/ingresos/ingresos').then((m) => m.Ingresos),
  },
  {
    path: 'salidas',
    title: 'Salidas · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador', 'vigilante'] },
    loadComponent: () => import('./features/salidas/salidas').then((m) => m.Salidas),
  },
  {
    path: 'incidentes',
    title: 'Incidentes · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador', 'vigilante'] },
    loadComponent: () => import('./features/incidentes/incidentes').then((m) => m.Incidentes),
  },
  {
    path: 'notas',
    title: 'Notas · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador', 'vigilante'] },
    loadComponent: () => import('./features/notas/notas').then((m) => m.Notas),
  },
  {
    path: 'usuarios',
    title: 'Usuarios · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    loadComponent: () => import('./features/usuarios/usuarios').then((m) => m.Usuarios),
  },
  {
    path: 'reportes',
    title: 'Reportes · VOY',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    loadComponent: () => import('./features/reportes/reportes').then((m) => m.Reportes),
  },
  {
    path: 'forbidden',
    title: 'Sin permiso · VOY',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/forbidden/forbidden').then((m) => m.Forbidden),
  },
  {
    path: '**',
    title: 'No encontrado · VOY',
    loadComponent: () => import('./shared/not-found/not-found').then((m) => m.NotFound),
  },
];
