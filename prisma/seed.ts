import {
  PrismaClient,
  BillingInterval,
  ProductBillingType,
  ProductStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

const products = [
  {
    code: 'TREINO-ESSENCIAL',
    name: 'Treino Essencial',
    description:
      'Acesso a um protocolo de treino existente e previamente validado, selecionado por uma triagem breve apos a confirmacao do pagamento. Nao inclui prescricao individualizada.',
    price: '29.90',
    billingType: ProductBillingType.ONE_TIME,
    billingInterval: null,
  },
  // CLUBE-TREINADOR-RUAN: sem oferta/preco aprovados; nao semear.
  {
    code: 'CONSULTORIA-ACOMPANHADA',
    name: 'Consultoria Acompanhada',
    description:
      'Consultoria individual com avaliacao, planejamento e prescricao personalizados, entrega pelo MFIT, check-in semanal, ate um ajuste programado por mes, reavaliacao a cada oito semanas e suporte WhatsApp de segunda a sexta com prazo de resposta de ate dois dias uteis.',
    price: '89.00',
    billingType: ProductBillingType.RECURRING,
    billingInterval: BillingInterval.MONTHLY,
  },
] as const;

// Preco unico aprovado: Essencial US$ 29.90, Consultoria US$ 89/mes.
// Todos os mercados apontam para o mesmo price USD ja existente no
// seed (conversao de moeda e do Adaptive Pricing, PR #86, nao daqui).
const MARKETS = ['BR', 'PT', 'EU', 'US', 'CA', 'OTHER'] as const;
const marketPrices: Record<
  string,
  Array<{
    market: string;
    currency: string;
    amount: string;
    stripePriceId: string;
    lookupKey: string;
    upgradeCouponId?: string;
  }>
> = {
  'TREINO-ESSENCIAL': MARKETS.map((market) => ({
    market,
    currency: 'USD',
    amount: '29.90',
    stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
    lookupKey: 'protocolo_essencial_usd_2990_us',
  })),
  'CONSULTORIA-ACOMPANHADA': MARKETS.map((market) => ({
    market,
    currency: 'USD',
    amount: '89.00',
    stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
    lookupKey: 'consultoria_acompanhada_usd_8900_month_us',
    upgradeCouponId: 'cUsp7zmI',
  })),
};
async function main(): Promise<void> {
  for (const product of products) {
    const saved = await prisma.product.upsert({
      where: { code: product.code },
      create: {
        ...product,
        currency: 'USD',
        status: ProductStatus.DRAFT,
      },
      // Rerun do seed nunca rebaixa produto ativo nem sobrescreve
      // preco/moeda/status ja configurados (homologacao ou producao).
      update: {
        name: product.name,
        description: product.description,
      },
    });
    for (const price of marketPrices[product.code] ?? []) {
      await prisma.productPrice.upsert({
        where: {
          productId_market: { productId: saved.id, market: price.market },
        },
        create: { productId: saved.id, ...price },
        update: { ...price, active: true },
      });
    }
  }
}

main()
  .catch((error: unknown) => {
    console.error('Falha ao cadastrar catalogo inicial.', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
