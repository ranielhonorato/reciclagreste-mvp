# ReciclAgreste

MVP web de um sistema de gestão para empresa de reciclagem, com visual inspirado na natureza do Agreste pernambucano. Projeto acadêmico do curso de Análise e Desenvolvimento de Sistemas (IFPE, Campus Garanhuns), construído sobre o modelo relacional do diagrama `.mwb` da disciplina de Banco de Dados I.

**Demonstração online:** https://ranielhonorato.github.io/reciclagreste-mvp/

![Dashboard financeiro no modo escuro](docs/screenshots/dash.jpg)

## O que o sistema faz

São oito telas, todas com controle de acesso por cargo e com tema **escuro ou claro** (a escolha fica salva no navegador):

| Tela | Resumo |
|---|---|
| Login e cadastro | Entrada por e-mail e senha, auto-cadastro e acesso rápido para apresentação |
| Clientes | Pessoa Física e Jurídica, com vários endereços e telefones |
| Funcionários | Cadastro, cargo, contatos, **horários de trabalho** (entrada, almoço e saída, com data de início da vigência e histórico) e vínculo ou reatribuição de Ordens de Serviço |
| Cargos | Salário base, descrição e atalho para as permissões |
| Ordens de Serviço | Kanban e lista de coletas, locação de caçamba (somente PJ), recebimento e venda, com estoque de materiais. Veja o ciclo de vida abaixo |
| Permissões | Cada tela por cargo em três níveis: Bloqueado, Apenas Visualizar ou Gerenciar (criar, editar, excluir), mais a opção de ocultar os valores (R$) das Ordens de Serviço |
| Área do Motorista | Lista das coletas e locações de caçamba abertas do motorista, com telefone do cliente, links "Abrir no Maps" e "Traçar rota", botões para iniciar e finalizar (registram data e hora) e relatório de tempos por motorista e por ordem |
| Dashboard financeiro | Receita, valor em estoque, custo de itens perdidos, resultado operacional, itens mais e menos vendidos, impacto ambiental e filtros por período, material e tipo de OS |

### Ciclo de vida da Ordem de Serviço

`Aberta` → `Em Andamento` → `Concluída` → `Finalizada` (ou `Cancelada` enquanto aberta ou em andamento).

- **Iniciar** (pelo Kanban ou pela Área do Motorista) registra a data e hora de início.
- **Concluir** registra o término. O tempo total é o intervalo entre início e término.
- **Reabrir** (somente OS concluída) devolve a ordem para Em Andamento e apaga o horário de término, para corrigir inconsistências.
- **Finalizar** (somente OS concluída) move a ordem para a coluna Finalizadas e a **trava**: não pode mais ser editada, reaberta, cancelada, reatribuída nem excluída. A ação é irreversível.

<img src="docs/screenshots/os_finalizada.jpg" alt="Kanban com a coluna Finalizadas" />

### Permissões e valores das OS

Cada cargo tem, por tela, o nível Bloqueado, Apenas Visualizar ou Gerenciar. Na linha de Ordens de Serviço há ainda a opção **Ocultar valores (R$) das OS**, que esconde custos, preços e valores estimados do cargo (o cargo Motorista já vem assim no demo).

<img src="docs/screenshots/perm_valores.jpg" alt="Permissões do cargo Motorista com a opção de ocultar valores" />

### Área do Motorista

<p>
  <img src="docs/screenshots/motorista.jpg" width="49%" alt="Ordens do motorista (modo escuro)" />
  <img src="docs/screenshots/motorista_claro.jpg" width="49%" alt="Ordens do motorista (modo claro)" />
  <img src="docs/screenshots/motorista_relatorio.jpg" width="49%" alt="Relatório de tempos" />
  <img src="docs/screenshots/motorista_mobile.jpg" width="24%" alt="Área do Motorista no celular" />
</p>

### Cadastros

<p>
  <img src="docs/screenshots/clientes.jpg" width="49%" alt="Clientes" />
  <img src="docs/screenshots/funcionarios.jpg" width="49%" alt="Funcionários" />
  <img src="docs/screenshots/cargos.jpg" width="49%" alt="Cargos" />
  <img src="docs/screenshots/funcionarios_horarios.jpg" width="49%" alt="Cadastro de horários do funcionário" />
  <img src="docs/screenshots/perm.jpg" width="49%" alt="Matriz de permissões" />
</p>

### Modo escuro e modo claro

O botão no canto superior direito (também na tela de login) alterna o tema.

<p>
  <img src="docs/screenshots/login.jpg" width="49%" alt="Login no modo escuro" />
  <img src="docs/screenshots/login_claro.jpg" width="49%" alt="Login no modo claro" />
  <img src="docs/screenshots/dash.jpg" width="49%" alt="Dashboard no modo escuro" />
  <img src="docs/screenshots/dash_claro.jpg" width="49%" alt="Dashboard no modo claro" />
  <img src="docs/screenshots/os_kanban.jpg" width="49%" alt="Kanban no modo escuro" />
  <img src="docs/screenshots/os_kanban_claro.jpg" width="49%" alt="Kanban no modo claro" />
</p>

## Como funciona por dentro

- Roda 100% no navegador, sobre um **banco SQLite real** (`sql.js`, SQLite compilado para WebAssembly). As 13 tabelas do modelo existem de fato, com `FOREIGN KEY`, `UNIQUE`, `CHECK` e *triggers* (`database/schema_sqlite.sql`). O arquivo do banco é salvo no `IndexedDB` do navegador e restaurado ao reabrir, então funciona no GitHub Pages sem servidor.
- Toda alteração feita nas telas é gravada nas tabelas dentro de uma transação. Se o SQLite recusar (CPF duplicado, chave estrangeira inválida, locação de caçamba para Pessoa Física, edição de OS finalizada), a alteração é desfeita e a mensagem do banco aparece na tela.
- O botão **Exportar banco (.sqlite)**, no menu lateral, baixa o arquivo `reciclagreste.sqlite` para abrir no DB Browser for SQLite, DBeaver ou pelo terminal (`sqlite3 reciclagreste.sqlite`).
- Quem já usava a versão anterior (dados no `localStorage`) tem os dados migrados automaticamente para o SQLite na primeira abertura.
- As regras de negócio ficam em `src/store/databaseOperations.ts` e a camada SQLite em `src/db/`. Isso permite trocar por uma API com MySQL no futuro sem reescrever as telas.
- O botão **Restaurar Dados Demo** volta ao conjunto inicial (clientes, funcionários, cargos, materiais e OS de Garanhuns e região).
- O cálculo financeiro está em `src/utils/financialMetrics.ts`, como funções puras e testadas.

## Acesso para testar

Senha de todos os usuários de demonstração: `123`

| Perfil | E-mail |
|---|---|
| Administrador | `admin@reciclagreste.com.br` |
| Operador de Coleta | `operador@reciclagreste.com.br` |
| Analista Financeiro | `financeiro@reciclagreste.com.br` |
| Motorista | `motorista@reciclagreste.com.br` ou `motorista2@reciclagreste.com.br` |

Na tela de login há também botões de acesso rápido. Quem já abriu o app antes pode precisar clicar em **Restaurar Dados Demo** para receber o cargo, os usuários e as ordens de exemplo do Motorista.

## Tecnologias

React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide, SQLite via sql.js (WebAssembly) e Vitest (19 testes). Fontes Fraunces e Figtree, via Google Fonts.

## Rodando localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm test         # testes (Vitest)
npm run build    # build de produção em dist/
```

## Banco de dados

`database/schema_sqlite.sql` é o schema que o app usa (SQLite, 13 tabelas, com constraints e triggers como a regra "locação só para PJ" e a trava de OS finalizada). `database/schema_reciclagreste.sql` contém o script equivalente para MySQL 8 com as tabelas do diagrama original e as extensões do projeto: autenticação em `Usuario`, a tabela `CargoPermissao` (com a tela `MOTORISTA` e o campo `ocultarValores`), vínculo de cliente e endereço na ordem de serviço, o status `FINALIZADA`, os campos `inicio_execucao` e `fim_execucao` para o tempo do motorista e campos de valoração e perda em `material`.

## Publicação no GitHub Pages

O workflow em `.github/workflows/deploy.yml` roda os testes, gera o build e publica a cada push na branch `main`. Para ativar, vá em **Settings, Pages** e escolha **GitHub Actions** em *Source*. O app usa rotas por hash (`#/dashboard`), então funciona em qualquer hospedagem estática sem configuração extra.

## Limitações conhecidas

Este é um MVP de demonstração, e vale saber o que ele ainda não faz:

- **Segurança:** as senhas ficam em texto puro no banco SQLite do navegador e as permissões só são aplicadas na interface. Não há servidor para impor as regras. Não use dados reais.
- **Validação de CPF e CNPJ:** confere apenas formato e quantidade de dígitos, sem calcular os dígitos verificadores. Os CPFs e CNPJs dos dados demo são fictícios.
- **Regras duplicadas:** a restrição de locação de caçamba apenas para Pessoa Jurídica existe no TypeScript e no schema SQLite (trigger), mas ainda não no script MySQL.
- **Estoque no dashboard:** o valor em estoque usa o preço de venda por kg, e não o custo.
- **Dados por navegador:** o arquivo SQLite fica no `IndexedDB` de cada visitante, sem compartilhamento entre pessoas. Limpar os dados do site apaga o banco (use o botão de exportar para guardar uma cópia).

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).

## Autor

Raniel Honorato, estudante de ADS no IFPE Campus Garanhuns.
