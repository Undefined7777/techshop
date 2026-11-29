import type { CheckoutPayload, Order, PaymentIntentResponse } from '../types';
import { api } from './api';

export const checkoutService = {
  async createPaymentIntent(payload: CheckoutPayload): Promise<PaymentIntentResponse> {
    const { data } = await api.post<PaymentIntentResponse>('/checkout/payment-intent', payload);
    return data;
  },
};

export const orderService = {
  async get(id: string, paymentIntent?: string | null): Promise<Order> {
    const { data } = await api.get<Order>(`/orders/${id}`, {
      params: paymentIntent ? { paymentIntent } : undefined,
    });
    return data;
  },

  async mine(): Promise<Order[]> {
    const { data } = await api.get<Order[]>('/orders/mine');
    return data;
  },
};
