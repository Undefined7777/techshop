import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { api, attachCredentials, captureCartToken, getErrorMessage, getErrorStatus } from '../services/api';
import { cartService } from '../services/cartService';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import { storage } from '../utils/storage';

const config = (): InternalAxiosRequestConfig => ({ headers: new AxiosHeaders() });

function axiosError(status?: number, body?: unknown, code?: string): AxiosError {
  const response = status
    ? ({ status, data: body, headers: {}, statusText: '', config: config() } as AxiosResponse)
    : undefined;
  return new AxiosError('Request failed', code, config(), undefined, response);
}

describe('client API', () => {
  it('utilise l’URL de base configurée', () => {
    expect(api.defaults.baseURL).toBe('http://api.test/api');
  });

  it('joint le JWT et le jeton de panier quand ils existent', () => {
    expect(attachCredentials(config()).headers.get('Authorization')).toBeUndefined();

    storage.setAuthToken('jwt-123');
    storage.setCartToken('cart-abc');
    const headers = attachCredentials(config()).headers;

    expect(headers.get('Authorization')).toBe('Bearer jwt-123');
    expect(headers.get('X-Cart-Token')).toBe('cart-abc');
  });

  it('mémorise le jeton de panier renvoyé par le serveur', () => {
    captureCartToken({ headers: { 'x-cart-token': 'nouveau' } } as unknown as AxiosResponse);
    expect(storage.getCartToken()).toBe('nouveau');
  });

  describe('getErrorMessage', () => {
    it('privilégie le message renvoyé par l’API', () => {
      expect(getErrorMessage(axiosError(409, { error: { message: 'Stock insuffisant' } }))).toBe('Stock insuffisant');
    });

    it('traduit les erreurs réseau et de délai', () => {
      expect(getErrorMessage(axiosError())).toBe('Impossible de joindre le serveur');
      expect(getErrorMessage(axiosError(undefined, undefined, 'ECONNABORTED'))).toMatch(/trop de temps/);
    });

    it('gère les erreurs JS et inconnues', () => {
      expect(getErrorMessage(new Error('boom'))).toBe('boom');
      expect(getErrorMessage('???', 'défaut')).toBe('défaut');
    });

    it('expose le code HTTP', () => {
      expect(getErrorStatus(axiosError(404, {}))).toBe(404);
      expect(getErrorStatus(new Error('x'))).toBeUndefined();
    });
  });
});

describe('services', () => {
  afterEach(() => jest.restoreAllMocks());

  it('cartService appelle les bonnes routes', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: 'cart' });
    const patch = jest.spyOn(api, 'patch').mockResolvedValue({ data: 'cart' });
    const del = jest.spyOn(api, 'delete').mockResolvedValue({ data: 'cart' });

    await expect(cartService.addItem('p1', 2)).resolves.toBe('cart');
    await cartService.updateItem('p1', 5);
    await cartService.removeItem('p1');

    expect(post).toHaveBeenCalledWith('/cart/items', { productId: 'p1', quantity: 2 });
    expect(patch).toHaveBeenCalledWith('/cart/items/p1', { quantity: 5 });
    expect(del).toHaveBeenCalledWith('/cart/items/p1');
  });

  it('productService retire les filtres vides', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: {} });
    await productService.list({ category: 'laptops', search: '', inStock: false, page: 2 });
    expect(get).toHaveBeenCalledWith('/products', { params: { category: 'laptops', page: 2 } });
  });

  it('orderService transmet l’identifiant du PaymentIntent', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: {} });
    await orderService.get('o1', 'pi_123');
    expect(get).toHaveBeenCalledWith('/orders/o1', { params: { paymentIntent: 'pi_123' } });
  });
});
