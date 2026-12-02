# ReciclAgreste

MVP web de um sistema de gestão para empresa de reciclagem, com visual inspirado na natureza do Agreste pernambucano. Projeto acadêmico do curso de Análise e Desenvolvimento de Sistemas (IFPE, Campus Garanhuns), construído sobre o modelo relacional do diagrama `.mwb` da disciplina de Banco de Dados I.

**Demonstração online:** https://ranielhonorato.github.io/reciclagreste-mvp/

![Dashboard financeiro](docs/screenshots/dash.jpg)

## O que o sistema faz

São oito telas, todas com controle de acesso por cargo, em modo escuro ou claro (botão no canto superior direito; a escolha fica salva no navegador):

| Tela | Resumo |
|---|---|
| Login e cadastro | Entrada por e-mail e senha, auto-cadastro e acesso rápido para apresentação |
| Clientes | Pessoa Física e Jurídica, com vários endereços e telefones |
| Funcionários | Cadastro, cargo, contatos e vínculo ou reatribuição de Ordens de Serviço |
| Cargos | Salário base, descrição e atalho para as permissões |
| Ordens de Serviço | Kanban e lista de coletas, locação de caçamba (somente PJ), recebimento e venda, com estoque de materiais. Uma OS concluída pode ser **reaberta** (para corrigir inconsistências) ou **finalizada**: vai para a coluna Finalizadas e fica travada, sem editar, reabrir ou excluir |
| Permissões | Cada tela por cargo em três níveis: Bloqueado, Apenas Visualizar ou Gerenciar (criar, editar, excluir), mais a opção de ocultar os valores (R$) das Ordens de Serviço |
| Área do Motorista | Coletas e locações atribuídas ao motorista, links para o Google Maps, botão para iniciar e finalizar com registro de data e hora, e relatório de ordens concluídas com o tempo de cada uma |
| Dashboard financeiro | Receita, valor em estoque, custo de itens perdidos, resultado operacional, itens mais e menos vendidos, impacto ambiental e filtros por período, material e tipo de OS |

<p>
  <img src="docs/screenshots/login.jpg" width="49%" alt="Tela de login" />
  <img src="docs/screenshots/os_kanban.jpg" width="49%" alt="Fluxo Kanban de ordens de serviço" />
</p>
<p>
  <img src="docs/screenshots/clientes.jpg" width="49%" alt="Controle de clientes" />
  <img src="docs/screenshots/perm.jpg" width="49%" alt="Permissões dos cargos" />
  <img src="docs/screenshots/motorista.jpg" width="49%" alt="Área do Motorista (modo escuro)" />
  <img src="docs/screenshots/motorista_claro.jpg" width="49%" alt="Área do Motorista (modo claro)" />
</p>

## Como funciona por dentro

- Roda 100% no navegador. Um repositório em memória, persistido no `localStorage`, imita um banco relacional com chaves estrangeiras, unicidade de CPF, CNPJ e e-mail, e bloqueio de exclusão de registros com vínculos.
- A camada de dados fica isolada em `src/store/`, o que permite trocar por uma API com MySQL no futuro sem reescrever as telas.
- O botão **Restaurar Dados Demo** volta ao conjunto inicial (clientes, funcionários, cargos, materiais e OS de Garanhuns e região).
- O cálculo financeiro está em `src/utils/financialMetrics.ts`, como funções puras e testadas.

## Acesso para testar

Senha de todos os usuários de demonstração: `123`

| Perfil | E-mail |
|---|---|
| Administrador | `admin@reciclagreste.com.br` |
| Operador de Coleta | `operador@reciclagreste.com.br` |
| Analista Financeiro | `financeiro@reciclagreste.com.br` |
| Motorista | `motorista@reciclagreste.com.br` (o cargo Motorista não vê valores das OS) |

Na tela de login há também botões de acesso rápido para cada perfil.

## Tecnologias

React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide e Vitest.

## Rodando localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm test         # testes (Vitest)
npm run build    # build de produção em dist/
```

## Banco de dados

`database/schema_reciclagreste.sql` contém o script para MySQL 8 com as 12 tabelas do diagrama original e as extensões do projeto: autenticação em `Usuario`, a tabela `CargoPermissao`, vínculo de cliente e endereço na ordem de serviço e campos de valoração e perda em `material`.

## Publicação no GitHub Pages

O workflow em `.github/workflows/deploy.yml` roda os testes, gera o build e publica a cada push na branch `main`. Para ativar, vá em **Settings, Pages** e escolha **GitHub Actions** em *Source*. O app usa rotas por hash (`#/dashboard`), então funciona em qualquer hospedagem estática sem configuração extra.

## Limitações conhecidas

Este é um MVP de demonstração, e vale saber o que ele ainda não faz:

- **Segurança:** as senhas ficam em texto puro no `localStorage` e as permissões só são aplicadas na interface. Não há servidor para impor as regras. Não use dados reais.
- **Validação de CPF e CNPJ:** confere apenas formato e quantidade de dígitos, sem calcular os dígitos verificadores. Os CPFs e CNPJs dos dados demo são fictícios.
- **Regras só no código:** a restrição de locação de caçamba apenas para Pessoa Jurídica está no TypeScript, e o script SQL ainda não tem trava equivalente.
- **Estoque no dashboard:** o valor em estoque usa o preço de venda por kg, e não o custo.
- **Dados por navegador:** cada visitante tem sua própria cópia dos dados, sem compartilhamento entre pessoas.

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).

## Autor

Raniel Honorato, estudante de ADS no IFPE Campus Garanhuns.
