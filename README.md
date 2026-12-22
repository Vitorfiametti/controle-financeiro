# Contafy · Controle financeiro pessoal

[![CI](https://github.com/Vitorfiametti/controle-financeiro/actions/workflows/ci.yml/badge.svg)](https://github.com/Vitorfiametti/controle-financeiro/actions/workflows/ci.yml)

Aplicação web para organizar receitas, despesas, investimentos e metas em um só lugar.
Feita com **Next.js, React, TypeScript, Tailwind CSS e MongoDB**.

🔗 **Acesse:** [contafy.vercel.app](https://contafy.vercel.app)

![Painel do Contafy](docs/screenshots/dashboard.png)

---

## Funcionalidades

**Lançamentos**
- Receitas e despesas com categoria, fornecedor, forma de pagamento, tags coloridas e observações
- **Compras parceladas**: informe o total e o número de parcelas, e o sistema cria uma por mês (com os centavos corretos)
- **Recorrências**: aluguel, salário e assinaturas são lançados automaticamente todo mês; dá para pausar, alterar o valor ou encerrar
- **Contas a pagar e a receber**: lançamentos com data futura agrupados por mês, com aviso de vencimento e botão "Paguei hoje"

**Contas e cartões**
- Saldo separado por conta (corrente, poupança, carteira) e transferências entre elas
- **Cartão de crédito com fatura**: cada compra cai na fatura certa pelo dia de fechamento, com vencimento, status (aberta, fechada, paga, vencida), limite disponível e pagamento de fatura
- **Avisos** 🔔: contas vencendo, fatura fechada ou vencida, orçamento passando de 80%, conta no negativo e metas perto do prazo

**Planejamento**
- **Orçamento por categoria**: limite mensal com barra de progresso e alerta ao passar de 80%
- **Metas de economia**: valor, prazo e quanto guardar por mês para chegar lá

**Investimentos**
- Aplicações, resgates e rendimentos por tipo (Tesouro, CDB, ações, FIIs, cripto…) e por instituição
- Patrimônio investido, rentabilidade em % e divisão da carteira

**Análise**
- Painel com saldo, patrimônio, gráfico de evolução patrimonial, gastos por categoria e projeções
- **Relatório do mês**: comparação com o mês anterior por categoria, maiores despesas, resumo em texto e opção de salvar em PDF
- **Perfil** com nota de saúde financeira (critérios visíveis), taxa de economia e conquistas
- Histórico com busca, filtros (período, tipo, categoria, tag), ordenação e paginação
- **Importar e exportar CSV** (abre direto no Excel)

**Geral**
- Login com Google ou e-mail e senha (NextAuth); cada usuário vê apenas os próprios dados
- Primeiro acesso guiado, com categorias e formas de pagamento prontas para começar
- Categorias, fornecedores e formas de pagamento editáveis; itens em uso não podem ser excluídos por engano
- **Esconder valores** (botão de olho ou `Alt+H`): todos os valores viram "R$ •••••", e a escolha fica salva na conta
- **Instalável como app** no celular e no computador (PWA)
- Modo escuro e layout responsivo (computador e celular)

## Telas

| Lançamento | Investimentos |
| --- | --- |
| ![Lançamento](docs/screenshots/lancamento.png) | ![Investimentos](docs/screenshots/investimentos.png) |

| Histórico | Contas a pagar |
| --- | --- |
| ![Histórico](docs/screenshots/historico.png) | ![Contas a pagar](docs/screenshots/contas.png) |

| Relatório do mês | Perfil |
| --- | --- |
| ![Relatório do mês](docs/screenshots/relatorio.png) | ![Perfil](docs/screenshots/perfil.png) |

| Metas | Modo escuro |
| --- | --- |
| ![Metas](docs/screenshots/metas.png) | ![Modo escuro](docs/screenshots/dashboard-escuro.png) |

> As imagens usam dados fictícios.

## Tecnologias

| Camada | Ferramentas |
| --- | --- |
| Front-end | Next.js 16 (Pages Router), React 19, TypeScript, Tailwind CSS |
| Gráficos | Chart.js (`react-chartjs-2`) |
| Back-end | API Routes do Next.js |
| Banco de dados | MongoDB Atlas com Mongoose |
| Autenticação | NextAuth.js (Google e credenciais) |
| Testes | Vitest |
| Deploy e CI | Vercel e GitHub Actions |

## Como rodar localmente

**Pré-requisitos:** Node.js 20 ou superior e uma conta gratuita no [MongoDB Atlas](https://www.mongodb.com/atlas).

```bash
git clone https://github.com/Vitorfiametti/controle-financeiro.git
cd controle-financeiro
npm install
```

Crie um arquivo `.env.local` na raiz do projeto:

```env
MONGODB_URI=sua-connection-string-do-mongodb
NEXTAUTH_SECRET=gere-com-openssl-rand-base64-32
NEXTAUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=seu-google-client-id
GOOGLE_CLIENT_SECRET=seu-google-client-secret
```

> Para o login com Google funcionar localmente, cadastre
> `http://localhost:3000/api/auth/callback/google` nas URIs de redirecionamento do
> seu cliente OAuth no Google Cloud Console.

Depois:

```bash
npm run dev     # abre em http://localhost:3000
```

### Outros comandos

| Comando | O que faz |
| --- | --- |
| `npm test` | Roda os testes automatizados |
| `npm run type-check` | Verifica os tipos do TypeScript |
| `npm run build` | Gera a versão de produção |

## Estrutura do projeto

```
src/
├── components/      # Layout (menu lateral), Dashboard, Investment, Common
├── lib/
│   ├── models/      # Schemas do Mongoose (Transaction, Recurrence, Goal...)
│   ├── services/    # Geração automática das recorrências
│   └── utils/       # Cálculos, CSV, datas — com testes em __tests__/
├── pages/
│   ├── api/         # Rotas da API (transações, investimentos, metas...)
│   └── ...          # Telas: dashboard, lancamento, historico, contas, metas...
└── styles/          # Tema global (claro e escuro)
```

### Algumas decisões técnicas

- **Recorrências sem servidor rodando o tempo todo:** na Vercel não existe um processo que "acorda" no dia 10 para lançar o aluguel. Ao abrir o sistema, a API confere quais meses já venceram e cria o que falta. Um índice único (`recurrenceId + competencia`) impede lançar o mesmo mês duas vezes.
- **Saldo só até hoje:** parcelas e contas futuras não descontam do saldo atual; elas aparecem em "Contas a pagar".
- **Lógica separada da tela:** parcelamento, datas, CSV, evolução patrimonial, faturas de cartão e avisos são funções puras em `src/lib/utils`, cobertas por testes.
- **Fatura do cartão calculada, não guardada:** o sistema não grava "faturas"; ele calcula a partir das compras e do dia de fechamento. Assim, editar uma compra antiga já corrige a fatura certa. Pagar a fatura é uma transferência da conta para o cartão (não conta como despesa duas vezes).

## Licença

Projeto pessoal para fins de estudo e portfólio.
