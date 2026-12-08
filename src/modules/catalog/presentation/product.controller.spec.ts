import { CatalogService } from '../application/catalog.service';
import { ProductController } from './product.controller';

describe('ProductController', () => {
  const createProduct = jest.fn();
  const listProducts = jest.fn();
  const getProduct = jest.fn();
  const updateProduct = jest.fn();
  const linkProtocolToProduct = jest.fn();
  const unlinkProtocolFromProduct = jest.fn();
  const controller = new ProductController({
    createProduct,
    listProducts,
    getProduct,
    updateProduct,
    linkProtocolToProduct,
    unlinkProtocolFromProduct,
  } as unknown as CatalogService);

  beforeEach(() => jest.clearAllMocks());

  it('delegates product creation and listing', () => {
    const input = { code: 'TREINO', name: 'Treino', price: '99.90' };
    const result = { id: 'product-1' };
    createProduct.mockReturnValue(result);
    listProducts.mockReturnValue([result]);

    expect(controller.create(input as never)).toBe(result);
    expect(createProduct).toHaveBeenCalledWith(input);
    expect(controller.list()).toEqual([result]);
    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  it('delegates product retrieval and update', () => {
    const result = { id: 'product-1' };
    const input = { name: 'Novo nome' };
    getProduct.mockReturnValue(result);
    updateProduct.mockReturnValue(result);

    expect(controller.getById('product-1')).toBe(result);
    expect(getProduct).toHaveBeenCalledWith('product-1');
    expect(controller.update('product-1', input as never)).toBe(result);
    expect(updateProduct).toHaveBeenCalledWith('product-1', input);
  });

  it('delegates protocol linking and unlinking', () => {
    linkProtocolToProduct.mockReturnValue({ success: true });
    unlinkProtocolFromProduct.mockReturnValue({ success: true });

    expect(controller.linkProtocol('product-1', 'protocol-1')).toEqual({
      success: true,
    });
    expect(linkProtocolToProduct).toHaveBeenCalledWith(
      'product-1',
      'protocol-1',
    );
    expect(controller.unlinkProtocol('product-1', 'protocol-1')).toEqual({
      success: true,
    });
    expect(unlinkProtocolFromProduct).toHaveBeenCalledWith(
      'product-1',
      'protocol-1',
    );
  });
});
