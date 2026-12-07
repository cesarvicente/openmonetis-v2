# Consultoria

Um consultor gerencia a conta de outra pessoa (cliente) com a própria sessão, sem a senha dela. Ele troca
de conta pelo menu da foto, sem sair e entrar de novo.

## Vínculo

- Só um administrador cria o vínculo, em **Painel admin › Consultores**, informando o e-mail do consultor
  e o do cliente. As duas contas precisam existir.
- O cliente vê quem gerencia a conta dele em **Ajustes › Consultoria** e pode remover o acesso. O
  consultor também pode encerrar a consultoria por lá.
- A tabela `advisor_links` guarda o par (`advisor_user_id`, `client_user_id`); excluir qualquer um dos
  usuários exclui o vínculo.

## Troca de conta

`PUT /advisors/active` confere o vínculo e grava o cookie `openmonetis.active_account` (httpOnly,
`SameSite=Lax`, seguro em HTTPS) com o id do cliente; `clientUserId: null` volta para a própria conta. A
web limpa o cache e recarrega o painel a cada troca.

O `requireAuth` confere o vínculo **em toda requisição**. Com vínculo, `userId` passa a ser o do cliente,
`sessionUserId` continua o do consultor e o papel é sempre `member`. Sem vínculo (removido ou cookie
inválido), a resposta é `403 advisor_access_revoked`, o cookie é apagado e a web volta para a conta do
consultor. Chaves de API ignoram o cookie.

## O que o consultor não faz na conta do cliente

Rotas com `requireSession` recusam com `403 advisor_not_allowed`: Ajustes de segurança e exclusão de
dados (`/settings`), chaves de API e Painel admin. Na web, Ajustes mostra apenas Preferências, Regras
de vencimento e Companion enquanto a conta de um cliente está aberta.

O consultor pode conectar e desconectar aparelhos do Companion do cliente (`/device-tokens` usa
`requireWebSession`): o aparelho pertence à conta do cliente e continua conectado se a consultoria
terminar. O cliente vê e desconecta os aparelhos em Ajustes › Companion. Login, senha e passkeys
(`/api/auth/*`) são sempre do consultor.

## Contratos

| Método e rota | Responsabilidade |
| --- | --- |
| `GET /advisors` | Conta aberta, contas que o usuário gerencia e quem gerencia a dele. |
| `PUT /advisors/active` | Abre a conta de um cliente ou volta para a própria. |
| `DELETE /advisors/{id}` | Cliente ou consultor encerra o vínculo. |
| `GET`, `POST /admin/advisor-links` | Administrador lista e cria vínculos. |
| `DELETE /admin/advisor-links/{id}` | Administrador remove um vínculo. |
