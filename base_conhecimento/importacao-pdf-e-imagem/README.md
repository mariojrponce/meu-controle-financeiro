# Aprendizados — leitura de extratos em PDF e imagem

> O que aprendemos fazendo o sistema ler sozinho os extratos dos bancos (v1.8.0 e v1.9.0, 14/11/2026)
> e ajustando os leitores quando os bancos mudaram o arquivo (04/12/2026).
> Levantado do código de `js/extratos/`, dos testes em `testes/` e do histórico do git, em 05/12/2026.
> O **funcionamento** da tela Importar (regras, comparação, gravação) está em
> [09-importar-e-exportar.md](../09-importar-e-exportar.md). Aqui fica o **porquê** e o **como não errar de novo**.

## Índice

| # | Arquivo | Assunto |
|---|---------|---------|
| 1 | [01-do-arquivo-ao-texto.md](01-do-arquivo-ao-texto.md) | Como um PDF ou imagem vira linhas com posição: pdf.js, OCR, coordenadas |
| 2 | [02-formatos-por-emissor.md](02-formatos-por-emissor.md) | Como é o arquivo de cada banco, como é reconhecido, o que confere e o que já mudou |
| 3 | [03-armadilhas-e-casos-dificeis.md](03-armadilhas-e-casos-dificeis.md) | Erros que já aconteceram (ou quase) e como o código lida com cada um |
| 4 | [04-decisoes.md](04-decisoes.md) | Decisões tomadas e o motivo de cada uma |
| 5 | [05-quando-o-banco-mudar-o-arquivo.md](05-quando-o-banco-mudar-o-arquivo.md) | Passo a passo para diagnosticar e ajustar um leitor, e como testar |

## As 10 lições principais

1. **Posição vale mais que texto.** No PDF o mesmo número pode ser crédito, débito ou saldo; só o `x` da coluna diz qual. Por isso o texto do PDF é lido com a posição de cada pedaço.
2. **Todo leitor confere a si mesmo** com os números do próprio banco (totais, saldo linha a linha, "Total para"). É a conferência que denuncia um dígito errado do OCR ou um layout que mudou.
3. **Âncora pelo cabeçalho, não por coordenada fixa.** Procure "Crédito", "Débito", "R$" no cabeçalho e use a borda dela; número fixo só como plano B.
4. **Números alinhados à direita se comparam pela borda direita (`xf`)**, não pelo começo.
5. **Datas sem ano** (`dd/mm`) precisam de regra de ano: mês maior que o mês de referência = ano anterior.
6. **OCR precisa de imagem grande e com contraste**: ~1900 px de largura e o azul-claro dos valores escurecido. Print pequeno (≲ 700 px) erra dígito.
7. **OCR inventa e perde coisas**: lixo de borda (`|`, `—`), `XXXX` lido como `KKKK`, `R$` lido como `RS`, ponto de milhar virando espaço. Cada um tem tratamento.
8. **Só descarte uma linha "duplicada" se a conta fechar sem ela.** Duas compras iguais no mesmo dia existem de verdade.
9. **Os bancos mudam o arquivo sem avisar** (Pluxee e Bradesco mudaram em dez/2026). Aceite as duas formas do rótulo e deixe um teste com o arquivo novo.
10. **Dados reais nunca vão para o git**: extratos ficam em `modelo-extratos/` (ignorado), os testes acham o arquivo por pasta + pedaço do nome, e a documentação usa exemplos inventados.

## Onde está cada coisa

| Arquivo | Papel |
|---------|-------|
| `js/extratos/ler-arquivo.js` | Decide o caminho: CSV, PDF com texto, PDF imagem → OCR, PNG/JPG → OCR |
| `js/extratos/texto-pdf.js` | pdf.js → linhas `{ y, partes: [{ x, xf, t }] }` |
| `js/extratos/ocr.js` | Desenha/trata a imagem e roda o Tesseract → linhas no mesmo formato |
| `js/extratos/comum.js` | Números BR, datas, CSV, `novoMovimento`, `conferencia` |
| `js/extratos/leitores/index.js` | Reconhece o banco (`aceita`) e explica o que não é lido |
| `js/extratos/leitores/*.js` | Um leitor por banco/formato |
| `testes/extratos.test.mjs` | Testes com dados inventados e, se existirem, com os extratos reais |
| `testes/leitores.html` | Mostra o que cada leitor entende de um arquivo (único jeito de testar o OCR) |
