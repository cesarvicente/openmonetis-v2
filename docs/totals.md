# O que entra nos totais

Dois tipos de lançamento ficam fora de todo total, previsão, orçamento e relatório, com a mesma regra:

- **Conta fora do saldo total** (`excludeFromBalance`): lançamentos da conta e dos cartões que ela paga.
  Uma ocorrência recorrente segue a conta em que foi paga (`occurrenceAccountExclusions`).
- **Dinheiro de outra pessoa sem garantia**: receita de outra pessoa (avulsa, reembolso ou recorrente)
  só conta depois de recebida ou quando marcada como garantida (`countedTransactionSql`,
  `requiresSettlement`). Despesas contam sempre inteiras.

A decisão vive no domínio: `isExcludedFromTotals`, `isOccurrenceExcludedFromTotals`
(`packages/domain/src/accounts.ts`) e `isCountedTransaction` (`reimbursements.ts`). No SQL,
`excludedFromTotalsSql`, `recurringOccurrenceAccountExclusionsSql` e `countedTransactionSql`
(`settlements.repository.ts`) entregam esses dados aos cálculos.

## Onde vale

Painel (resultado, saldo previsto, histórico, status de pagamento, condições e formas de pagamento,
categorias, pessoas e saldo total), orçamentos e alertas de orçamento, tendências por categoria,
distribuição financeira, compromissos futuros, totais do relatório de parcelas, projeções de
recorrências, relatório de etiquetas e painel de cada pessoa.

## Onde não vale

Telas que listam itens um a um mostram tudo: lançamentos, extrato e saldo da própria conta, faturas,
contas a pagar, reembolsos por pessoa, notificações, metas (que leem a conta vinculada de propósito) e as
listas dos widgets de parcelas e recorrências. O totalizador da lista de lançamentos (`summary`) soma
exatamente o que o filtro mostra, em todas as páginas, então também inclui esses lançamentos; deixa
de fora apenas transferências, ajustes de saldo e pagamentos de fatura, como a soma da seleção.

## Teste de proteção

`apps/api/src/totals-exclusions.integration.test.ts` (`pnpm test:totals-exclusions:integration`, também na
CI) lê todos os totais, lança na conta oculta, no cartão dela e receitas de outra pessoa sem garantia, e
exige que nenhum total mude. Ele também lista todas as rotas `GET`: uma rota nova precisa entrar em
`totalsRoutes` (e passa a ser verificada) ou em `itemizedRoutes` (com o motivo); sem isso o teste falha.
