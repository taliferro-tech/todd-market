import { PublicProduct, Variant } from '../../models/storefront.model';

/** What the buy button can do for the current pick. */
export type StockState = 'in' | 'low' | 'backorder' | 'out' | 'none';

/** The product's options that have values (size, colour), in order. */
export function usableOptions ( p: PublicProduct | null ): { name: string; values: string[] }[] {
  return ( p?.options || [] ).filter( ( o ) => o.values.length );
}

/** The variant matching every pick, if there is one. */
export function matchVariant ( p: PublicProduct, picks: Record<string, string> ): Variant | null {
  const options = usableOptions( p );
  if ( !options.length ) return p.variants[0] || null;
  return p.variants.find( ( v ) => options.every( ( o ) => v.options[o.name] === picks[o.name] ) ) || null;
}

export function stockState ( p: PublicProduct, v: Variant | null ): StockState {
  if ( !v ) return p.variants.length ? 'none' : ( p.available ? 'in' : 'out' );
  if ( v.backorder ) return 'backorder';
  if ( !v.available ) return 'out';
  return v.left ? 'low' : 'in';
}

/** The value asked for (a link's ?size=10, any case), else the first variant in stock, else the first. */
export function startPicks ( p: PublicProduct, asked: ( name: string ) => string | null = () => null ): Record<string, string> {
  const start = p.variants.find( ( v ) => v.available ) || p.variants[0];
  const picks: Record<string, string> = {};
  for ( const o of usableOptions( p ) ) {
    const want = asked( o.name );
    const match = want ? o.values.find( ( v ) => v.toLowerCase() === want.toLowerCase() ) : null;
    picks[o.name] = match || start?.options[o.name] || o.values[0];
  }
  return picks;
}

/** Sold out with the other picks kept (hidden sizes aren't in the list at all). */
export function isOutWith ( p: PublicProduct, picks: Record<string, string>, name: string, value: string ): boolean {
  const v = matchVariant( p, { ...picks, [name]: value } );
  return !v || ( !v.available && !v.backorder );
}

/** A CSS colour for a colour name, or null when the browser doesn't know it. */
export function swatchColor ( value: string ): string | null {
  if ( typeof CSS === 'undefined' || !CSS.supports ) return null;
  const color = value.toLowerCase().replace( /\s+/g, '' );
  return CSS.supports( 'color', color ) ? color : null;
}

export function optionLabel ( name: string ): string {
  return name === 'colour' ? 'Colour' : name.charAt( 0 ).toUpperCase() + name.slice( 1 );
}

/** ?with=a,b: the other products to show beside this one (an ad showing two shirts), at most 3, no repeats. */
export function companionIds ( raw: string | null, mainId: string ): string[] {
  const ids = ( raw || '' ).split( ',' ).map( ( s ) => s.trim() ).filter( ( s ) => /^[A-Za-z0-9_-]{1,128}$/.test( s ) && s !== mainId );
  return [...new Set( ids )].slice( 0, 3 );
}
