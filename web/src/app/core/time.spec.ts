import { timeLeft } from './time';

const MINUTE = 60_000;

describe('timeLeft', () => {
  it.each([
    [72 * 60 * MINUTE, '3 días'],
    [47 * 60 * MINUTE, '1 día'],
    [23.5 * 60 * MINUTE, '23 horas'],
    [61 * MINUTE, '1 hora'],
    [59 * MINUTE, '59 minutos'],
    [20_000, 'menos de un minuto'],
    [0, null],
    [-5, null],
  ])('%d ms is %s', (ms, text) => expect(timeLeft(ms)).toBe(text));
});
