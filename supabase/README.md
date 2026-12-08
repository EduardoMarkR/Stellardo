# Backend do Stellardo no Supabase

O APK empacota as telas e envia solicitações HTTPS para a função `stellardo`. A autenticação e as permissões de contas são conferidas pela função. As tabelas de estado e de limitação de tentativas foram criadas no projeto específico do Stellardo, com RLS e acesso de escrita reservado ao servidor.

## Preparar um projeto

1. Aplique a migração em `migrations/20261207000100_stellardo_private_state.sql` no projeto dedicado ao Stellardo.
2. Empacote `functions/stellardo/index.ts` com esbuild e publique o arquivo gerado como código da função `stellardo`. A função usa a URL e a chave de servidor disponíveis no ambiente do Supabase.
3. Nesta implantação, mantenha a verificação JWT legada do gateway ativa. Guarde a chave **anon pública** do mesmo projeto em `.stellardo-tools/cloud-build/gateway-anon`. O token de sessão do Stellardo trafega separadamente.
4. Rode `node supabase/prepare-cloud.mjs` depois de gerar `.stellardo-tools/cloud-build/stellardo.js`. A página local `/schema` inclui o hash da chave de inicialização. Aplique a preparação SQL uma única vez e inicialize a base.

```powershell
esbuild supabase/functions/stellardo/index.ts --bundle --platform=node --format=esm '--external:node:*' --target=es2022 --outfile=.stellardo-tools/cloud-build/stellardo.js
node supabase/import-records.mjs REFERENCIA_DO_PROJETO --empty
```

Defina `STELLARDO_MIGRATION_EMAILS` com os dois endereços permitidos, separados por vírgula, começando pelo proprietário que fará o primeiro cadastro. A opção `--empty` gera um código local de uso único válido por sete dias. Autorize qualquer importação de dados antigos separadamente antes de enviar um arquivo ao projeto.

O APK e o backend compartilham a configuração do gateway público, enquanto as chaves de serviço, os códigos de primeiro acesso e os registros de usuários ficam fora do repositório. Antes de trocar a configuração legada do gateway, adapte e teste em conjunto o APK e a função.
