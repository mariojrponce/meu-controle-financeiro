# 3. Armadilhas e casos difíceis

Cada item: o problema, como aparece e o que o código faz.

## 3.1 Números e datas

| Armadilha | Exemplo | Tratamento |
|-----------|---------|------------|
| Cada banco escreve o sinal de um jeito | `-66,98`, `1.500,00-` (Santander), `-R$ 34,34` (Pluxee), `500,00 -` (fatura) | `numeroBR` aceita todos; valor do movimento sempre **positivo**, sentido no `tipo` |
| Número sem centavos ou com ponto decimal | `150.50` | **não** é lido como valor (`numeroBR` exige vírgula e 2 casas): números de documento e horas não viram valor por engano |
| Data sem ano | `15/05` numa fatura de dezembro | mês > mês de referência ⇒ ano anterior; referência = vencimento, emissão ou "Resumo" |
| Data por extenso | `12 novembro 2026` (Pluxee) | `numeroDoMes` aceita nome completo e abreviado, com ou sem acento/ponto |
| Duas compras iguais no mesmo dia | mesmo valor, mesmo lugar | `numerarIdsRepetidos` acrescenta `#2`, `#3` ao `id_externo` |

## 3.2 PDF com texto

| Armadilha | Tratamento |
|-----------|------------|
| Texto puro não diz se o número é crédito ou débito | ler a posição (`x`/`xf`) e casar com o cabeçalho |
| Coluna alinhada à direita: números de tamanhos diferentes começam em `x` diferentes | comparar pela **borda direita** (`xf`) |
| Pedaços da mesma linha com `y` ligeiramente diferente | tolerância de 2 pontos ao agrupar |
| Painel lateral com números (limites, taxas, CET) na fatura | cortar tudo à direita de `x = 355` |
| Lançamento quebrado em 2–4 linhas (Bradesco conta) | histórico pendente + complemento do anterior + `DES:`/`REM:` |
| Cabeçalho repetido em cada página, em posição diferente | achar o cabeçalho **por página** |
| Rótulo e valor em linhas separadas (Pluxee saldo, comprovante Santander) | procurar o valor nas próximas 1–3 linhas, depois do rótulo certo |
| Rótulo repetido (`Instituição` do pagador e do recebedor) | procurar a partir da seção (`Dados do pagador`) |
| pdf.js "consome" o `ArrayBuffer` | passar `bytes.slice()` e guardar o original para o OCR |

## 3.3 OCR

| Armadilha | Como aparece | Tratamento |
|-----------|-------------|------------|
| Valor em azul/cinza claro | dígito lido errado | tons de cinza + contraste antes do OCR |
| Print pequeno | conta não fecha | ampliar até ~1900 px (máx. 3×); abaixo de ~700 px de largura não resolve → a tela avisa e sugere o PDF do app |
| Ponto de milhar lido como espaço | `2 899,82` | `valorDoFim` aceita espaço ou ponto no milhar |
| `R$` grudado ou lido como `RS` | `R$36,80`, `RS 36,80` | regex aceita `R$`, `R $`, `RS` |
| Máscara do cartão | `XXXX` lido como `KKKK` | aceita `X`, `K` e `.` na máscara |
| Bordas da tabela viram texto | `|`, `—`, `—MCDONALDS` | `limparHistorico` remove pedaços só de pontuação e traço grudado no começo |
| Pontuação grudada na data | `11/11.`, `11/11—` | regex da data tolera pontuação no fim |
| OCR perde o valor da linha | sobraria o `R$ 0,00` da cotação | o valor **tem de estar na coluna R$**; senão a linha vai para "não leu direito" |
| Leitura errada de um dígito | tudo parece certo | conferência saldo anterior + compras = "Total para"; se falhar, 2ª leitura com `psm 4` |
| Página em branco no fim do PDF | OCR devolve lixo ou nada | página com < 0,1% de pixels escuros é pulada |
| Linha repetida na quebra de página (dez/2026) | última compra da pág. 1 reaparece no topo da pág. 2 | só descarta se: páginas diferentes, mesma data, valor e nome **e** o total fecha sem ela e não fecha com ela |
| Mesma fatura em PDF e print no mesmo lote | compras em dobro | o lote reconhece o mesmo movimento e lança uma vez |
| Print "Fechado" em vez de "Em Aberto" (dez/2026) | arquivo recusado | aceita os dois e avisa que o PDF fechado é mais confiável |

## 3.4 Arquivos e ambiente

| Armadilha | Tratamento |
|-----------|------------|
| Nome do arquivo engana (UUID, nome genérico) | reconhecer só pelo conteúdo |
| PDF de fatura aberta passa de 25 MB (dez/2026: 29,4 MB) | limite de PDF/imagem subiu para 100 MB em 06/12/2026 (CSV segue 25 MB) |
| CSV em Latin-1 (BB) | `decodificarTexto` tenta UTF-8 estrito e cai para Windows-1252 |
| CSP da página bloquearia worker em `blob:` | `workerBlobURL: false` e `createImageBitmap` |
| OCR não roda no Node | testar o leitor OCR com linhas montadas à mão (testes) e o OCR de verdade em `testes/leitores.html` |

## 3.5 Casos de negócio que parecem erro de leitura

- **Parcela com data de meses atrás** na fatura: é a data da primeira compra; a parcela vem no histórico (`06/10`).
- **`SALDO ANTERIOR` com data do mês passado** na fatura aberta: é o vencimento anterior, não uma compra.
- **Pagamento da fatura** aparece como crédito: é ignorado (senão a compra contaria duas vezes).
- **PIX recebido de você mesmo** vindo do Santander: é salário, não transferência — por isso o extrato/comprovante do Santander.
