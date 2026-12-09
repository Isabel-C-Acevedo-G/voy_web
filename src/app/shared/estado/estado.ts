import { Component, computed, input } from '@angular/core';

import { claseEstado, textoEstado } from '../../core/utils/etiquetas';

@Component({
  selector: 'app-estado',
  templateUrl: './estado.html',
})
export class Estado {
  readonly valor = input('');
  readonly inactivo = input(false);
  readonly texto = computed(() => textoEstado(this.valor(), this.inactivo()));
  readonly clase = computed(() => claseEstado(this.valor(), this.inactivo()));
}
