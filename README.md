# Stellardo

O Stellardo é um aplicativo Android em português para organizar a vida a dois. Cada pessoa cria e confirma a própria conta por e-mail, mantém sua Carteira individual e pode vincular o perfil do casal para dividir despesas, tarefas e conversas.

## Funcionalidades

### Dinheiro e metas

| Área | O que permite fazer |
| --- | --- |
| Início | Ver receitas, despesas e progresso de metas a partir dos registros da conta ou do casal. |
| Carteira individual | Cadastrar contas e cartões, lançar receitas, despesas e transferências, acompanhar faturas e parcelamentos e controlar vencimentos. |
| Extratos e orçamento | Importar CSV, OFX ou QFX com revisão antes de salvar, exportar o extrato em CSV, categorizar gastos e acompanhar limites mensais por categoria. |
| Despesas da casa | Registrar quem pagou e escolher responsabilidade individual, divisão 50/50 ou percentual personalizado. Consultar o total da casa, quanto cada pessoa pagou e assumiu e seu saldo de acertos. As duas pessoas veem os repasses, que reduzem o saldo sem aumentar as despesas. |
| Despesas fixas | Cadastrar contas mensais como aluguel com valor, dia do vencimento, quem costuma pagar e divisão padrão. Ao registrar o mês, é possível confirmar ou ajustar quem realmente pagou e a divisão daquele lançamento. Cada despesa fixa entra uma vez por mês. |
| Educador financeiro | Escolher a Carteira individual ou as Contas da casa, consultar o resumo do mês, comparar com o período anterior e acompanhar os gastos por categoria. As respostas exigem um provedor de IA configurado e autorização de envio na tela. |
| Open Finance | A conexão bancária está desativada na distribuição Android atual. A Carteira permite lançamentos manuais e importação de extratos. |
| Metas | Criar metas individuais e do casal, registrar contribuições ou progresso e acompanhar prazos. Metas individuais ficam na conta e metas do casal ficam com as duas contas vinculadas. |

### Casa e relacionamento

| Área | O que permite fazer |
| --- | --- |
| Compartilhados | Vincular duas contas por QR ou código de uso único válido por 24 horas. Consultar os lançamentos que cada pessoa escolheu compartilhar e filtrar receitas e despesas. |
| Afazeres da casa | Criar tarefas de limpeza, conserto ou rotina, escolher responsável e prazo e acompanhar pendências. As duas contas vinculadas podem concluir ou reabrir tarefas. |
| Listas de mercado | Criar listas, indicar quantidades e marcar itens comprados. As duas contas vinculadas veem a mesma lista. |
| Avisos do casal | O sino mostra, para a outra pessoa, novas listas, itens adicionados e metas do casal criadas ou alcançadas. Cada pessoa pode ativar os avisos no Android pelo sino. Em distribuições com Firebase Cloud Messaging configurado, os avisos também chegam com o app fechado. |
| Datas especiais | Cadastrar aniversários e outros eventos compartilhados, escolher repetição anual e antecedência. Os lembretes aparecem dentro do app. |
| Cuidando de nós | Registrar tipo sanguíneo, alergias, medicamentos e contato de emergência. A ficha fica na conta até a pessoa autorizar o compartilhamento com o vínculo ativo. |
| Conselheiro Amoroso | Conversar em uma sala privada do casal, cada pessoa no próprio celular. Com um provedor de IA configurado, a IA pode participar depois que ambos autorizarem e uma pessoa tocar em **Pedir resposta da IA**. |
| Jogos a dois | Criar uma sala por código e jogar em dois dispositivos. Inclui **Sintonia**, **Perguntas a dois**, **Pistas**, **Duelo relâmpago** e **Ideias de encontro**. As salas são temporárias. |

### Cozinhar a dois

- **Receitas com o que há em casa.** Informem os ingredientes disponíveis para encontrar até 12 opções de duas porções. O app indica o que falta, divide as etapas entre as duas pessoas e permite marcar o avanço do preparo.
- **Casal Fit.** Gera um cardápio de segunda a domingo com café da manhã, almoço e jantar. Com o casal vinculado, o app soma as quantidades e atualiza automaticamente **Refeições Casal Fit da Semana** na Lista de mercado. O botão de atualização manual permanece disponível.
- **Cardápio em PDF.** O Android salva um arquivo com o cardápio e a lista de compras na pasta escolhida.
- **Restrições alimentares.** Há campos separados para alimentos evitados e alergias ou intolerâncias. O app filtra os ingredientes cadastrados nas receitas e pede revisão de termos que não reconhece. Em caso de alergia, confiram os rótulos e o risco de contato cruzado no preparo. [Orientações da Anvisa](https://www.gov.br/anvisa/pt-br/assuntos/alimentos/rotulagem)

## Android

O app usa Expo e React Native, com Supabase Auth e uma Edge Function para sincronizar os registros. O projeto em `rebuild/` gera o APK pelo Expo EAS. O simulador local permite trocar de perfil e testar o vínculo e as notificações em uma base em memória. [Executar, configurar e compilar o app](rebuild/README.md) · [Configurar o backend Supabase](supabase/README.md)

## Dados e integrações

- Os registros do Android de distribuição ficam no projeto Supabase do Stellardo. Cada conta nova começa com sua Carteira vazia.
- Cozinhar a dois e Casal Fit calculam as sugestões no aparelho. A lista de compras é sincronizada com o casal e o PDF é salvo localmente.
- O protótipo web e os empacotamentos Android anteriores continuam no histórico do projeto. Os comandos atuais do app estão no [guia Android](rebuild/README.md).
- Credenciais, bancos de dados e ferramentas baixadas ficam fora do repositório.

## Organização do código

| Arquivos | Responsabilidade |
| --- | --- |
| `rebuild/src/`, `rebuild/simulator/` | Telas Expo, navegação, autenticação e simulação nativa. |
| `cloud-api.mjs`, `couple-activity.mjs`, `live-records.mjs` | Registros compartilhados e caixa de avisos por destinatário. |
| `server.mjs`, `accounts.mjs`, `live-records.mjs`, `private-access.mjs`, `piloto-https.mjs` | Servidor, contas, persistência, controle de acesso e execução do piloto. |
| `wallet.js`, `wallet-tools.mjs`, `wallet-data.mjs`, `statement.mjs` | Carteira, orçamento e processamento de extratos. |
| `financial-connections.mjs`, `bank-connect.html`, `bank-connect.js`, `finance-coach.js` | Pluggy, integração OpenAI e Educador financeiro. |
| `relationship-chat.mjs`, `relationship.js`, `household-tasks.mjs`, `chores.js` | Conselheiro Amoroso e afazeres compartilhados. |
| `game-rooms.mjs`, `multiplayer.js` | Salas e regras dos jogos a dois. |
| `recipes.mjs`, `fit-menu.mjs`, `rebuild/src/fit-shopping.mjs`, `rebuild/src/fit-pdf.mjs` | Receitas, cardápio semanal, sincronização da Lista de mercado e PDF. |
