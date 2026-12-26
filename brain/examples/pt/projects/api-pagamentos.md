---
status: em andamento
caminho: /Users/dev/projetos/api-pagamentos
protegido: sim
---
# API de pagamentos

**O que é:** cobranças, estornos e webhooks da loja.

## Objetivo
- [x] Criar cobrança
- [x] Receber webhooks
- [x] Ignorar webhook repetido
- [ ] Rota de estorno
- [ ] Estorno parcial
- [ ] Limite nas rotas públicas
- [ ] Aviso quando um estorno falha

## Onde parou
Webhook repetido é ignorado pelo id. A migration dos estornos está escrita, não aplicada.

## Próximo passo
Aplicar a migration e escrever `POST /refunds`.

## Decisões
- Toda gravação leva uma chave de idempotência.

Ligações: [[loja-virtual]]
