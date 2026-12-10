import { Pipe, PipeTransform } from '@angular/core';

const nf = new Intl.NumberFormat('fr-FR');

@Pipe({ name: 'fcfa' })
export class FcfaPipe implements PipeTransform {
  transform(v: number | null | undefined): string {
    return `${nf.format(Math.round(v ?? 0))} F CFA`;
  }
}
