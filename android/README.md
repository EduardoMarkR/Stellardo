# Stellardo para Android

## Instalação e primeiro acesso

Abra o APK em um celular com Android 10 ou mais recente. Se já houver uma instalação assinada pela mesma chave, o Android pode atualizá-la. O app inclui as próprias telas e usa conexão HTTPS direta ao projeto Stellardo no Supabase.

Em **Criar conta**, use o e-mail autorizado e o código único de primeiro acesso. Na primeira conta, abra **Compartilhados → Gerar código e QR**. A segunda pessoa usa o próprio e-mail autorizado e esse código em **Criar conta**, depois aceita o convite em **Compartilhados**, digitando o código ou lendo o QR com a câmera. Cada pessoa escolhe sua própria senha.

## Compilar o APK

Para a versão atual, use a [compilação Expo](../mobile/README.md).

### Compilação da versão 1.1.0

O build usa OpenJDK 21, Android SDK Platform 36 e Build Tools 36.0.0. Extraia os pacotes oficiais em `.stellardo-tools/android-downloads/jdk`, `.stellardo-tools/android-downloads/platform` e `.stellardo-tools/android-downloads/build`.

```powershell
pwsh -File android/build-apk.ps1 -CloudProject 'REFERENCIA_DO_PROJETO' -GatewayKeyFile '.stellardo-tools/cloud-build/gateway-anon'
```

O arquivo da chave contém somente a chave pública `anon` do projeto, usada pelo gateway para esta implantação. O build rejeita chaves de servidor e chaves de outro projeto. O script gera `android/dist/Stellardo-1.1.0.apk`, verifica a assinatura e mostra a soma SHA-256. Guarde a chave de assinatura local de forma privada. Atualizações instaladas por cima precisam da mesma chave.

## Preparar o backend

Use o [guia Supabase](../supabase/README.md) para instalar a função e preparar uma nova base. A versão 1.1.0 sincroniza os registros e autentica as contas no servidor da aplicação. A conexão bancária requer uma implantação separada do widget. A IA requer configuração de servidor para o provedor.
