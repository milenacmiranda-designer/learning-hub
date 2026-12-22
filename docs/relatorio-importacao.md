# Relatório de importação dos roadmaps

Gerado por scripts/import-roadmaps.mjs em 2026-12-08T22:41:29.642Z.
Os arquivos Markdown originais não são alterados pelo importador.

## Contagens declaradas nos roadmaps

| Verificação | Encontrado | Esperado | Situação |
|---|---|---|---|
| english.semanas | 16 | 16 | ok |
| english.modulos | 4 | 4 | ok |
| english.sessoes | 80 | 80 | ok |
| english.vocabulario | 400 | 400 | ok |
| english.vocabulario.base | 160 | 160 | ok |
| english.vocabulario.profissional | 240 | 240 | ok |
| english.avaliacoes | 4 | 4 | ok |
| figma.modulos | 8 | 8 | ok |
| figma.semanas | 10 | 10 | ok |

## Totais importados

- Trilhas: 2
- Módulos: 12
- Semanas: 26
- Aulas e sessões: 156
- Entradas de vocabulário: 400
- Projetos práticos: 8
- Recursos: 53

## Divergências e observações

- **figma:** Módulo 08: projeto descrito em prosa, sem o rótulo "Projeto prático". Importado a partir do texto do módulo.
- **substituição:** https://www.businessenglishpod.com/business-english-podcast-lessons/ foi substituído por https://www.youtube.com/@BusinessEnglishPod. Motivo: O domínio responde 403 em todo o site, inclusive na raiz e em navegador real. Possível bloqueio regional. O Markdown original não foi alterado.

## Substituições de link

Links inacessíveis trocados por um equivalente. **Os arquivos em
`roadmaps/` não foram alterados**: o endereço original viaja junto em cada
recurso e a interface mostra que aquele material é um substituto. Para
desfazer, remova a entrada de `data/link-substitutions.json` e rode de novo.

- **https://www.businessenglishpod.com/business-english-podcast-lessons/**
  - substituído por: https://www.youtube.com/@BusinessEnglishPod
  - motivo: O domínio responde 403 em todo o site, inclusive na raiz e em navegador real. Possível bloqueio regional.
  - por que este: Canal oficial do mesmo produtor no YouTube (UCIiFsAO2Gh_vu8OStpjl16A), com as mesmas aulas de Business English em áudio e vídeo, acessível daqui.
  - em: 2026-11-24

## Links

Verificados em 2026-12-08T22:41:29.581Z por `scripts/verify-links.mjs`.

Os 53 recursos apontam para apenas **10 endereços distintos**:
as semanas de inglês reutilizam os mesmos canais e bibliotecas.

| Situação | Recursos |
|---|---|
| verified | 53 |

**9 dos 10 endereços são páginas gerais** de canal ou
biblioteca, não aulas específicas. Um status 200 confirma que a página
respondeu, não que exista uma aula naquele endereço: a interface não afirma
título de vídeo, duração nem transcrição.

Casos inconclusivos na checagem automatizada (bloqueio de robô, instabilidade)
foram conferidos à mão em um navegador real e registrados em
`data/link-manual-checks.json`.
