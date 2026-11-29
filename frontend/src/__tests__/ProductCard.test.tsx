import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { makeProduct } from '../test/fixtures';

function renderCard(props: Partial<Parameters<typeof ProductCard>[0]> = {}) {
  const onAdd = jest.fn();
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProductCard product={makeProduct()} onAdd={onAdd} {...props} />
    </MemoryRouter>,
  );
  return { onAdd };
}

describe('<ProductCard />', () => {
  it('affiche le nom, la marque, la catégorie et le prix formaté', () => {
    renderCard();
    expect(screen.getByRole('heading', { name: 'Clavier mécanique' })).toBeInTheDocument();
    expect(screen.getByText('Keyforge')).toBeInTheDocument();
    expect(screen.getByText('Périphériques')).toBeInTheDocument();
    expect(screen.getByText(/129\sDT/)).toBeInTheDocument();
    expect(screen.getByText('En stock')).toBeInTheDocument();
  });

  it('appelle onAdd avec l’identifiant du produit', async () => {
    const { onAdd } = renderCard();
    await userEvent.click(screen.getByRole('button', { name: /ajouter clavier mécanique/i }));
    expect(onAdd).toHaveBeenCalledWith('p1');
  });

  it('désactive l’ajout pour un produit en rupture', () => {
    renderCard({ product: makeProduct({ stock: 0 }) });
    expect(screen.getByRole('button', { name: /ajouter/i })).toBeDisabled();
    expect(screen.getByText('Rupture')).toBeInTheDocument();
  });

  it('signale un stock faible', () => {
    renderCard({ product: makeProduct({ stock: 3 }) });
    expect(screen.getByText('Plus que 3')).toBeInTheDocument();
  });

  it('indique un ajout en cours', () => {
    renderCard({ adding: true });
    expect(screen.getByRole('button', { name: /ajouter/i })).toHaveTextContent('Ajout…');
    expect(screen.getByRole('button', { name: /ajouter/i })).toBeDisabled();
  });
});
