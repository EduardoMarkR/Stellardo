# Configuração privada do Stellardo

## Piloto HTTPS sem domínio próprio

O piloto usa um Quick Tunnel da Cloudflare com PIN enviado aos dois endereços Gmail autorizados. O endereço é temporário e muda quando o túnel reinicia. A Carteira do piloto tem um arquivo de dados separado da instalação principal e os conectores externos ficam desativados. O [guia Android](android/README.md) explica como reiniciar a instalação usada pelos celulares.

Use uma versão do cloudflared compatível com `--allowed-mail`. O inicializador procura a versão portátil em `.stellardo-tools/cloudflared-2026.12.0.exe` ou no caminho informado por `STELLARDO_CLOUDFLARED`. Defina `STELLARDO_PILOT_EMAILS` com os dois Gmail e rode `node piloto-https.mjs`. O site ficará disponível enquanto o túnel e o computador estiverem ativos. [Proteção por e-mail em Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/#restrict-access-by-email)

## HTTPS com domínio próprio

Use um subdomínio de um domínio gerenciado no Cloudflare. Crie um aplicativo *Self-hosted* no Cloudflare Access, adicione o hostname e permita somente os dois e-mails autorizados. O endereço do aplicativo exige o login pelo Access e o login individual do Stellardo com o mesmo e-mail.

Crie um Cloudflare Tunnel com destino a `http://127.0.0.1:4173`. Ative **Protect with Access** na rota e informe a equipe e o AUD da aplicação. Preserve o hostname público ao encaminhar a requisição. Se houver uma segunda rota para Open Finance, proteja os dois hostnames no mesmo aplicativo Access.

Copie [o modelo de variáveis](.env.example) para `.env`. Configure `STELLARDO_PRIVATE_ORIGIN` com a origem HTTPS, `STELLARDO_ACCESS_ISSUER` com o endereço da equipe em `cloudflareaccess.com`, `STELLARDO_ACCESS_AUDIENCE` com o AUD e `STELLARDO_ACCESS_EMAILS` com os e-mails autorizados separados por vírgula. O modo privado exige o token assinado do Access e escuta apenas no endereço de loopback.

```powershell
node --env-file=.env server.mjs
```

Mantenha o servidor e o conector do túnel em execução no computador. Abra o endereço de ambos os celulares, usando a rede móvel em pelo menos um deles para confirmar o acesso fora do Wi-Fi. Em uma sessão sem acesso autorizado, confirme que o Cloudflare pede autenticação ou bloqueia a página antes de liberar o app. Guarde uma cópia privada dos dados em `.stellardo-data` antes de mudar a instalação de computador.

- [Configurar um aplicativo privado com Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)
- [Proteger a rota do túnel com Access](https://developers.cloudflare.com/reference-architecture/design-guides/identity-gated-edge/)

## Integrações da Carteira

- **Análise por IA.** Configure `OPENAI_API_KEY` e `STELLARDO_OPENAI_MODEL` no arquivo local `.env`. Confirme a análise primeiro em uma carteira com dados fictícios. [Referência da Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
- **Educador financeiro.** Abra **Carteira → Educador financeiro**. O modo individual resume a carteira da conta ativa. O modo **Despesas da casa** usa as despesas registradas na aba Casal enquanto houver vínculo ativo. Selecione um mês e autorize o envio para usar o chat. A pergunta, até seis mensagens anteriores e os agregados do mês selecionado e do anterior vão para a OpenAI. O histórico da tela dura até sair dela ou trocar o resumo. As respostas por IA ficam desativadas no piloto temporário.
- **Open Finance.** Preencha `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`. Defina `STELLARDO_CONNECT_ORIGIN` como a segunda origem HTTPS e autorize essa origem na aplicação Pluggy. Comece com `STELLARDO_PLUGGY_SANDBOX=1` para testar a autorização, a importação e a revogação com dados fictícios. [Ambiente de teste da Pluggy](https://docs.pluggy.ai/en/docs/guides/sandbox) · [Origens permitidas](https://docs.pluggy.ai/en/docs/security/connect-allowed-domains)

Salve credenciais somente no arquivo local `.env`, que está excluído do Git. Os tokens do túnel ficam na configuração do conector Cloudflare.

## Chat Casamenteiro

Abra **Casal → Chat Casamenteiro** nas duas contas vinculadas. A tela mostra as últimas 100 mensagens do casal. O vínculo precisa estar ativo para abrir a sala. Desvincular as contas encerra a sala e exclui o histórico da base ativa.

Para habilitar respostas da IA na instalação privada, configure `OPENAI_API_KEY` e `STELLARDO_OPENAI_MODEL` no servidor. Cada pessoa permite o uso da IA na sala e pode retirar sua autorização. Só ao clicar em **Chamar a IA** o servidor envia até 12 mensagens recentes à OpenAI, usando rótulos no lugar dos nomes dos autores. A resposta aparece para os dois. No piloto temporário, a sala e os tópicos de conversa funcionam com a IA desativada.
