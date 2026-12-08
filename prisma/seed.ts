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
    price: '27.90',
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
    code: 'CONSULTORIA-PREMIUM',
    name: 'Consultoria Premium',
    description:
      'Consultoria individual com avaliacao, planejamento e prescricao personalizados, entrega pelo MFIT, check-in semanal, ate um ajuste programado por mes, reavaliacao a cada oito semanas e suporte WhatsApp de segunda a sexta com prazo de resposta de ate dois dias uteis.',
    price: '197.00',
    billingType: ProductBillingType.RECURRING,
    billingInterval: BillingInterval.MONTHLY,
  },
] as const;

async function main(): Promise<void> {
  for (const product of products) {
    await prisma.product.upsert({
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
  }
}

main()
  .catch((error: unknown) => {
    console.error('Falha ao cadastrar catalogo inicial.', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
