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
    price: '47.90',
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
    price: '197.00',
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
      market: 'BR',
      currency: 'BRL',
      amount: '47.90',
      stripePriceId: 'price_1UlzbXJKSqr8gbEaaSDsRPTL',
      lookupKey: 'protocolo_essencial_brl_4790',
    },
    {
      market: 'PT',
      currency: 'EUR',
      amount: '29.90',
      stripePriceId: 'price_1Um3MJJKSqr8gbEapajU2X1d',
      lookupKey: 'protocolo_essencial_eur_2990_pt',
    },
    {
      market: 'EU',
      currency: 'EUR',
      amount: '29.90',
      stripePriceId: 'price_1Um3MJJKSqr8gbEapajU2X1d',
      lookupKey: 'protocolo_essencial_eur_2990_pt',
    },
    {
      market: 'US',
      currency: 'USD',
      amount: '29.90',
      stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
      lookupKey: 'protocolo_essencial_usd_2990_us',
    },
    {
      market: 'CA',
      currency: 'CAD',
      amount: '39.90',
      stripePriceId: 'price_1UpBk3JKSqr8gbEaTgNPzKra',
      lookupKey: 'protocolo_essencial_cad_3990_ca',
    },
    {
      market: 'OTHER',
      currency: 'USD',
      amount: '29.90',
      stripePriceId: 'price_1UpBjzJKSqr8gbEa8iOg6JtB',
      lookupKey: 'protocolo_essencial_usd_2990_us',
    },
  ],
  'CONSULTORIA-ACOMPANHADA': [
    {
      market: 'BR',
      currency: 'BRL',
      amount: '197.00',
      stripePriceId: 'price_1Um3NlJKSqr8gbEazKA0MrlF',
      lookupKey: 'consultoria_acompanhada_brl_19700_month_br',
      upgradeCouponId: '3OBXzbt7',
    },
    {
      market: 'PT',
      currency: 'EUR',
      amount: '69.00',
      stripePriceId: 'price_1Um3MQJKSqr8gbEaazfanwBH',
      lookupKey: 'consultoria_acompanhada_eur_6900_month_pt',
      upgradeCouponId: 'stYMeYb3',
    },
    {
      market: 'EU',
      currency: 'EUR',
      amount: '69.00',
      stripePriceId: 'price_1UpEGTJKSqr8gbEakrW5BWra',
      lookupKey: 'consultoria_acompanhada_eur_6900_month_eu',
      upgradeCouponId: 'stYMeYb3',
    },
    {
      market: 'US',
      currency: 'USD',
      amount: '89.00',
      stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
      lookupKey: 'consultoria_acompanhada_usd_8900_month_us',
      upgradeCouponId: 'cUsp7zmI',
    },
    {
      market: 'CA',
      currency: 'CAD',
      amount: '119.00',
      stripePriceId: 'price_1UpEGSJKSqr8gbEa2pQVM78u',
      lookupKey: 'consultoria_acompanhada_cad_11900_month_ca',
      upgradeCouponId: 'X3rbqJ7Q',
    },
    {
      market: 'OTHER',
      currency: 'USD',
      amount: '89.00',
      stripePriceId: 'price_1UpEGQJKSqr8gbEaydL58Anb',
      lookupKey: 'consultoria_acompanhada_usd_8900_month_us',
      upgradeCouponId: 'cUsp7zmI',
    },
  ],
};
async function main(): Promise<void> {
  for (const product of products) {
    const saved = await prisma.product.upsert({
      where: { code: product.code },
      create: {
        ...product,
        currency: 'BRL',
        status: ProductStatus.DRAFT,
      },
      update: {
        name: product.name,
        description: product.description,
        price: product.price,
        billingType: product.billingType,
        billingInterval: product.billingInterval,
        currency: 'BRL',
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
