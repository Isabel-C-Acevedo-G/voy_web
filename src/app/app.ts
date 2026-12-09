import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from './core/services/auth.service';
import { AlertService } from './core/services/alert.service';
import { Sidebar } from './layout/sidebar/sidebar';
import { Alert } from './shared/alert/alert';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, Alert],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly router = inject(Router);

  /** Sidebar solo con sesión y fuera de la portada y los formularios públicos. */
  readonly showShell = signal(false);

  constructor() {
    effect(() => {
      this.auth.isAuthenticated();
      this.syncShell();
    });
  }

  ngOnInit(): void {
    this.auth.restoreSession();
    this.syncShell();
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.syncShell());

    // Muestra flash de logout/sesión en toast Emerald
    const flash = this.auth.flash();
    if (flash) {
      this.alerts.warning(flash);
      this.auth.clearFlash();
    }
  }

  private syncShell(): void {
    const path = (this.router.url.split(/[?#]/)[0] || '/');
    const authForm =
      path === '/login' ||
      path === '/register' ||
      path === '/olvidar-clave' ||
      path === '/restablecer-clave';
    this.showShell.set(this.auth.isAuthenticated() && !authForm && !this.activeRouteIsPublic());
  }

  private activeRouteIsPublic(): boolean {
    let node = this.router.routerState.snapshot.root.firstChild;
    while (node) {
      if (node.data['public'] === true) {
        return true;
      }
      node = node.firstChild;
    }
    return false;
  }
}
