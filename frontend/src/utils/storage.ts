/** Accès tolérant au localStorage (navigation privée, stockage bloqué…). */
const KEYS = { cartToken: 'techshop.cartToken', authToken: 'techshop.authToken' } as const;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible : on continue sans persistance */
  }
}

export const storage = {
  getCartToken: () => read(KEYS.cartToken),
  setCartToken: (token: string | null) => write(KEYS.cartToken, token),
  getAuthToken: () => read(KEYS.authToken),
  setAuthToken: (token: string | null) => write(KEYS.authToken, token),
};
