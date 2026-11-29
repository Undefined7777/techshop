export type Category =
  | 'laptops'
  | 'desktops'
  | 'components'
  | 'peripherals'
  | 'monitors'
  | 'storage'
  | 'networking'
  | 'accessories';

export interface Product {
  id: string;
  name: string;
  description: string;
  /** Prix en centimes */
  price: number;
  category: Category;
  brand?: string;
  stock: number;
  image: string;
  isActive: boolean;
}

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface ProductQuery {
  category?: Category;
  search?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name';
  page?: number;
  limit?: number;
  inStock?: boolean;
}

export interface CategoryCount {
  slug: Category;
  count: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  lineTotal: number;
}

export interface Cart {
  token: string | null;
  items: CartItem[];
  totalQuantity: number;
  subtotal: number;
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface CheckoutPayload {
  email: string;
  shippingAddress: ShippingAddress;
}

export interface PaymentIntentResponse {
  orderId: string;
  clientSecret: string;
  amount: number;
  currency: string;
  /** Montant réellement débité par Stripe (ex. EUR quand les prix sont en TND) */
  chargeAmount?: number;
  chargeCurrency?: string;
  exchangeRate?: number;
}

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'canceled';

export interface OrderItem {
  product: string;
  name: string;
  image?: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  email: string;
  items: OrderItem[];
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  shippingAddress: ShippingAddress;
  createdAt: string;
  paidAt?: string;
  chargeAmount?: number;
  chargeCurrency?: string;
  exchangeRate?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiErrorBody {
  error: { message: string; details?: unknown };
}
