---
status: em andamento
caminho: /Users/dev/projetos/data-pipeline
protegido: não
---
# Relatório de vendas

**O que é:** relatório diário, gerado toda noite.

## Objetivo
- [x] Ler os pedidos
- [x] Tirar os repetidos
- [x] Corrigir as datas
- [x] Acelerar a etapa lenta
- [ ] Testes de regressão
- [ ] Enviar por e-mail

## Onde parou
As datas estão certas: o servidor estava em UTC e a loja não.

## Próximo passo
Escrever um teste com um pedido feito à meia-noite.

## Decisões
- Datas gravadas em UTC e convertidas só ao mostrar.

Ligações: [[api-pagamentos]]
