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
  {
    code: 'CLUBE-TREINADOR-RUAN',
    name: 'Clube Treinador Ruan',
    description:
      'Assinatura mensal com acesso a biblioteca do Clube, um conteudo tecnico ou educativo por semana, um desafio mensal e pelo menos uma atualizacao de material por mes. Nao inclui prescricao individualizada.',
    price: '39.90',
    billingType: ProductBillingType.RECURRING,
    billingInterval: BillingInterval.MONTHLY,
  },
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
  'TREINO-ESSENCIAL': [
    {
      market: 'OTHER',
      currency: 'USD',
      amount: '29.90',
      stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
      lookupKey: 'protocolo_essencial_usd_2990_world',
      upgradeCouponId: undefined,
    },
  ],
  'CONSULTORIA-ACOMPANHADA': [
    {
      market: 'OTHER',
      currency: 'USD',
      amount: '89.00',
      stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
      lookupKey: 'consultoria_acompanhada_usd_8900_month_world',
      upgradeCouponId: undefined,
    },
  ],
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
      update: {
        name: product.name,
        description: product.description,
        price: product.price,
        billingType: product.billingType,
        billingInterval: product.billingInterval,
        currency: 'USD',
        status: ProductStatus.DRAFT,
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
