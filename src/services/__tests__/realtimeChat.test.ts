type Handler = (...args: any[]) => void;

const mockSocket: any = {
  connected: false,
  auth: {} as any,
  handlers: new Map<string, Handler[]>(),
  on: jest.fn(function (this: any, ev: string, fn: Handler) {
    mockSocket.handlers.set(ev, [...(mockSocket.handlers.get(ev) ?? []), fn]);
    return mockSocket;
  }),
  once: jest.fn((ev: string, fn: Handler) => mockSocket.on(ev, fn)),
  off: jest.fn((ev: string, fn: Handler) => {
    mockSocket.handlers.set(
      ev,
      (mockSocket.handlers.get(ev) ?? []).filter((h: Handler) => h !== fn),
    );
    return mockSocket;
  }),
  emit: jest.fn(),
  connect: jest.fn(() => {
    mockSocket.connected = true;
    mockSocket.fire('connect');
    return mockSocket;
  }),
  disconnect: jest.fn(() => mockSocket),
  removeAllListeners: jest.fn(),
  fire(ev: string, ...args: any[]) {
    for (const h of [...(mockSocket.handlers.get(ev) ?? [])]) h(...args);
  },
};

jest.mock('socket.io-client', () => ({ io: jest.fn(() => mockSocket) }));
jest.mock('../api', () => ({ BASE_URL: 'http://localhost:3000/v1' }));
jest.mock('../session', () => ({
  loadSession: jest.fn().mockResolvedValue({ token: 't1' }),
  onSessionChange: jest.fn(),
}));

import { subscribeOrderChat } from '../realtime';

describe('subscribeOrderChat', () => {
  it('subscreve a room, entrega só mensagens do pedido e limpa ao sair', async () => {
    const received: string[] = [];
    const off = await subscribeOrderChat('o1', (m) => received.push(m.texto));

    expect(mockSocket.emit).toHaveBeenCalledWith('chat:subscribe', { orderId: 'o1' });

    mockSocket.fire('chat:message', { id: '1', orderId: 'o1', texto: 'olá' });
    mockSocket.fire('chat:message', { id: '2', orderId: 'outro', texto: 'não' });
    mockSocket.fire('chat:message', { id: '3', texto: 'sem orderId' });
    expect(received).toEqual(['olá', 'sem orderId']);

    // Reconexão: volta a pedir a room.
    mockSocket.emit.mockClear();
    mockSocket.fire('connect');
    expect(mockSocket.emit).toHaveBeenCalledWith('chat:subscribe', { orderId: 'o1' });

    off();
    mockSocket.fire('chat:message', { id: '4', orderId: 'o1', texto: 'depois' });
    expect(received).toHaveLength(2);
  });
});
