---
status: em andamento
caminho: /Users/dev/projetos/loja-virtual
protegido: não
---
# Loja virtual

**O que é:** loja online de uma pequena torrefação de café.

## Objetivo
- [x] Página do produto
- [x] Carrinho que resiste a recarregar
- [x] Checkout com resumo do pedido
- [x] Cupom de desconto
- [ ] Frete por região
- [ ] Vitrine no celular
- [ ] E-mail de confirmação
- [ ] Teste de carga antes de abrir

## Onde parou
Os cupons funcionam e têm testes. O frete ainda usa preço fixo em `src/api/orders.ts`.

## Próximo passo
Ler a tabela de frete e trocar o preço fixo.

## Decisões
- Preços em centavos, nunca em decimais.
- Um cupom por pedido.

## Problemas e soluções
- O total não mudava ao remover um item: o carrinho lia uma cópia antiga do estado.

Ligações: [[api-pagamentos]], [[app-mobile]]
