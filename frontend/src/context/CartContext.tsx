import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getErrorMessage } from '../services/api';
import { cartService } from '../services/cartService';
import type { Cart } from '../types';
import { useAuth } from './AuthContext';

export const EMPTY_CART: Cart = { token: null, items: [], totalQuantity: 0, subtotal: 0 };

interface CartContextValue {
  cart: Cart;
  loading: boolean;
  /** Identifiants des produits dont une mise à jour est en cours */
  pending: ReadonlySet<string>;
  error: string | null;
  clearError: () => void;
  refresh: () => Promise<void>;
  addItem: (productId: string, quantity?: number) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number) => Promise<boolean>;
  removeItem: (productId: string) => Promise<boolean>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

/**
 * L'état du panier vit côté serveur (source de vérité) : chaque action
 * renvoie le panier complet, que l'on remplace tel quel. Pas de calcul de
 * total côté client, donc pas de divergence possible avec le backend.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const next = await cartService.get();
      if (id === requestId.current) setCart(next);
    } catch (err) {
      if (id === requestId.current) setError(getErrorMessage(err, 'Impossible de charger le panier'));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  // Recharge le panier au démarrage et à chaque changement d'utilisateur.
  useEffect(() => {
    if (!initializing) void refresh();
  }, [initializing, user?.id, refresh]);

  const mutate = useCallback(async (productId: string, action: () => Promise<Cart>) => {
    setPending((prev) => new Set(prev).add(productId));
    setError(null);
    try {
      requestId.current += 1; // invalide un éventuel refresh en vol
      setCart(await action());
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  }, []);

  const addItem = useCallback(
    (productId: string, quantity = 1) => mutate(productId, () => cartService.addItem(productId, quantity)),
    [mutate],
  );
  const updateQuantity = useCallback(
    (productId: string, quantity: number) => mutate(productId, () => cartService.updateItem(productId, quantity)),
    [mutate],
  );
  const removeItem = useCallback(
    (productId: string) => mutate(productId, () => cartService.removeItem(productId)),
    [mutate],
  );
  const clearError = useCallback(() => setError(null), []);

  const value = useMemo(
    () => ({ cart, loading, pending, error, clearError, refresh, addItem, updateQuantity, removeItem }),
    [cart, loading, pending, error, clearError, refresh, addItem, updateQuantity, removeItem],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart doit être utilisé dans <CartProvider>');
  return ctx;
}
