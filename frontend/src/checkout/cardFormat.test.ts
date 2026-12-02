import { describe, expect, it } from 'vitest';
import { formatCardNumber, formatExpiry, validateCard } from './cardFormat';

describe('card input formatting', () => {
  it('groups the card number by 4', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('4242 42ab')).toBe('4242 42');
  });
  it('adds the expiry slash', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('1229')).toBe('12/29');
    expect(formatExpiry('12/299')).toBe('12/29');
  });
  it('validates required parts', () => {
    expect(validateCard({ cardNumber: '4242 4242 4242 4242', expiry: '12/29', cvc: '123', cardholder: 'Ann' })).toEqual({});
    expect(Object.keys(validateCard({ cardNumber: '4242', expiry: '13/29', cvc: '1', cardholder: '' })).sort()).toEqual(['cardNumber', 'cardholder', 'cvc', 'expiry']);
  });
});
