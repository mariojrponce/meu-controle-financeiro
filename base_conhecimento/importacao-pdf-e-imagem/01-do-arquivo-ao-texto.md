# 1. Do arquivo ao texto

Todo leitor recebe o mesmo formato, venha o arquivo de onde vier:

```
arquivo = { nome, tipo: "csv" | "pdf" | "ocr", texto?, paginas?, textoPlano? }
pagina  = { numero, linhas: [ { y, partes: [ { x, xf, t, conf? } ] } ] }
```

`x` = começo do pedaço, `xf` = fim (x + largura), `t` = texto. `textoPlano` é tudo junto (partes separadas
por dois espaços, linhas por `\n`) e serve só para **reconhecer** o arquivo (`aceita`), não para ler valores.

## 1.1 Qual caminho cada arquivo segue (`ler-arquivo.js`)

| Arquivo | Caminho |
|---------|---------|
| `.csv` | `decodificarTexto` (tenta UTF-8; se falhar, Windows-1252 — o BB vem em Latin-1) |
| `.pdf` com texto | pdf.js extrai os pedaços com posição |
| `.pdf` sem nenhuma linha de texto | é imagem: o pdf.js **desenha** cada página num canvas → OCR |
| `.png` / `.jpg` / `.webp` | `createImageBitmap` → canvas → OCR |

O teste "é imagem?" é simples: nenhuma página com linhas de texto. Não há PDF "meio texto meio imagem" nos bancos atuais.

## 1.2 PDF com texto (`texto-pdf.js`)

- pdf.js **4.10.38, build legacy**, copiado para `js/vendor/pdfjs/` (sem CDN, sem servidor). `isEvalSupported: false`.
- Cada item do `getTextContent()` vira `{ x, xf, y, t }` arredondado a 0,1 ponto.
- **Agrupamento em linhas**: itens com `y` a até **2 pontos** de diferença são da mesma linha; depois ordena por `x`.
- No PDF o `y` **cresce para cima** (origem no pé da página). Por isso as linhas são ordenadas por `y` decrescente,
  e "abaixo do cabeçalho" é `y < cabecalho.y`.
- O pdf.js é carregado só quando aparece o primeiro PDF (quem sobe só CSV nem baixa).
- **O pdf.js consome o buffer** que recebe. `ler-arquivo.js` passa uma cópia (`bytes.slice()`) para a extração
  de texto e guarda o original para o OCR, caso o PDF seja imagem. Sem a cópia, o OCR receberia um buffer já consumido.
- No Node (testes) o pdf.js reclama de canvas; `testes/carregar-extratos.mjs` silencia esses avisos — são irrelevantes para texto.

## 1.3 Imagem → OCR (`ocr.js`)

Usado hoje só para a **fatura aberta do Bradesco** (o app entrega um print embrulhado em PDF, ou o print da tela).

1. **Desenhar**: página do PDF via `pagina.render` (fundo branco) ou o bitmap do PNG/JPG.
2. **Ampliar** até ~**1900 px** de largura (no máximo 3×). Abaixo disso o Tesseract erra dígitos; acima só fica lento.
3. **Tratar os pixels** (`tratarPixels`): tons de cinza (considerando transparência como branco) e contraste
   `(cinza − 60) × 255 / 150`. Escurece o texto azul/cinza-claro dos valores, que era o que mais saía errado.
4. **Página em branco** (< 0,1% de pixels escuros) é pulada — o print do app às vezes termina com página vazia.
5. **Tesseract.js 5.1.1** (WebAssembly) com o modelo `por`, de `js/vendor/tesseract/`. Carregado na primeira
   imagem (~5 MB, depois fica no cache). Leva ~2 s por fatura.
6. **Modo de página**: primeiro `psm 6` (bloco uniforme, o melhor para a tabela da fatura); se a conferência do leitor
   não fechar, roda de novo com `psm 4` (colunas) e fica com a leitura que fechar (`tentarOcr`).
7. **Coordenadas normalizadas** (`linhasDoOcr`): `x` e `y` em **milésimos da largura** da imagem. Assim o leitor não
   depende da resolução do print (um print de 945 px e um de 1890 px dão as mesmas posições).
   No OCR o `y` **cresce para baixo** (ao contrário do PDF). Cada palavra guarda também `conf` (confiança).

### CSP e OCR
A página tem CSP restrita. Dois detalhes fazem o OCR funcionar sem afrouxar a CSP:
- `workerBlobURL: false` → o worker do Tesseract é um arquivo do próprio site, não um `blob:`.
- `createImageBitmap(arquivo)` lê o PNG/JPG sem criar URL `blob:`.

## 1.4 Depois do texto: `lerExtrato` (`leitores/index.js`)

Monta o `textoPlano`, pergunta a cada leitor (em ordem) se `aceita`, e o primeiro que aceitar lê.
A **ordem importa**: a fatura fechada vem antes da conta do Bradesco, e o leitor OCR só aceita `tipo === "ocr"`.
Se ninguém aceitar, `explicarNaoSuportado` dá uma mensagem útil (Caixa, Nubank PDF, BB PDF, CDB, habitação…)
em vez de "formato desconhecido".
