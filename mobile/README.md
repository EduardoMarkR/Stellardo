# Stellardo Android com Expo

O projeto usa Expo SDK 56 e React Native 0.85. O React Native controla a janela, a navegação de sistema e a barra superior. As telas já aprovadas de login, carteira e vida a dois seguem empacotadas em WebView, com o código web incluído no APK.

O APK usa o pacote `br.com.stellardo.app` e a chave de assinatura original. O aplicativo continua chamando a Edge Function Stellardo por HTTPS. A origem local do conteúdo também permanece a mesma, o que permite ao Android conservar o armazenamento da sessão durante a atualização.

## Compilar no Windows

O build requer Node 20.19.4 ou mais novo, JDK 21 e um SDK local com Android Platform 36, Build Tools 35.0.0 e 36.0.0, NDK 27.1.12297006 e CMake 3.22.1. No layout padrão do script, o JDK fica em `.stellardo-tools/android-downloads/jdk` e o SDK em `.stellardo-tools/android-downloads/sdk`.

Na raiz do repositório, aponte para um arquivo que contenha somente a chave pública `anon` do projeto Supabase. Deixe `stellardo.p12` e `password.txt` no diretório privado de assinatura. Para atualizar uma instalação existente, use a chave original.

```powershell
pwsh -File mobile/build-apk.ps1 -CloudProject 'REFERENCIA_DO_PROJETO' -GatewayKeyFile '.stellardo-tools/cloud-build/gateway-anon'
```

O script executa o prebuild do Expo, compila a versão release em Gradle, assina localmente e grava o APK em `android/dist/`. O Expo gera `mobile/android/` a partir da configuração e do plugin em cada build. Confira o [guia de instalação e primeiro acesso](../android/README.md) para cadastrar as contas.
