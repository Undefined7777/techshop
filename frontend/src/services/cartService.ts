import type { Cart } from '../types';
import { api } from './api';

export const cartService = {
  async get(): Promise<Cart> {
    const { data } = await api.get<Cart>('/cart');
    return data;
  },

  async addItem(productId: string, quantity = 1): Promise<Cart> {
    const { data } = await api.post<Cart>('/cart/items', { productId, quantity });
    return data;
  },

  async updateItem(productId: string, quantity: number): Promise<Cart> {
    const { data } = await api.patch<Cart>(`/cart/items/${productId}`, { quantity });
    return data;
  },

  async removeItem(productId: string): Promise<Cart> {
    const { data } = await api.delete<Cart>(`/cart/items/${productId}`);
    return data;
  },

  async clear(): Promise<Cart> {
    const { data } = await api.delete<Cart>('/cart');
    return data;
  },
};
