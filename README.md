# Stellardo

O Stellardo é um aplicativo em português para organizar a vida a dois. Cada pessoa entra na própria conta, mantém sua Carteira individual e pode vincular o perfil do casal para dividir despesas, tarefas e conversas. A interface pode ser usada no computador e no navegador do celular.

## Funcionalidades

### Dinheiro e metas

| Área | O que permite fazer |
| --- | --- |
| Início | Ver receitas, despesas e progresso de metas a partir dos registros da conta ou do casal. |
| Carteira individual | Cadastrar contas e cartões, lançar receitas, despesas e transferências, acompanhar faturas e parcelamentos e controlar vencimentos. |
| Extratos e orçamento | Importar CSV, OFX ou QFX com revisão antes de salvar, exportar o extrato em CSV, categorizar gastos e acompanhar limites mensais por categoria. |
| Despesas da casa | Registrar quem pagou e a divisão de cada gasto, consultar o saldo de acerto do mês e registrar repasses entre as pessoas vinculadas. |
| Despesas fixas | Cadastrar contas mensais como aluguel com valor, dia do vencimento, responsável e divisão. O lançamento entra no total do mês após o registro do pagamento. |
| Educador financeiro | Fazer perguntas sobre orçamento, comparar o mês escolhido com o anterior e explorar ajustes. Pode usar os totais da Carteira individual ou das despesas registradas na aba Casal. As respostas por IA exigem configuração da OpenAI e autorização de envio na tela. |
| Open Finance | Conectar instituições autorizadas pela Pluggy e revisar lançamentos antes de importá-los. A integração depende de credenciais, da configuração do widget e da validação em ambiente de teste. Está desativada no piloto temporário. |
| Metas | Criar metas individuais e do casal, registrar contribuições ou progresso e acompanhar prazos. Metas individuais ficam na conta e metas do casal ficam com as duas contas vinculadas. |

### Casa e relacionamento

| Área | O que permite fazer |
| --- | --- |
| Compartilhados | Vincular duas contas com um código de uso único válido por 24 horas e escolher quais lançamentos individuais aparecem para a outra pessoa. |
| Afazeres da casa | Criar tarefas de limpeza, conserto ou rotina, escolher responsável e prazo e acompanhar pendências. As duas contas vinculadas podem concluir ou reabrir tarefas. |
| Listas de mercado | Criar listas, indicar quantidades e marcar itens comprados. As duas contas vinculadas veem a mesma lista. |
| Datas especiais | Cadastrar aniversários e outros eventos compartilhados, escolher repetição anual e antecedência. Os lembretes aparecem dentro do app. |
| Cuidando de nós | Registrar tipo sanguíneo, alergias, medicamentos e contato de emergência. A ficha fica na conta até a pessoa autorizar o compartilhamento com o vínculo ativo. |
| Chat Casamenteiro | Conversar em uma sala privada do casal, cada pessoa no próprio celular. Se a OpenAI estiver configurada, a IA pode participar depois que ambos autorizarem e uma pessoa clicar em **Chamar a IA**. |
| Jogos a dois | Criar uma sala por código e jogar em dois dispositivos. Inclui **Na mesma página**, **Papo a dois**, **Passa a pista**, **Pingue-pongue** e **Encontro por voto**. As salas são temporárias e ficam na memória do servidor. |

### Cozinhar a dois

- **Receitas com o que há em casa.** Informem os ingredientes disponíveis para encontrar receitas de duas porções. O app prioriza opções completas, indica o que falta e divide as etapas entre as duas pessoas.
- **Casal Fit.** Gera um cardápio de segunda a domingo com café da manhã, almoço e jantar. A lista de compras soma as quantidades para duas pessoas e permite marcar o que já está na despensa e copiar só os itens pendentes.
- **Restrições alimentares.** Há campos separados para alimentos evitados e alergias ou intolerâncias. O app filtra os ingredientes cadastrados nas receitas e pede revisão de termos que não reconhece. Em caso de alergia, confiram os rótulos e o risco de contato cruzado no preparo. [Orientações da Anvisa](https://www.gov.br/anvisa/pt-br/assuntos/alimentos/rotulagem)

## Como executar

O projeto usa HTML, CSS e JavaScript no navegador e um servidor em Node.js com módulos nativos. A execução abaixo foi validada com Node.js 20.20.1. O repositório não precisa de instalação de dependências para uso local.

```bash
git clone https://github.com/EduardoMarkR/Stellardo.git
cd Stellardo
node server.mjs
```

Abra `http://127.0.0.1:4173/`. A tela inicial é o login. Uma conta nova começa vazia. Cozinhar a dois e Casal Fit exibem sugestões apenas depois que vocês pedem uma receita ou um cardápio.

Para testar o vínculo, crie uma conta de teste em cada um de dois perfis de navegador. Na primeira, abra **Compartilhados → Gerar código**. Na segunda, abra **Compartilhados → Aceitar convite** e digite o código. Para usar em dois celulares fora deste computador, siga o [guia de configuração privada e do piloto HTTPS](configuracao-privada.md).

## Android

O aplicativo Android inclui as telas do Stellardo, usa login direto e sincroniza os registros pelo projeto Supabase. A pasta `android` contém o código e o script de geração do APK. [Instalação e compilação do APK](android/README.md) · [Backend Supabase](supabase/README.md)

## Dados e integrações

- Contas, Carteiras, vínculos e dados compartilhados da instalação local ficam por padrão em `.stellardo-data/contas.json`. O piloto usa uma base separada.
- Cozinhar a dois e Casal Fit processam o que foi digitado diretamente no navegador. O cardápio e suas marcações ficam na página durante a sessão.
- As respostas de IA e a conexão bancária exigem configuração local. Use o [modelo de variáveis](.env.example) e os passos do [guia de configuração privada](configuracao-privada.md).
- Credenciais, bancos de dados e ferramentas baixadas ficam fora do repositório.

## Organização do código

| Arquivos | Responsabilidade |
| --- | --- |
| `index.html`, `app.js`, `style.css`, `wallet.css` | Telas, navegação e apresentação responsiva. |
| `server.mjs`, `accounts.mjs`, `live-records.mjs`, `private-access.mjs`, `piloto-https.mjs` | Servidor, contas, persistência, controle de acesso e execução do piloto. |
| `wallet.js`, `wallet-tools.mjs`, `wallet-data.mjs`, `statement.mjs` | Carteira, orçamento e processamento de extratos. |
| `financial-connections.mjs`, `bank-connect.html`, `bank-connect.js`, `finance-coach.js` | Pluggy, integração OpenAI e Educador financeiro. |
| `relationship-chat.mjs`, `relationship.js`, `household-tasks.mjs`, `chores.js` | Chat Casamenteiro e afazeres compartilhados. |
| `game-rooms.mjs`, `multiplayer.js` | Salas e regras dos jogos a dois. |
| `recipes.mjs`, `cooking.js`, `fit-menu.mjs`, `fit.js` | Sugestão de receitas, cardápio semanal e lista de compras. |
