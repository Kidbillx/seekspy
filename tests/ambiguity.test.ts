import { describe, expect, it } from 'vitest';
import { sameWord } from '../src/logic/ambiguity';

describe('nejasná voľba obrázka', () => {
  it('rovnaké slovo rozhoduje podľa jazyka zvoleného hráčom', () => {
    const a = {name:{sk:'Taška',en:'bag',de:'die Tasche',es:'la bolsa',fr:'le sac'}};
    const b = {name:{sk:'taška',en:'school bag',de:'die Schultasche',es:'la mochila',fr:'le cartable'}};
    expect(sameWord(a,b,'sk')).toBe(true);
    for (const l of ['en','de','es','fr'] as const) expect(sameWord(a,b,l)).toBe(false);
  });
});
