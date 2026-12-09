import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_VERSION } from '../../core/app-version';

@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  templateUrl: './landing.html',
  host: { class: 'block w-full' },
})
export class Landing {
  readonly version = APP_VERSION;
  readonly menuOpen = signal(false);

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }
}
