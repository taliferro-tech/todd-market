import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PublicProduct } from '../../models/storefront.model';
import { BagService } from '../../services/bag.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { MoneyPipe } from '../../shared/money.pipe';
import { isOutWith, matchVariant, optionLabel, startPicks, stockState, swatchColor, usableOptions } from './product-picks';

/**
 * Another product shown under a product page when the link names it
 * (?with=id, for an ad that shows two shirts): photo, price, its own
 * pickers and Add to bag, so it can be bought without leaving the page.
 * An option with only one value (a tee that only comes in black) is
 * picked for the shopper and not shown.
 */
@Component( {
  selector: 'tm-companion',
  standalone: true,
  imports: [RouterLink, IconComponent, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = product();
    <article class="card" [attr.data-cy]="'companion-' + p.id">
      <a class="photo" [routerLink]="['/', p.storeSlug, 'products', p.id]" [attr.aria-label]="p.title">
        @if (p.image) { <img [src]="p.image" alt="" loading="lazy"> } @else { <tm-icon name="shopping-bag" [size]="32" /> }
      </a>
      <div class="body">
        <a class="title" [routerLink]="['/', p.storeSlug, 'products', p.id]">{{ p.title }}</a>
        <p class="price">{{ priceCents() | money }}@if (p.compareAtCents; as c) { <s>{{ c | money }}</s> }</p>

        @for (o of shownOptions(); track o.name) {
          <div class="pills" role="radiogroup" [attr.aria-label]="label(o.name) + ' for ' + p.title">
            @for (v of o.values; track v) {
              <button type="button" role="radio" class="pill" [class.on]="picked()[o.name] === v" [class.out]="isOut(o.name, v)"
                [attr.aria-checked]="picked()[o.name] === v" [attr.aria-label]="label(o.name) + ' ' + v + (isOut(o.name, v) ? ', sold out' : '')" (click)="pick(o.name, v)">
                @if (o.name === 'color' || o.name === 'colour') { <span class="sw" [style.background]="swatch(v) || 'var(--surface2)'"></span> }
                {{ v }}
              </button>
            }
          </div>
        }

        @switch (state()) {
          @case ('out') { <p class="note">That one is sold out. Pick another.</p> }
          @case ('none') { <p class="note">Not available in that combination.</p> }
          @default {
            @if (state() === 'low') { <p class="note">Only {{ variant()?.left }} left</p> }
            @if (state() === 'backorder') { <p class="note">On backorder</p> }
            <button type="button" class="tm-btn tm-btn--primary buy" [disabled]="sample()" (click)="add()">{{ added() ? 'Added · add another' : 'Add to bag · ' + (priceCents() | money) }}</button>
          }
        }
      </div>
    </article>
  `,
  styles: [`
    .card { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 18px; padding: 16px; border-radius: 24px; background: var(--surface); align-items: start; }
    .photo { aspect-ratio: 1; border-radius: 16px; background: var(--bg); display: grid; place-items: center; overflow: hidden; color: var(--muted); }
    .photo img { width: 100%; height: 100%; object-fit: cover; }
    .body { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .title { font-size: 17px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.25; color: var(--text); }
    .price { font-size: 17px; font-weight: 700; margin: 0; display: flex; gap: 8px; align-items: baseline; }
    .price s { font-size: 14px; font-weight: 500; color: var(--muted); }
    .pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .pill { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 46px; height: 40px; padding: 0 10px; border-radius: 12px;
      background: var(--bg); box-shadow: inset 0 0 0 1.5px var(--surface2); border: 0; color: var(--text); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
    .pill.out { color: var(--muted); box-shadow: none; outline: 1.5px dashed var(--surface2); outline-offset: -1.5px; }
    .pill.on, .pill.out.on { box-shadow: inset 0 0 0 2px var(--text); outline: 0; }
    .sw { width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 0 0 1px var(--surface2); }
    .note { margin: 0; font-size: 14px; color: var(--muted); }
    .buy { height: 46px; font-size: 15px; width: 100%; }
    @media (max-width: 560px) {
      .card { grid-template-columns: 96px minmax(0, 1fr); gap: 12px; padding: 12px; }
      .pill { min-width: 0; padding: 0 8px; height: 38px; }
    }
  `],
} )
export class ProductCompanionComponent implements OnInit {
  private readonly bag = inject( BagService );

  readonly product = input.required<PublicProduct>();
  /** A sample store: checkout is off, so the button is too. */
  readonly sample = input( false );

  readonly picked = signal<Record<string, string>>( {} );
  readonly added = signal( false );

  readonly shownOptions = computed( () => usableOptions( this.product() ).filter( ( o ) => o.values.length > 1 ) );
  readonly variant = computed( () => matchVariant( this.product(), this.picked() ) );
  readonly state = computed( () => stockState( this.product(), this.variant() ) );
  readonly priceCents = computed( () => this.variant()?.priceCents ?? this.product().priceCents );

  ngOnInit (): void {
    this.picked.set( startPicks( this.product() ) );
  }

  pick ( name: string, value: string ): void {
    this.picked.update( ( p ) => ( { ...p, [name]: value } ) );
    this.added.set( false );
  }

  isOut ( name: string, value: string ): boolean {
    return isOutWith( this.product(), this.picked(), name, value );
  }

  swatch ( value: string ): string | null { return swatchColor( value ); }
  label ( name: string ): string { return optionLabel( name ); }

  add (): void {
    if ( this.sample() || this.state() === 'out' || this.state() === 'none' ) return;
    this.bag.add( this.product(), { variantId: this.variant()?.id || null } );
    this.added.set( true );
    this.bag.open.set( true );
  }
}
