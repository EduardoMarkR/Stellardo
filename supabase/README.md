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

## Login da reconstrução Android

A revisão da função aceita sessões do Supabase Auth junto com as sessões legadas. O gateway continua usando a chave pública do projeto. O cliente Android envia seu token do Supabase Auth separadamente. A função valida o token com o serviço Auth antes de acessar os registros.

A chamada de perfil mantém o identificador das contas antigas e exige a senha anterior para confirmar a transferência do acesso. Não reinicialize a tabela de estado durante a atualização da função. Para um projeto de lançamento aberto, `STELLARDO_PUBLIC_SIGNUP=true` permite que qualquer conta confirmada no Supabase Auth tenha um perfil Stellardo. Sem essa configuração, a função mantém a lista de e-mails autorizados do ambiente privado.

Mantenha a confirmação de e-mail habilitada no Supabase e autorize o redirecionamento `stellardo://auth/confirm`. O cadastro do app usa nome, e-mail e senha. O convite em Compartilhados é usado depois para vincular as contas.

## Avisos do casal

A função salva cada aviso junto com a atualização compartilhada. Após gravar, tenta enviar uma notificação pelo serviço de push do Expo aos aparelhos registrados na conta destinatária. A entrega na central do app continua disponível se o push falhar. Caso o projeto Expo exija segurança adicional para push, configure `STELLARDO_EXPO_PUSH_ACCESS_TOKEN` como segredo da função.

## Educador Financeiro e Conselheiro Amoroso

Os dois chats usam GPT-OSS 20B no GroqCloud quando `GROQ_API_KEY` está configurado nos segredos da Edge Function. O plano gratuito tem cotas por organização e modelo, compartilhadas pelos dois chats. Antes de enviar dados reais, habilite **Zero Data Retention** na organização do GroqCloud. [Limites de uso](https://console.groq.com/docs/rate-limits) · [Controles de dados](https://console.groq.com/docs/your-data)

- O Educador Financeiro envia os totais agregados e a conversa após autorização na tela.
- O Conselheiro Amoroso envia até as 12 últimas mensagens se as duas pessoas autorizarem e uma delas pedir uma resposta. Os autores são identificados como Pessoa A e Pessoa B. A troca de provedor exige nova autorização de ambos.

Quando a chave Groq está ausente, os chats usam a integração da OpenAI se `OPENAI_API_KEY` e `STELLARDO_OPENAI_MODEL` estiverem configurados. Com Groq ativo, uma falha é mostrada ao usuário para que ele possa tentar novamente.
