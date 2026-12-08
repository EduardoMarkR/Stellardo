# Stellardo para Android

O projeto usa Expo, React Native, Supabase Auth e componentes Android nativos. `index.js` registra o aplicativo. `src/App.js` cuida da navegação e da sessão, `src/auth.js` contém as telas de conta e `src/features` reúne as áreas do Stellardo.

## Prévia no Android

Execute `npm ci` e depois `npm run android`. Para abrir uma prévia de avaliação sem conexão com o Supabase, defina `EXPO_PUBLIC_STELLARDO_PREVIEW=true` antes de iniciar o Expo. As telas partem sem lançamentos e nenhuma ação dessa prévia envia dados.

Para experimentar o casal inteiro no emulador, execute `npm run simulator` em outro terminal. O processo escuta em `127.0.0.1:8090`. Encaminhe a porta com `adb reverse tcp:8090 tcp:8090` e inicie o Expo com `EXPO_PUBLIC_STELLARDO_PREVIEW=true` e `EXPO_PUBLIC_STELLARDO_SIMULATOR_URL=http://127.0.0.1:8090`. Os lançamentos ficam em memória e são descartados ao encerrar o servidor. A barra Simulação permite trocar de perfil e ver as alterações dos dois lados. A IA oferece somente exemplos locais de resposta e o aviso de data pode ser visualizado dentro do app.

## Conectar o Supabase

Configure `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` a partir de `.env.example`. Use a chave pública do projeto Stellardo. Cadastros e logins passam pelo Supabase Auth. O app troca o link de confirmação por uma sessão via PKCE.

No projeto remoto, mantenha a confirmação de e-mail e autorize o redirecionamento exato `stellardo://auth/confirm`. O cadastro e a recuperação de senha usam esse mesmo redirecionamento. Abra o link no mesmo celular em que o solicitou. Antes do lançamento, teste nos celulares a entrega dos dois e-mails, a abertura do link no app e o login com a senha nova.

Publique a revisão da função `stellardo` descrita em [Backend](../supabase/README.md). O app lê os dados existentes pela mesma função. Quando uma conta anterior é associada pela primeira vez, o servidor valida a senha antiga e preserva o identificador que já pertence à Carteira e ao casal. Cadastros novos usam nome, e-mail e senha.

Os convites por código ou QR são gerados em Compartilhados depois do cadastro. Open Finance depende da configuração do provedor bancário, e os chats usam a disponibilidade de IA informada pelo servidor.

## Avisos e lista do Casal Fit

Ao gerar um cardápio com o vínculo ativo, o Casal Fit salva ingredientes e quantidades em **Refeições Casal Fit da Semana**. A lista fica acessível aos dois perfis. O botão de atualização manual pode ser usado se a sincronização precisar ser repetida. **Baixar PDF** salva o cardápio e a lista de compras na pasta escolhida.

O sino na barra superior reúne os avisos de novas listas de compras, novos itens e metas do casal criadas ou concluídas. Cada pessoa pode usar **Ativar avisos no Android** e conceder a permissão do sistema em seu próprio aparelho. Com Firebase Cloud Messaging configurado, o Android também entrega os avisos com o Stellardo fechado. A notificação na tela bloqueada é genérica e os detalhes ficam na conta do destinatário.

Para compilar com avisos remotos, cadastre `br.com.stellardo.app` no Firebase, coloque a configuração do aplicativo Android em `rebuild/google-services.json` e defina `EXPO_PUBLIC_STELLARDO_REMOTE_ALERTS=true` no ambiente do build. Cadastre a credencial FCM V1 nas credenciais Android do mesmo projeto Expo EAS. A chave privada da conta de serviço fica nas credenciais do Expo. [Configuração de credenciais FCM no Expo](https://docs.expo.dev/push-notifications/fcm-credentials/)

## Validar antes de publicar

Na raiz, rode `node supabase/auth-bridge.test.mjs` e `node rebuild/simulator/server.test.mjs`. Os testes cobrem cadastro, recuperação de registros, isolamento, vínculo, jogos, a sincronização das compras e os avisos entre perfis. O perfil `preview` do EAS gera o APK para o pacote `br.com.stellardo.app`. Use a chave de assinatura original e um código de versão superior ao publicado.
