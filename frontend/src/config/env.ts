/** Point d'accès unique aux variables d'environnement Vite (remplacé sous Jest). */
export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined) || '/api',
  stripePublishableKey: (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined) || '',
  /** Devise d'affichage par défaut (doit correspondre à CURRENCY côté backend) */
  currency: ((import.meta.env.VITE_CURRENCY as string | undefined) || 'tnd').toLowerCase(),
};
