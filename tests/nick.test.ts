import { describe, it, expect } from 'vitest';
import { checkNick, normalizeNick } from '../src/logic/nick';

describe('prezývka', () => {
  it('príliš krátka', () => { expect(checkNick('Ab')).toBe('short'); expect(checkNick('   a ')).toBe('short'); });
  it('bežné prezývky prejdú', () => {
    for (const n of ['Tinko', 'Rexo12', 'Maja', 'Super Lev', 'Čokoláda', 'Dickens', 'Scunthorpe', 'Penelope', 'Sextant']) expect(checkNick(n), n).not.toBe('bad');
  });
  it('vulgarizmy vo všetkých jazykoch sa zachytia, aj s diakritikou, číslami a medzerami', () => {
    for (const n of ['kokot', 'KURVA', 'p1ca', 'Fuck', 'f u c k', 'sh1t', 'Scheiße', 'Scheisse', 'mierda', 'Putain', 'merde', 'j3b', 'puta', 'ArschLoch', 'nigga', 'Piča']) expect(checkNick(n), n).toBe('bad');
  });
  it('tvar Meno Priezvisko je len varovanie', () => {
    expect(checkNick('Jana Nováková')).toBe('realname');
    expect(checkNick('Peter Vlček')).toBe('realname');
    expect(checkNick('Super lev')).toBe('ok');
    expect(checkNick('Mia')).toBe('ok');
  });
  it('normalizácia', () => { expect(normalizeNick('Čšž')).toBe('csz'); expect(normalizeNick('P1c4')).toBe('pica'); });
});
