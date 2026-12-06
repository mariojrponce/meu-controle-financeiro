# 5. Quando o banco mudar o arquivo

Sinais: a tela Importar diz "Não reconheci este arquivo", uma conferência fica vermelha, ou aparecem linhas
"que o OCR não leu direito". Foi assim com a Pluxee e com o print do Bradesco em 04/12/2026.

## 5.1 Diagnosticar

1. Guarde o arquivo novo em `modelo-extratos/<banco>/` (pasta fora do git). **Nunca** em `testes/` ou `docs`.
2. Abra `testes/leitores.html` (servindo a pasta do projeto por HTTP, ex.: `python3 -m http.server`; aberta como arquivo os módulos não carregam) e suba o arquivo. Ela mostra qual leitor
   aceitou, os movimentos, as conferências e os avisos, sem login e sem gravar nada.
3. Se nenhum leitor aceitou: compare o `textoPlano` com o `aceita()` do leitor. Quase sempre é **um rótulo que mudou**
   (`Saldo total` → `Saldo disponível`; `Em Aberto` → `Fechado`).
4. Se aceitou mas a conferência falhou: compare linha a linha. Para PDF, veja `x`/`xf` das partes contra o cabeçalho;
   para OCR, veja se o valor está na coluna R$ e se apareceu linha repetida ou ilegível.

## 5.2 Ajustar

- **Aceite o antigo e o novo** na mesma regex (`/^Saldo (total|dispon[ií]vel)$/i`). Não troque um pelo outro.
- Prefira âncoras pelo **cabeçalho** a coordenadas fixas; se precisar de número fixo, deixe-o como plano B.
- Use `[çc]`, `[óo]`, `[ií]`, `\S*` nas regex: acento e cedilha variam entre PDFs e o OCR troca letras.
- Atualize o comentário de topo do leitor com o exemplo do layout novo (dados inventados) e a data da mudança.
- Se o arquivo não pode ser lido, dê uma mensagem em `explicarNaoSuportado` dizendo o que fazer.
- Registre a mudança em [02-formatos-por-emissor.md](02-formatos-por-emissor.md) e, se for armadilha nova, em
  [03-armadilhas-e-casos-dificeis.md](03-armadilhas-e-casos-dificeis.md).

## 5.3 Testar

```bash
node --test testes/*.test.mjs     # não use "npm test" no Node 22: ele passa a pasta e falha
```

- Testes com **dados inventados** rodam sempre (inclusive o leitor OCR, com linhas montadas à mão).
- Testes com **extratos reais** rodam só se o arquivo existir em `modelo-extratos/` (senão são pulados com o motivo).
  Para um layout novo, crie um teste com `skip` quando o arquivo não existir, como o da Pluxee de dez/2026.
- Os testes acham o arquivo por **pasta + pedaço do nome** (`lerModelo("pluxe", /12-04\.pdf$/)`), porque os nomes
  reais têm número de conta e o código é público.
- O **OCR de verdade só roda no navegador**. Para testá-lo automaticamente: sirva a pasta e abra
  `testes/leitores.html` com Playwright, subindo o PDF/print.
- Antes de publicar: push na `main` atualiza o site (GitHub Pages) — combine com o Mario antes.

## 5.4 Adicionar um banco novo

1. Crie `js/extratos/leitores/<banco>-<formato>.js` com `{ id, rotulo, banco, aceita(arquivo), ler(arquivo) }`.
2. `ler` devolve `{ banco, periodo, movimentos, saldoFinal, conferencias, avisos }`, com movimentos feitos por
   `novoMovimento` (valor com sinal; vira positivo + `tipo`) e um `idExterno` estável.
3. **Toda leitura precisa de pelo menos uma conferência** com números do próprio banco. Sem total no arquivo,
   use o saldo (como a Pluxee).
4. Registre em `LEITORES` (`leitores/index.js`), atenção à **ordem** se dois leitores puderem aceitar o mesmo texto.
5. Arquivo imagem: o leitor recebe `tipo: "ocr"` com coordenadas em milésimos da largura e `y` para baixo.
