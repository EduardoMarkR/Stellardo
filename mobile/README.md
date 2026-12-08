# Stellardo Android com Expo

O projeto usa Expo SDK 56 e React Native 0.85. Login, Carteira, despesas do casal, metas, cuidado, datas especiais, mercado, afazeres, jogos, chats e receitas são telas nativas. A câmera lê o QR do convite, o seletor Android abre extratos e o sistema entrega as notificações de datas especiais.

O APK usa o pacote `br.com.stellardo.app` e a chave de assinatura original. O aplicativo fala com a mesma Edge Function do Supabase por HTTPS. A versão nativa guarda a sessão no SecureStore. Ao atualizar a versão 1.2.0, entre novamente com a conta que você já criou. Os dados da conta são carregados do Supabase.

Open Finance depende da implantação do provedor bancário. A Carteira oferece importação e compartilhamento de extratos. Os chats mostram a disponibilidade da IA informada pelo servidor. As datas compartilhadas são sincronizadas quando o app está aberto e os lembretes ficam agendados no aparelho após a permissão.

## Compilar no Windows

O build requer Node 20.19.4 ou mais novo, JDK 21 e um SDK local com Android Platform 36, Build Tools 35.0.0 e 36.0.0, NDK 27.1.12297006 e CMake 3.22.1. No layout padrão do script, o JDK fica em `.stellardo-tools/android-downloads/jdk` e o SDK em `.stellardo-tools/android-downloads/sdk`.

Na raiz do repositório, aponte para um arquivo que contenha somente a chave pública `anon` do projeto Supabase. Deixe `stellardo.p12` e `password.txt` no diretório privado de assinatura. Para atualizar uma instalação existente, use a chave original.

```powershell
pwsh -File mobile/build-apk.ps1 -CloudProject 'REFERENCIA_DO_PROJETO' -GatewayKeyFile '.stellardo-tools/cloud-build/gateway-anon'
```

O script executa o prebuild do Expo, compila a versão release em Gradle, assina localmente e grava o APK em `android/dist/`. O Expo gera `mobile/android/` a partir da configuração e do plugin em cada build. Confira o [guia de instalação e primeiro acesso](../android/README.md) para cadastrar as contas.

Em instalações do Windows com limite de caminhos longos, use `-GradleCache` com um caminho curto ou uma letra temporária apontando para o cache. Consulte o [guia do Expo sobre caminhos do Windows](https://docs.expo.dev/troubleshooting/windows-long-paths/).
