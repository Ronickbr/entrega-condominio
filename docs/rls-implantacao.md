# Isolamento por linha no Neon

O usuário de banco configurado atualmente tem `BYPASSRLS`. Ativar políticas para
essa conexão não isolaria os dados. Além disso, o driver HTTP atual não mantém
contexto de sessão entre consultas. Portanto, as políticas não devem ser
ativadas antes de substituir o modelo de acesso do backend.

Para implantar RLS com segurança:

1. Criar, em uma branch de teste, um papel de aplicação sem `BYPASSRLS`, sem
   propriedade das tabelas e sem privilégios de DDL. Separar o papel de migração.
2. Autenticar a sessão usando uma interface de bootstrap de privilégio mínimo;
   não aceitar identidade, papel ou condomínio informados pelo navegador.
3. Executar todas as consultas de uma requisição na mesma conexão e transação,
   com identidade validada configurada usando `SET LOCAL`/`set_config(..., true)`.
   O contexto deve expirar automaticamente no fim da transação e nunca vazar
   para outra requisição ao retornar a conexão ao pool.
4. Criar políticas específicas para cada tabela e operação, incluindo
   verificações `USING` e `WITH CHECK`, cobrindo contas, moradores, notificações,
   encomendas e auditoria. Administradores globais precisam de política própria;
   não usar uma conexão proprietária para contornar políticas.
5. Testar isolamento de dois condomínios, morador, portaria, síndico e admin,
   inclusive tentativas de INSERT/UPDATE com chaves cruzadas, sessão expirada,
   concorrência e reutilização de conexões. Validar com o papel real de aplicação,
   não apenas com o proprietário do banco.
6. Planejar implantação coordenada, rollback e migração dos dados. Só então
   habilitar e forçar RLS na branch; validar o fluxo completo antes de produção.

Nenhuma política RLS foi ativada por esta alteração. O isolamento em produção
continua dependendo das verificações de autorização do backend.
