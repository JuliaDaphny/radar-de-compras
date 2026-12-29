![Radar de Compras — evolução do preço do Fone Névoa em relação à meta](docs/banner.svg)

# Radar de Compras | Smart Price Monitoring Dashboard

**Um painel para decidir quando comprar com base no histórico de preços, na disponibilidade e no orçamento.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232a?logo=react)
![Vite](https://img.shields.io/badge/Vite-8-5141b7?logo=vite&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-3-237349)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-e66b11?logo=cloudflare&logoColor=white)

[Executar localmente](#execução-local) · [Metodologia](#metodologia) · [Integração](#integração-opcional) · [English](#english-summary)

> **Demonstração** · Os oito produtos, as lojas, os cupons, as cotações e todas as observações iniciais são fictícios. As imagens do catálogo foram geradas para a demonstração.

## O problema

Uma luminária aparece por **R$ 175** com desconto anunciado de **12,1%** sobre R$ 199. Nos cinco dias anteriores, a mediana foi **R$ 141**. Mesmo com o desconto, ela custa **24,1% acima da referência**. O Radar classifica o preço como alto e recomenda aguardar.

O objetivo é tornar essa comparação reproduzível, mostrar a distância até a meta e explicar cada recomendação. O painel distingue três perguntas. Quanto a loja anuncia de desconto? Como o preço se compara ao histórico? Cabe na meta de compra?

![Painel com metas, cupons, conversão de dólar e classificação de duas ofertas simuladas](docs/painel.jpg)

## Explore o painel

- **Priorize oportunidades.** Filtre por Brasil ou EUA e ordene pela classificação, proximidade da meta, atualização ou ordem do catálogo.
- **Simule uma decisão.** Abra a Câmera Prisma e mude a meta de US$ 420 para US$ 460. O preço de US$ 459 passa a atender à meta e a recomendação muda para comprar.
- **Investigue o histórico.** Compare a linha da meta, os mínimos diários e as encomendas. O Fone Névoa tem 11 registros e 10 pontos no gráfico. A observação sem confirmação fica fora da série.
- **Confira as condições.** Copie o cupom, veja o estoque, identifique ofertas expiradas e registre novas simulações. O horário de atualização usa o fuso de Brasília.
- **Simule a importação.** Ajuste o câmbio e dois acréscimos no fim da página. As preferências e os lançamentos manuais ficam no navegador.

![Layout móvel e histórico do Fone Névoa com meta de R$ 260 e último preço de R$ 249](docs/historico.jpg)

## Metodologia

Para cada produto, o painel seleciona o registro atual pela data da observação e, em caso de empate, pelo horário de registro. A referência **M** é a mediana dos menores preços diários comparáveis, sem promoção, em pelo menos três datas anteriores. A opção por uma observação por dia reduz o peso de coletas repetidas. A mediana limita a influência de valores extremos.

| Condição para o preço atual P | Classificação | Decisão |
|---|---|---|
| P abaixo de 90% de M e dentro da meta | Excelente oferta | Comprar |
| P abaixo de 90% de M e meta ausente ou não atingida | Boa promoção | Aguardar |
| P entre 90% e 110% de M, inclusive | Preço normal | Aguardar |
| P acima de 110% de M | Preço alto | Aguardar |
| Menos de três dias anteriores válidos | Histórico insuficiente | Aguardar |
| Oferta expirada, indisponível, sob encomenda ou sem confirmação | Encerrada ou sem avaliação | Aguardar |

A classificação exige uma oferta disponível e comparável. A meta pode ser inclusiva ou estrita, conforme o cadastro. O contador de ofertas na meta mede disponibilidade e orçamento. A recomendação também exige vantagem histórica. Os limites de 10% e três dias são parâmetros heurísticos da demonstração.

| Indicador | Cálculo |
|---|---|
| Desconto anunciado | `100 × (1 − P / preço anterior informado)`, quando a base é maior que P. Isoladamente, não comprova economia. |
| Variação histórica | `100 × (P / M − 1)`. A classificação usa os valores antes do arredondamento. |
| Menor preço histórico | Mínimo entre ofertas comparáveis disponíveis e históricas, incluindo promoções. Encomendas aparecem em outra série. |
| Conversão para reais | `USD × câmbio × (1 + taxa 1 / 100) × (1 + taxa 2 / 100)`. O cálculo usa inteiros e arredonda no final para centavos. |

**Exemplo** · US$ 459 × 5,00 × 1,08 × 1,05 = **R$ 2.602,53**. A meta e a classificação continuam na moeda de origem. O cupom já deve estar refletido no preço informado.

## Arquitetura e fluxo de dados

```mermaid
flowchart TD
  F[Feed JSON opcional] --> I[Importador Node.js]
  I --> W[Worker com escrita autenticada]
  R[Ferramentas JSON-RPC] --> W
  W --> D[(Cloudflare D1)]
  D --> A[GET /api/prices]
  S[Catálogo simulado] --> A
  A --> M[Motor de preços em TypeScript]
  B[Metas e registros locais] --> M
  M --> C[Cards e recomendações]
  M --> G[Histórico em Recharts]
```

A aplicação usa o App Router compatível com Next.js, executado por Vinext sobre Vite. O Worker atende as rotas HTTP. O Drizzle ORM acessa o D1 e o Zod valida os registros. O navegador busca a API da própria aplicação ao abrir ou atualizar o painel.

| Diretório | Responsabilidade |
|---|---|
| [app](app) | Página React, layout, estado do painel e CSS responsivo |
| [components](components) | Cards, cupons, câmbio, histórico e gráfico com Recharts e Lucide |
| [lib](lib) | Dados sintéticos, tipos, validação, cálculos, classificação e serviços da API |
| [worker](worker) e [db](db) | Cloudflare Worker, esquema Drizzle e migração SQL |
| [scripts](scripts) e [tests](tests) | Importador e testes com o executor nativo do Node.js |
| [public](public) e [docs](docs) | Imagens locais, capturas e exemplo de feed |

## Execução local

Use Node.js 22.19 ou superior e npm. A demonstração funciona sem chaves ou conta de nuvem.

```bash
git clone https://github.com/JuliaDaphny/radar-de-compras.git
cd radar-de-compras
npm ci
npm run dev
```

Abra o endereço local mostrado pelo Vite. Para verificar o projeto, execute os comandos abaixo.

```bash
npm run check
npm audit
```

O primeiro comando executa a verificação de tipos, os testes e a compilação. Também é possível usar `npm run typecheck`, `npm test` e `npm run build` separadamente. Após compilar, `npm start` executa o Worker local pelo Wrangler.

## Integração opcional

Para testar uma fonte própria, use apenas dados que possam ser publicados. **A leitura por GET é pública.** O acesso de escrita fica bloqueado por padrão.

1. Execute `npm run db:local` para aplicar a migração no D1 local.
2. Copie [o exemplo de ambiente](.env.example) para `.env`. Defina as variáveis da tabela. Crie também `.dev.vars` na raiz com a mesma variável `RADAR_WRITE_TOKEN` para o Worker. Mantenha os dois arquivos fora do Git.
3. Inicie ou reinicie o servidor com `npm run dev`. Ajuste a porta da API se necessário.
4. Disponibilize um array JSON como [docs/feed.json](docs/feed.json) em uma fonte autorizada. Execute `npm run monitor` em outro terminal e clique em **Atualizar painel**.

| Variável | Uso |
|---|---|
| `RADAR_FEED_URL` | Endereço do feed. Use HTTPS ou HTTP em localhost. |
| `RADAR_API_URL` | Endpoint da própria instalação, como `http://127.0.0.1:5173/api/prices`. |
| `RADAR_WRITE_TOKEN` | Segredo aleatório de pelo menos 32 caracteres, compartilhado apenas entre importador e Worker. |

O importador valida de 1 a 100 registros por execução e envia um POST por observação com autenticação Bearer. A chave é enviada somente ao destino configurado. Para agendar a coleta, execute esse comando em um agendador externo de sua escolha.

O campo `productId` deve existir em [lib/demo.ts](lib/demo.ts). Informe `amount` na moeda do produto, `date` em AAAA-MM-DD, `store` e `status`. Use `current: true` para atualizar o cartão e `comparable: true` somente após confirmar modelo e condições equivalentes. Informe `expiresAt` em ISO 8601 com fuso quando houver vencimento. Consulte o [esquema completo](lib/validation.ts).

| Rota | Operação |
|---|---|
| `GET /api/prices` | Retorna o catálogo simulado por padrão. Com escrita configurada e dados no D1, os registros do banco substituem toda a série inicial. |
| `POST /api/prices` | Grava uma observação validada no D1 com autenticação. |
| `POST /mcp` | Subconjunto JSON-RPC autenticado com descoberta e chamada das ferramentas `list_prices` e `record_price`. |

## Limitações e próximos passos

O projeto não inclui coleta direta de lojas, cotação ao vivo, agendamento ativo nem notificações. Custos adicionais só entram quando configurados. A análise depende da qualidade e da frequência das observações. A API lê até 5.000 registros e o navegador guarda até 500 lançamentos locais. Uma importação interrompida pode salvar apenas parte do lote.

Possíveis evoluções incluem deduplicação na ingestão, janelas móveis de análise, fontes de câmbio com data de referência e alertas configuráveis por usuário.

## English summary

Radar de Compras is a responsive price monitoring dashboard built with React, TypeScript and Vinext. It compares available offers against a median of daily lows, separates advertised discounts from historical evidence and estimates international purchase costs. The included synthetic dataset runs locally without credentials. An optional authenticated importer feeds a Cloudflare D1 database.

**Autoria** · [Julia Daphny](https://github.com/JuliaDaphny)
