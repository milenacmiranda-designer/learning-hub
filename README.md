# Learning Hub

Aplicação web pessoal de estudos que unifica duas trilhas — **Figma Mastery** e
**Business English** — em um único dashboard, com planejamento diário,
cronômetro de foco, revisão espaçada de vocabulário e histórico real de
progresso.

Tudo roda no navegador. Não há backend, conta ou serviço pago.

![Dashboard](docs/screenshots/dashboard-desktop-demo.jpg)

---

## Como rodar

```bash
npm install
npm run dev
```

A aplicação sobe em `http://localhost:5180`.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build de produção em `dist/` |
| `npm run preview` | Serve o build de produção |
| `npm run typecheck` | Só a checagem de tipos |
| `npm test` | Suíte de testes (Vitest) |
| `npm run import:roadmaps` | Reimporta os Markdown e regenera o seed |
| `npm run verify:links` | Checa os links na rede e reimporta com o resultado |

---

## No ar

**https://learning-hub-delta-eight.vercel.app**

O deploy da Vercel (`vercel.json`) liga `VITE_DEMO_FIRST`: a primeira visita abre
no modo demonstração, com dados de exemplo e um aviso. **Sair da demonstração**
começa um uso próprio, salvo só naquele navegador.

---

## Stack

React 18 + TypeScript + Vite 6, Tailwind CSS v4, React Router, Zustand, Zod,
Lucide, Vitest. Persistência em `localStorage` versionado.

A fonte é **Google Sans** (SIL OFL 1.1), servida pelo próprio app a partir de
`src/assets/fonts` e embutida no CSS, com fallback para Arial.

O claude.ai envolve a página publicada num estilo próprio de `body`, sem camada.
Por isso fonte, cor e fundo do `body` ficam fora de `@layer` em `global.css`;
dentro dela, o app publicado aparecia em Arial.

---

## Estrutura

```text
roadmaps/            english.md e figma.md — fonte da verdade pedagógica, nunca alterados
scripts/             importador dos Markdown para o seed
src/
  app/               rotas, layout e store
  components/ui/     primitivos (Card, Button, Checkbox, Modal, Toast…)
  data/              seed gerado + gerador do modo demonstração
  domain/            tipos, métricas, planejamento, revisão espaçada, datas
  features/          dashboard, roadmaps, study, calendar, library, progress, notes, timer
  storage/           persistência versionada, export/import, migrações
  styles/            tokens e estilos globais
public/assets/       logo original e textura de fundo
docs/                relatório de importação, screenshots
assets/              referência visual aprovada
```

---

## Arquitetura de dados

A separação central é entre **conteúdo** e **progresso**:

- **Seed** (`src/data/seed.generated.json`): gerado a partir dos dois Markdown
  pelo importador. É imutável e nunca contém progresso. Corrigir um roadmap e
  reimportar **não** apaga nada do que você estudou.
- **Estado da usuária** (`localStorage`): conclusões, sessões, planejamento,
  notas, vocabulário, projetos e preferências.

**Nenhuma métrica derivada é persistida.** Horas, percentuais, dias de estudo e
sequência são sempre recalculados a partir dos registros brutos, em
`src/domain/metrics.ts`. Isso elimina a classe de bug em que o número mostrado
diverge do histórico.

### Tipos principais

`Roadmap`, `Module`, `StudyWeek`, `Lesson`, `Resource`, `VocabularyItem`,
`PracticeProject`, `Assessment`, `ProgressRecord`, `StudySession`,
`ScheduleEntry`, `VocabRecord`, `ProjectRecord`, `Note`, `UserSettings`,
`TimerState`.

IDs são estáveis e com namespace de trilha, independentes de título e posição:
`english-week-03-session-2`, `english-vocab-w07-pro-11`, `figma-module-05-topic-03`.

### Regras de cálculo

| Indicador | Regra |
|---|---|
| Horas estudadas | Soma de sessões efetivamente cumpridas (timer concluído ou registro manual). Nunca tempo planejado. |
| Aulas concluídas | IDs distintos marcados como concluídos. |
| Dias de estudo | Datas locais distintas com estudo confirmado, no fuso configurado. |
| Progresso da trilha | Aulas concluídas ÷ total de aulas da trilha. |
| Unidades | Inglês conta **semanas** (16); Figma conta **módulos** (8). O rótulo acompanha o denominador. |
| Delta (+x%) | Só aparece quando existe conclusão anterior à janela de 7 dias. Sem histórico, nada é exibido. |
| Distribuição do plano | Percentuais do tempo planejado real, com arredondamento de maior resto para fechar exatamente em 100%. |

---

## Períodos de estudo

Cada trilha pode ter um período: **de quando até quando, quanto por dia e em
que dias da semana**. "Inglês de 08/12 a 22/12, 1h30 por dia, de segunda a
sexta" é um objeto guardado no estado, não um agendamento — quem transforma
isso em atividades no calendário é o planejador, em um passo explícito.

| Situação da trilha | Orçamento do dia |
|---|---|
| Sem período algum | Divide o tempo diário geral com as outras trilhas (comportamento original) |
| Dentro de um período, em dia válido | O `minutesPerDay` dela, só dela, somando ao das outras |
| Dentro de um período, em dia não escolhido | Não estuda |
| Antes do início, na pausa entre períodos, ou depois do dia final | Não estuda |

**O plano para no último dia do período.** O calendário recebe só o que foi
combinado; uma trilha sem período continua no horizonte padrão de duas semanas,
para que o compromisso de uma não encha o calendário da outra.

Parar não é esconder: **o período é meta, não cerca**, e nada é cortado em
silêncio. O que não coube continua pendente, e a tela responde "dá ou não dá"
com números:

> Cabem 11 das 80 atividades até 22 de dez. Nesse ritmo a trilha termina em
> 29 de mar., 97 dias além do seu fim. Para fechar no prazo seriam 7h 17min
> por dia. Sobram cerca de 30min por dia: a atividade seguinte não cabe no que
> resta, e nenhuma é partida ao meio.

A última frase existe porque o planejador nunca parte uma atividade ao meio:
reservar 1h30 para atividades de 1h deixa 30min ociosos todo dia, e dizer isso
evita a promessa falsa de que o tempo inteiro foi aproveitado.

A projeção (`outlookFor`) e o planejador (`buildPlan`) usam a **mesma** função
de preenchimento de dia, então a conta por trás das duas é uma só. O que elas
respondem é que difere, de propósito: o planejador agenda só até o fim do
compromisso, a projeção enxerga a trilha inteira e diz quando ela acabaria.

Passado o dia final, o período aparece como **encerrado** e a trilha deixa de
entrar em qualquer plano até as datas mudarem — um compromisso vencido não vira
agendamento silencioso.

## Relatório em PDF

Em `/relatorio`, com atalho no botão **Exportar PDF** da página de Progresso.
Quatro períodos (30 dias, 90 dias, este ano, desde o início) e, para o escolhido:
tempo estudado, atividades concluídas, dias com estudo, sequência, planejado x
realizado, minutos por dia, situação de cada trilha com objetivo e projeção, e
os registros feitos no período.

**O PDF é desenhado pelo aplicativo** (`src/features/report/pdf.ts`, com jsPDF) e
baixado pronto, com texto selecionável. A biblioteca só carrega nessa tela. Até
08/12 ele saía de `window.print()`, que o iframe do claude.ai ignora sem avisar.

A tela calcula e formata os números uma vez e passa os mesmos textos ao PDF. As
fontes padrão do formato só cobrem o alfabeto ocidental: emoji em título de nota
é retirado do arquivo (`pdfSafe`).

### Downloads dentro do claude.ai

O iframe do artefato recusa `window.print()`, `window.open()` e `<a download>`.
PDF, backup em JSON e notas em Markdown passam todos por `saveFile`
(`src/storage/download.ts`), que lá usa a capability `downloads` e, fora de lá, o
download comum. Ela está **declarada no artefato**, não no código: num artefato
novo, é preciso declarar `downloads` antes de publicar.

As regras `@media print` em `global.css` continuam valendo para quem imprimir a
página com Ctrl+P no ambiente local.

## Perfil

Fica em `/perfil`, separado de Configurações: ali está a mecânica (fuso,
minutos, dias disponíveis), aqui está quem ela é. **Nenhum campo entrou sem ter
efeito visível** — formulário que só coleta dado é decoração:

| Campo | O que muda |
|---|---|
| Como quer ser chamada | A saudação do dashboard e as iniciais do cabeçalho |
| Foto | O avatar do cabeçalho; guardada no IndexedDB, como os prints |
| Turno em que rende mais | No seu turno, e só havendo o que fazer, o dashboard lembra do que está pendente |
| Objetivo da trilha | Aparece no card da trilha e na tela de estudo |
| Data-alvo | Vira o fim sugerido ao criar o período, e a projeção diz se o ritmo chega a tempo |
| Nível na trilha | Sugere os minutos por dia ao criar o período |
| Mínimo para dias difíceis | O plano de hoje oferece uma sessão curta, sem mudar a duração padrão do cronômetro |
| Recompensa por módulo | O card da trilha mostra quantas atividades faltam, e um aviso abre quando o módulo fecha |
| Autoavaliação de 1 a 5 | Um lembrete volta a cada 30 dias, e o relatório (tela e PDF) mostra a evolução |

**Data-alvo não é fim de período.** O fim do período é quanto ela se
comprometeu a estudar; a data-alvo é a reunião, a entrevista, a entrega.
Cumprir o primeiro e perder o segundo é justamente o que precisa aparecer antes
de acontecer, então o diálogo de períodos compara os dois: *"Não chega a tempo
do que você marcou para 20 de jan, por 68 dias."*

Nada daqui sai do navegador. Não há backend, nem envio, nem telemetria.

## Links e prints nas notas

Cada nota aceita links e capturas de tela. Links entram por `safeUrl`
(`src/domain/links.ts`), que só aceita `http` e `https` — `javascript:` executa
script no clique e `data:` consegue servir um HTML que se passa pela própria
aplicação, então nenhum dos dois é link de material de estudo. Quem cola só
`figma.com/algo` recebe o `https://` de brinde.

Prints entram pelo botão **Anexar print** ou colando com Ctrl+V em qualquer
lugar do formulário, que é como se cola uma captura de tela recém-tirada.

**Onde os bytes ficam.** No IndexedDB (`src/storage/attachments.ts`), não no
localStorage. O localStorage guarda strings e costuma parar em ~5 MB para a
origem inteira: uma captura em PNG convertida para base64 passa de 1 MB, e dois
ou três prints estourariam a cota levando junto todo o progresso, que mora na
mesma caixa. No estado fica só o descritivo — nome, tamanho, dimensões.

Antes de gravar, a imagem é reduzida para no máximo 2000 px no lado maior e
recomprimida em WebP a 82%. Um print de 1200×800 em PNG sai de 30 KB para 6 KB;
uma captura de tela 4K sai de alguns megabytes para algumas centenas de KB, sem
diferença visível na leitura.

⚠️ **O export JSON não leva as imagens.** Ele carrega o descritivo dos anexos,
não os bytes: importar o arquivo em outro navegador traz a nota com o nome do
print, mas sem o print. Os links vão inteiros.

Binários sem dono (print anexado e depois removido antes de salvar, ou nota
excluída) são varridos **ao abrir a página de Notas**, nunca ao salvar ou
excluir — excluir mostra um aviso com "desfazer", e apagar os bytes nesse
instante devolveria a nota com anexos quebrados.

## Frase de abertura

O banco tem 90 frases, 45 de humor e 45 sérias, intercaladas e escritas à mão em `src/domain/motivation.ts`. **Não há
geração de texto em tempo de execução**: a aplicação roda inteira no navegador,
sem backend e sem chave de API, e inventar uma chamada de rede contrariaria a
premissa do projeto. Para ter uma frase nova, acrescente uma linha ao arquivo.

A troca é **a cada atualização**: cada abertura do dashboard avança uma posição,
e a sequência percorre as 90 antes de repetir. O contador vive em
`localStorage`; em `sessionStorage` ele zerava ao fechar a aba e a primeira
frase parecia nunca mudar. Sem armazenamento, a frase é sorteada.

## Importação dos roadmaps

```bash
npm run import:roadmaps
```

O importador é idempotente, preserva os Markdown originais e valida as
contagens que os próprios roadmaps declaram. Ele grava
[`docs/relatorio-importacao.md`](docs/relatorio-importacao.md).

| Verificação | Resultado |
|---|---|
| Semanas de inglês | 16 |
| Módulos de inglês | 4 |
| Sessões de inglês | 80 (5 por semana) |
| Entradas de vocabulário | 400 (160 base + 240 profissionais, 25 por semana) |
| Avaliações | 4 (semanas 4, 8, 12 e 16) |
| Módulos de Figma | 8 |
| Semanas de Figma | 10 |
| Tópicos de Figma | 76 |
| Projetos práticos | 8 |
| Recursos | 53 |

**Divergência registrada (1):** o módulo 08 do Figma descreve o projeto final em
prosa, sem o rótulo `**Projeto prático:**` usado nos outros sete. O importador
o captura a partir do texto do módulo e registra a diferença no relatório, em
vez de corrigir o Markdown em silêncio.

---

## Verificação dos links

```bash
npm run verify:links
```

A checagem é um passo separado da importação, de propósito: a importação é
determinística e funciona offline; a verificação depende da rede e envelhece.
O resultado fica em `data/link-verification.json` e o importador apenas o lê —
sem esse arquivo, todo recurso volta a ficar honestamente como não verificado.

**Checagem de 08/12/2026** (a anterior foi em 24/11; nada mudou de resultado).
Os 53 recursos apontam para apenas **10 endereços
distintos**: as 16 semanas de inglês reutilizam os mesmos canais e bibliotecas.

| Resultado | Endereços | Recursos |
|---|---|---|
| Verificados | 10 | 53 |
| Inacessíveis | 0 | 0 |

O único endereço inacessível foi **substituído** (veja abaixo), então hoje
todos os 53 recursos levam a uma página que responde.

**9 dos 10 endereços são páginas gerais** de canal ou biblioteca, não aulas
específicas. A interface marca cada link com `página geral` ou `conteúdo
específico` e com a data da checagem.

Um único link aponta para um conteúdo específico, e ele existe: o vídeo
`youtube.com/watch?v=fzIxD1jXn44`, confirmado via oEmbed como
*"Presentations in English — How to Give a Presentation — Business English"*,
o que bate com o rótulo do roadmap.

### O que a verificação afirma, e o que não afirma

Um status 200 confirma que **a página respondeu na data da checagem**. Não
confirma que exista uma aula naquele endereço, nem duração, nem transcrição, e
não diz se uma funcionalidade do Figma está disponível, em beta ou atrás de
plano pago. A interface não afirma nada disso.

### Resultados inconclusivos conferidos à mão

As conferências à mão abaixo são de 24/11 e **não foram refeitas em 08/12** —
o navegador foi usado uma vez; a checagem automatizada é que se repete.

Três endereços falharam na checagem automatizada sem estarem quebrados. Marcar
isso como "link morto" seria errado, então o verificador separa os casos
(`blocked`, `server-error`) e eles foram conferidos em um navegador real. As
conferências ficam registradas em `data/link-manual-checks.json`:

| Endereço | Automatizado | Conferência à mão |
|---|---|---|
| `oxfordonlineenglish.com` | 502 | **Acessível.** Carrega e redireciona para o domínio sem `www`. O 502 só atinge cliente automatizado. |
| `figma.com/community` | 405, tela de verificação humana | **Acessível.** A Figma Community abre normalmente. |
| `businessenglishpod.com/...` | 403 em 24/11, sem resposta em 08/12 | **Inacessível.** O domínio inteiro responde 403 "You don't have permission to access this resource", também em navegador real. |

### Substituição

O Business English Pod era o único realmente fora de alcance, e aparecia em 10
semanas do roadmap de inglês. Foi substituído pelo **canal oficial do mesmo
produtor no YouTube** (`youtube.com/@BusinessEnglishPod`, canal
`UCIiFsAO2Gh_vu8OStpjl16A`), que traz as mesmas aulas de Business English e
responde normalmente.

**Os arquivos em `roadmaps/` não foram alterados.** A substituição vive em
`data/link-substitutions.json`, o endereço original viaja junto em cada recurso
(`replaces`) e a interface marca o material com o selo `substituto` e explica o
motivo em uma linha. Para voltar ao original, remova a entrada e rode
`npm run verify:links` de novo.

```json
{
  "https://www.businessenglishpod.com/business-english-podcast-lessons/": {
    "replacement": "https://www.youtube.com/@BusinessEnglishPod",
    "reason": "O domínio responde 403 em todo o site, inclusive na raiz e em navegador real.",
    "rationale": "Canal oficial do mesmo produtor, com as mesmas aulas, acessível daqui.",
    "substitutedAt": "2026-11-24"
  }
}
```

## Decisões técnicas

**Cronômetro por timestamps, não por contagem de ticks.** O estado guarda
`startedAt`, `runningSince` e `accumulatedMs`. Isso resolve três problemas de
uma vez: recarregar a página não perde o tempo corrido, a aba em segundo plano
(onde o navegador estrangula `setInterval`) continua correta, e a sessão é
registrada uma única vez porque quem decide isso é o store, não o intervalo.
`recordedRunId` fecha a porta para contagem dupla.

**Reiniciar descarta.** Nenhum tempo não confirmado entra no histórico. Tempo
parcial só é registrado por ação explícita ("Registrar N min estudados").

**Dados reais começam em zero.** O dashboard não vem preenchido. Para comparar a
interface cheia com a referência existe um **modo demonstração** separado, em
Configurações, que exibe um aviso permanente no topo enquanto está ligado e
restaura o estado anterior ao sair.

**Estado corrompido não derruba a aplicação.** Se o `localStorage` não passar na
validação Zod, o conteúdo é preservado como backup e a aplicação inicia limpa,
avisando no console.

**Importação com preview.** O JSON é validado e resumido antes de ser aplicado;
a confirmação é sua, e o estado anterior vira backup automaticamente.

**CSS em camadas.** Estilos de elemento ficam em `@layer base`. Regra fora de
camada vence qualquer utilitário do Tailwind (que mora em `@layer utilities`) —
foi assim que um `button { color: inherit }` chegou a apagar o texto branco dos
botões escuros durante o desenvolvimento.

---

## Motion

Sem biblioteca de animação: tudo é CSS, porque animação CSS roda fora da main
thread e continua suave enquanto o React monta o resto da tela. A exceção é a
régua do Focus Time, que segue o dedo e termina numa mola em JS.

| O que | Como | Duração |
|---|---|---|
| Entrada do dashboard | `opacity` + `translateY(8px)`, 7 blocos em cascata de 40ms | 320ms |
| Troca de página | a nova empurra a antiga: da direita ao avançar no menu, da esquerda ao recuar, de cima ao abrir atividade, trilha, perfil ou relatório (View Transitions) | 700ms + 760ms |
| Menu do topo | a barra se abre, a página atual se solta como gota e a anterior volta a se juntar (`MainNav.tsx`) | 420ms |
| Barras de progresso | `translateX` dentro de contêiner que recorta; enchem quando aparecem na tela | 900ms |
| Gráfico de minutos por dia | barras sobem da base, da esquerda para a direita, também ao trocar o período | 520ms + até 320ms |
| Concluir atividade | o check é traçado, um anel se abre e o título é riscado | 260 / 480 / 320ms |
| Números do dashboard | rola só o algarismo que mudou, nunca ao abrir | 200ms |
| Frase do dia | palavra por palavra, 38ms entre elas | 460ms |
| Ícones dos cartões | assentam logo depois do cartão | 420ms |
| Semana da trilha | abre e fecha em altura (`Collapse`) | 280ms |
| Menus "...", lembretes e menu do celular | crescem do canto do botão; fecham na hora | 180ms |
| Sino | balança uma vez ao abrir, só com lembrete pendente | 900ms |
| Recompensa alcançada | papel picado, uma vez | 1500ms |
| Toast | entra subindo, sai pelo mesmo caminho | 400ms |
| Modal | `scale(0.96)` + fundo, abrindo e fechando | 220ms |
| Botões | press `scale(0.97)` | 150ms |
| Card de trilha | `translateY(-2px)` no hover, só em ponteiro fino | 200ms |
| Anel do Focus Time | `stroke-dashoffset` linear | 300ms |
| Abrir a régua do Focus Time | o anel encolhe do centro até o canto e vira miniatura; a régua surge em volta | 380ms |
| Régua de duração | 1:1 com o dedo; ao soltar, mola com a velocidade do gesto | — |
| Menu rápido ("+") | véu com desfoque; cartões descem em cascata de 35ms, e saem todos juntos | 360ms / 140ms |
| Algarismo da duração | sobe com leve desfoque, só o que mudou | 200ms |

As curvas `--ease-out` e `--ease-in-out` sobrescrevem as do Tailwind com
`cubic-bezier(0.23, 1, 0.32, 1)` e `cubic-bezier(0.77, 0, 0.175, 1)` — as
nativas do CSS são fracas demais para interface.

**Decisões de não animar**, igualmente deliberadas:

- **Nenhuma contagem crescente nos KPIs.** São dados para ler, e o número
  mudaria a cada alteração do store, animando quando ninguém pediu. O que rola
  é o algarismo que acabou de mudar, como resposta a uma ação.
- **Nada em laço contínuo.** Movimento parado no canto do olho atrapalha quem
  está estudando, então nem o anel do Focus Time pulsa.

A navegação não tinha transição nenhuma até 2026-12-15. A usuária achou a troca
entre páginas seca, e a decisão foi revista. A transição nunca segura o clique:
a página nova já está no lugar enquanto a antiga sai. A primeira versão
(dissolver em 220ms, blocos subindo 8px) ainda pareceu um corte e foi refeita.
A terceira, a atual, parte de dois efeitos que ela escolheu no PageTransitions do
Codrops: "Different easing / from left" e "/ from top". A cascata dos blocos ficou
só para a abertura do app.

**Propriedades:** quase só `transform` e `opacity`, que pulam layout e paint. As exceções
são a semana da trilha (altura), o risco do título, o desfoque da frase e
o menu do topo, que recorta com `clip-path` sob um filtro SVG: repinta, mas só a
faixa do menu e só durante a troca. A barra
de progresso usava `width` — foi trocada por `translateX`, que não dispara
layout e, ao contrário de `scaleX`, não distorce a ponta arredondada.

**`prefers-reduced-motion`** reduz em vez de zerar: a entrada vira só fade sem
deslocamento, as transições caem para 200ms e a elevação no hover é desligada.

**Nota de implementação:** a entrada de toast e modal usa flag de montagem com
dois `requestAnimationFrame`, não `@starting-style` — este último não destravou
de forma confiável neste runtime, deixando o elemento preso no estado inicial.

## Responsividade

| Largura | Navegação | Dashboard |
|---|---|---|
| < 1024px | Botão de menu, que abre a navegação em grade | Uma coluna, Today's Study Plan primeiro |
| 1024–1199px | Menu central visível, espaçamento curto | Uma coluna |
| >= 1200px | Menu central, espaçamento generoso | Duas colunas 65/35 |

O limiar de 1200px é o do próprio brief e virou um breakpoint nomeado
(`--breakpoint-desk`), em vez do `xl` do Tailwind (1280px), que deixava uma
faixa de 80px em coluna única sem necessidade.

Testado em 390, 768, 900, 1024, 1175, 1210 e 1440px, sem rolagem horizontal em
nenhuma.

## Acessibilidade

- Navegação completa por teclado, com `:focus-visible` visível em todos os
  controles e link "Pular para o conteúdo".
- Checkbox com `role="checkbox"` e `aria-checked`; modais com `aria-modal`,
  foco inicial, fechamento por Escape e devolução do foco.
- Barras de progresso com `role="progressbar"` e `aria-label`.
- Gráficos têm alternativa tabular ("Ver tabela" em Progresso) e `aria-label`
  descritivo.
- Status nunca depende só de cor: há sempre rótulo textual ou ícone.
- `prefers-reduced-motion` respeitado.
- Tabela de roadmaps vira cards no mobile sem perder nenhuma coluna.

---

## Testes

```bash
npm test
```

117 testes em 13 arquivos:

- **`dates.test.ts`** — a data exibida é exatamente a da chave do dia, sem
  deslocamento (regressão: o plano de hoje mostrava o dia anterior em todo fuso
  a oeste de Greenwich), chave de dia no fuso configurado e não no do sistema,
  viradas de mês e de ano, início de semana na segunda.
- **`periods.test.ts`** — a trilha com período usa o tempo dela e não o
  global, as duas trilhas somam no mesmo dia em vez de disputar, dia fora dos
  dias escolhidos não recebe atividade, nada é agendado antes do início nem na
  pausa entre períodos, o plano para no último dia do compromisso sem descartar
  o que sobrou, trilha sem período não é esticada pelo período da outra, e a
  projeção aponta data real de término e o tempo diário que fecharia no prazo.
- **`report.test.ts`** — o intervalo soma só o que caiu dentro dele, inclui os
  dois extremos, respeita o fuso ao decidir a que dia pertence uma sessão, um
  intervalo que cobre tudo bate com o acumulado de sempre, e período vazio
  devolve zeros em vez de erro.
- **`profile.test.ts`** — nome de tratamento aparado no store, objetivo de uma
  trilha não interfere na outra, entrada esvaziada é removida em vez de virar
  lixo no estado, data-alvo sobrevive a uma edição só do objetivo, e estado sem
  perfil é migrado em vez de recusado.
- **`links.test.ts`** — aceita http e https, completa o esquema de quem cola só
  o domínio, recusa `javascript:`, `data:`, `file:` e `vbscript:`, recusa texto
  que não é endereço, e encurta o rótulo exibido.
- **`motivation.test.ts`** — a frase muda a cada atualização, a sequência
  percorre o banco inteiro antes de repetir, sobrevive sem armazenamento e não
  há frase duplicada.
- **`seed.test.ts`** — integridade do conteúdo: 16 semanas, 80 sessões, 400
  vocábulos (25 por semana, 10 base + 15 profissionais), 8 módulos, 8 projetos,
  IDs únicos com namespace, nenhum link marcado como verificado.
- **`metrics.test.ts`** — KPIs a partir de registros reais, dias distintos,
  sequência, delta ausente sem histórico, semanas de inglês só contadas com as
  cinco sessões, arredondamento da distribuição fechando em 100%, planejador
  respeitando dias disponíveis e teto diário.
- **`store.test.ts`** — conclusão idempotente que não reescreve a data, timer
  registrando exatamente uma sessão mesmo com dezenas de ticks, pausa que não
  conta tempo parado, reset que descarta, tempo parcial arredondado para baixo
  e registrado uma só vez.
- **`durationScale.test.ts`** — régua de 5 a 120 min em passos de 5, encaixe,
  embalo ao soltar, resistência nas pontas e horário de término no fuso certo.
- **`review.test.ts`** — intervalos 1, 3, 7, 14 e 30; erro recua um passo sem
  zerar; domínio exige frase própria registrada.
- **`persist.test.ts`** — export/import de ida e volta, recusa de JSON inválido
  e de estrutura inesperada, chave de dia no fuso correto.

---

## O que não está implementado

Declarado explicitamente, sem fingir funcionalidade:

- **A verificação de links é uma foto de 08/12/2026**, não um monitoramento.
  Rode `npm run verify:links` de novo quando quiser atualizar.
- **O substituto do Business English Pod é o canal do YouTube, não a aula
  específica** que o rótulo do roadmap nomeia. A interface o marca como
  `página geral` justamente por isso.
- **Um status 200 não garante que exista uma aula no endereço.** Veja a seção
  de verificação acima.
- **Sem notificações do sistema operacional.** O sino mostra lembretes locais
  calculados do próprio estado (atrasos, revisões vencidas, plano de hoje,
  próxima avaliação) e diz isso na interface.
- **O sininho do fim do timer precisa da página aberta.** Toca em qualquer tela
  e com a aba em segundo plano, e oferece uma pausa de 5 minutos
  (`FocusWatcher.tsx`). Se a página foi recarregada e ninguém tocou nela, o
  navegador bloqueia o som e fica só o aviso. Recarregar encerra a pausa.
- **Sem sincronização entre dispositivos.** A camada de persistência está
  isolada em `src/storage/` para receber um repositório remoto no futuro, mas
  nenhum backend é simulado.
- **Arquivar trilha** está disponível apenas para trilhas criadas por você; as
  duas trilhas importadas não podem ser arquivadas.
- **Sem testes end-to-end.** A verificação de fluxo (planejar, concluir,
  recarregar, responsividade em 390/768/1440/1512) foi feita manualmente no
  navegador; a lógica está coberta por testes unitários.
- **O bundle tem ~592 kB** (133 kB comprimido), em boa parte por causa das 400
  entradas de vocabulário embutidas. Para uma aplicação local isso é aceitável;
  se incomodar, o caminho é carregar o vocabulário sob demanda.

---

## Fontes do conteúdo

- `roadmaps/figma.md` — 8 módulos, 10 semanas, 5–7h por semana, 30% teoria e
  70% prática, público intermediário e avançado.
- `roadmaps/english.md` — revisão A1–C1 para uso profissional, 4 módulos, 16
  semanas, 80 sessões, 400 entradas de vocabulário, avaliações nas semanas 4, 8,
  12 e 16.

As avaliações são marcos internos de estudo e **não constituem certificação
CEFR**. As duas trilhas têm calendário e ritmo próprios: concluir uma não
reinicia nem interfere no progresso da outra.
