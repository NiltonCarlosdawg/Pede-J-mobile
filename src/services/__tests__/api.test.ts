import { AxiosError, AxiosHeaders } from 'axios';
import { apiErrorMessage } from '../api';

jest.mock('../session', () => ({
  loadSession: jest.fn().mockResolvedValue(null),
  saveSession: jest.fn(),
  clearStoredSession: jest.fn(),
}));

function axiosError(data: unknown) {
  return new AxiosError('fail', 'ERR', undefined, undefined, {
    status: 400,
    statusText: 'Bad Request',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });
}

describe('apiErrorMessage', () => {
  it('usa a mensagem da API', () => {
    expect(apiErrorMessage(axiosError({ message: 'Código inválido' }), 'x')).toBe(
      'Código inválido',
    );
  });

  it('usa a primeira mensagem de validação', () => {
    expect(apiErrorMessage(axiosError({ message: ['email inválido', 'outra'] }), 'x')).toBe(
      'email inválido',
    );
  });

  it('cai no texto por omissão sem mensagem ou com erro de rede', () => {
    expect(apiErrorMessage(axiosError({}), 'Falhou')).toBe('Falhou');
    expect(apiErrorMessage(new Error('rede'), 'Falhou')).toBe('Falhou');
  });
});
