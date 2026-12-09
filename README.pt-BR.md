# Treinador Ruan Business

API comercial e núcleo de negócio do Treinador Ruan IA. O serviço organiza a jornada de compra, entrega de produtos digitais, integração com MFIT e atendimento por WhatsApp. Não é um aplicativo de prescrição de treinos.

## Jornada documentada

Lead → oferta → checkout → webhook autenticado → pedido/acesso → triagem → entrega MFIT → suporte via WhatsApp.

## Stack

- Node.js e TypeScript strict.
- NestJS 11.
- PostgreSQL 16 e Prisma ORM 6.
- Stripe Checkout e webhooks assinados.
- Meta WhatsApp Cloud API.
- MFIT como plataforma oficial de cadastro, prescrição e entrega dos treinos.
- n8n como possível orquestrador externo, sem autoridade financeira.

## Controles de negócio e segurança

- Checkout desabilitado por padrão.
- Webhooks Stripe com validação de assinatura sobre o corpo bruto.
- Deduplicação e idempotência em eventos financeiros.
- Chaves administrativas e internas apenas no servidor.
- Opt-out, handoff humano e bloqueios de risco interrompem automações.
- A IA não decide pagamentos, preços, acesso ou prescrição de exercícios.
- Casos clínicos são encaminhados ao atendimento humano.
- Não habilitar cobranças ou mensagens reais sem homologação e autorização.

## Validação local

```bash
npm ci
npm run validate
```

O projeto também documenta testes unitários, E2E, validação Prisma e integração PostgreSQL isolada. Consulte os scripts atuais em `package.json` antes de executar.

## Status operacional

O README principal registra pendências de homologação externa, configuração de credenciais, provisionamento/monitoramento do worker da outbox, observabilidade e política operacional de backup. Checkout está documentado como desabilitado por padrão. Não interpretar testes locais como autorização para produção.

## Privacidade e publicação

Este repositório lida com dados de contato, compra, atendimento e potencialmente relatos sensíveis enviados espontaneamente. O documento `docs/LEGAL_COMPLIANCE_DRAFT.md` está marcado como rascunho interno e não deve ser publicado sem revisão jurídica e aprovação. Mantenha o repositório privado até revisar esse documento, fixtures, logs, dados e histórico Git.

## Desenvolvimento assistido por IA (Vibecoding)

Este projeto é desenvolvido com Vibecoding, uma abordagem de desenvolvimento assistido por inteligência artificial. Ferramentas de IA apoiam exploração de soluções, implementação, refatoração, documentação e testes. Requisitos, decisões de arquitetura, revisão do código, validação técnica e responsabilidade pelo resultado permanecem sob condução humana. O uso de IA não substitui testes, revisão de segurança, validação jurídica ou validação funcional.

## Idiomas

- [English](README.en.md)
- [Português (Brasil)](README.pt-BR.md)

## Índice da documentação

Consulte o [índice em português](docs/README.md) ou o [índice em inglês](docs/README.en.md) para navegar por escopo do produto, arquitetura, CRM, integrações, protocolos MFIT, segurança, operações e evidências de release.
