# Stellardo para Android

## Instalar e abrir

Transfira o APK para o celular, abra o arquivo e, se o Android solicitar, permita a instalação pela origem usada para abrir o arquivo. O app exige Android 10 ou mais recente. O ícone usa o mesmo coração da marca Stellardo.

Nos dois celulares, abra o app, valide seu Gmail autorizado pelo código da Cloudflare e entre na sua conta Stellardo. Se uma pessoa ainda não tiver conta no app, use **Criar conta** após a verificação da Cloudflare. Em **Compartilhados**, gere e aceite o código de vínculo.

O app usa o mesmo servidor para os dois celulares. O servidor é necessário para login, sincronização e persistência. As contas começam vazias quando são criadas. No túnel temporário, as integrações Open Finance e OpenAI ficam desativadas.

## Reiniciar o endereço temporário

No computador que armazena os dados, com o `cloudflared` configurado, rode:

```powershell
pwsh -File android/iniciar-servidor.ps1
```

Informe os dois Gmail autorizados. Se o endereço mudar, abra **Opções → Alterar endereço do servidor** nos celulares e cole a nova origem HTTPS. O Android continua usando o mesmo APK. Mantenha este computador e o túnel ativos durante o acesso dos celulares. O arquivo local `.stellardo-pilot/android-contas.json` mantém os dados entre reinícios do túnel.

## Gerar uma versão assinada

O build usa OpenJDK 21, Android SDK Platform 36 e Build Tools 36.0.0. Extraia os pacotes oficiais em `.stellardo-tools/android-downloads/jdk`, `.stellardo-tools/android-downloads/platform` e `.stellardo-tools/android-downloads/build`, respectivamente. O script localiza os binários dentro dessas pastas.

```powershell
pwsh -File android/build-apk.ps1 -ServerOrigin 'https://endereco-do-stellardo.example'
```

O script gera `android/dist/Stellardo-1.0.0.apk`, verifica a assinatura e mostra a soma SHA-256. Guarde a chave e a senha de `.stellardo-tools/android-signing` em local privado. Atualizações instaladas por cima precisam da mesma chave. A origem enviada no build pode ser omitida para exigir a configuração manual na primeira abertura.
