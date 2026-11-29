import type { CategoryCount, Product, ProductPage, ProductQuery } from '../types';
import { api } from './api';

export const productService = {
  async list(query: ProductQuery = {}): Promise<ProductPage> {
    const params = Object.fromEntries(
      Object.entries(query).filter(([, value]) => value !== undefined && value !== '' && value !== false),
    );
    const { data } = await api.get<ProductPage>('/products', { params });
    return data;
  },

  async get(id: string): Promise<Product> {
    const { data } = await api.get<Product>(`/products/${id}`);
    return data;
  },

  async categories(): Promise<CategoryCount[]> {
    const { data } = await api.get<CategoryCount[]>('/products/categories');
    return data;
  },
};
