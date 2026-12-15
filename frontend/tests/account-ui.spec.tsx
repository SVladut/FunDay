// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('A configured API opens the Romanian sign-in screen and protects the game', async () => {
  vi.stubEnv('VITE_API_URL', 'https://api.example.test');
  const fetcher = vi.fn(async () => new Response(null, { status: 401 }));
  vi.stubGlobal('fetch', fetcher);
  const { AccountGate } = await import('../src/account/account-ui.tsx');
  render(<AccountGate><h1>Pagina jocului</h1></AccountGate>);
  expect(await screen.findByRole('heading', { name: 'Intră în cont' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Pagina jocului' })).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Continuă pe acest dispozitiv' })); });
  expect(await screen.findByRole('heading', { name: 'Pagina jocului' })).toBeTruthy();
});
