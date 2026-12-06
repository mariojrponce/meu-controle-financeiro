# 2. Formatos por emissor

Exemplos com **dados inventados**. Os arquivos reais ficam em `modelo-extratos/<banco>/` (fora do git).

## Resumo

| Emissor | Arquivo | Como chega | Reconhecido por | Conferência |
|---------|---------|-----------|-----------------|-------------|
| Bradesco conta | PDF "Bradesco Celular" | texto | `Bradesco` + `Extrato de:` + `Histórico` + `Débito (R$)` | totais crédito/débito, saldo final e **saldo linha a linha** |
| Bradesco cartão fechado | PDF "Fatura Mensal" | texto | `Fatura Mensal` + `Histórico de Lançamentos` | compras − créditos = total; parcelas futuras = "Total para as próximas faturas" |
| Bradesco cartão aberto | PDF do app (é imagem) ou print PNG/JPG | **OCR** | `Situação do Extrato: Em Aberto` **ou** `Fechado` + (`SALDO ANTERIOR` ou `Total para`) | saldo anterior + compras − créditos = "Total para" |
| Pluxee | PDF do app | texto | `Pluxee` + linha `Saldo total` **ou** `Saldo disponível` | só o saldo (não há totais) |
| Santander extrato | PDF "Extrato Consolidado Inteligente" | texto | esse título | totais de crédito/débito |
| Santander comprovante | PDF do PIX | texto | `Comprovante do Pix` + `SANTANDER` + `Dados do pagador` | — |
| Nubank | **CSV** (PDF recusado) | texto | cabeçalho `Data,Valor,Identificador,Descrição` | — |
| Banco do Brasil | **CSV** Latin-1 (PDF recusado) | texto | cabeçalho com `Lançamento` e `Tipo Lançamento` | saldo anterior + movimentos = saldo final |
| Caixa | PDF imagem | — | recusado com explicação | lançada à mão |

> **Nome de arquivo não identifica o banco.** Os PDFs de conta do Bradesco baixados pelo app às vezes vêm com nome
> de UUID (ex.: `943d113c-....pdf`) e já foram confundidos com Santander. O leitor decide pelo conteúdo.

---

## 2.1 Bradesco — conta corrente (`bradesco-conta-pdf.js`)

```
Data        Histórico              Docto.    Crédito (R$)  Débito (R$)  Saldo (R$)
19/10/2026  RESG/VENCTO CDB        1234567   1.000,00                    2.000,00
            PIX QR CODE DINAMICO                                          ← histórico sozinho numa linha
            7654321                                       50,00        1.950,00  ← valores na linha de baixo
            DES: LOJA EXEMPLO 19/10                                        ← favorecido
```

- **Um lançamento ocupa várias linhas.** Linha com números sem texto → o histórico é a linha de texto logo acima.
  Linhas de texto soltas antes disso são **complemento do lançamento anterior** (ex.: "RECARGA CLARO PRE PAGO").
- **Crédito × débito só pela posição.** As colunas são achadas no cabeçalho de **cada página** e cada número vai
  para a coluna cuja **borda direita** (`xf`) está mais perto — os números são alinhados à direita.
- A data só aparece no primeiro lançamento do dia; os seguintes herdam (`dataAtual`).
- `DES:` = destinatário (enviado), `REM:` = remetente (recebido) → vira a contraparte.
- Linhas acima do cabeçalho (cabeçalho da página) e `Folha …` são ignoradas.
- `SALDO ANTERIOR` não é movimento: é o saldo inicial.
- **Conferência linha a linha**: saldo anterior ± valor = saldo da linha. Aponta exatamente onde a leitura errou.
- Linha `Total` traz os totais de crédito, débito e saldo final.

## 2.2 Bradesco — fatura fechada (`bradesco-fatura-pdf.js`)

```
Data   Histórico de Lançamentos   Cidade      R$      │ painel lateral (x > 355): limites, taxas
06/10  LANCHONETE EXEMPLO         PALMAS      8,00    │
15/05  LOJA ONLINE 06/10          SAO PAULO   100,00  ← parcela 6 de 10, data da 1ª compra
01/10  PAGTO. POR DEB EM C/C                  500,00- ← pagamento da fatura anterior
```

- Há um **painel lateral à direita** (x > 355) com números que não são lançamentos: corta tudo depois dele.
- Faixas de `x`: data ≤ 60, histórico < 200, cidade 200–290, valor > 290.
- **Crédito/estorno termina com `-`** (`500,00-` ou `500,00 -`). Pagamento (`PAGTO`/`PAGAMENTO`) não vira lançamento.
- **Parcela** (`06/10`) pode vir como pedaço separado ou **grudada** no fim do histórico.
- Vencimento: linha depois de `Vencimento`. Total: `Total da fatura em real` (plano B: o R$ ao lado do vencimento).
- Data da compra sem ano: mês maior que o mês do vencimento = ano anterior (compra de dez numa fatura de jan).
- **Parcelas futuras** são projetadas (07/10 … 10/10, mesmo valor, vencimentos seguintes) e conferidas com
  "Total para as próximas faturas".
- Pode haver mais de um cartão (titular e adicional): `Cartão 1234 XXXX XXXX 5678` muda o cartão corrente.

## 2.3 Bradesco — fatura aberta por OCR (`bradesco-fatura-aberta-ocr.js`)

App → Cartão → Extrato → **Em Aberto**. O app só gera imagem (o PDF tem uma figura por página, sem texto).

```
Situação do Extrato: Em Aberto              (depois do fechamento: "Fechado")
NOME - VISA INFINITE                         XXXX.XXXX.XXXX.1234
Data   Histórico     Moeda de origem  US$        Cotação US$  R$
17/11  SALDO ANTERIOR                 USD 0,00   R$ 0,00      R$ 2.000,00   ← fatura fechada, data = vencimento
11/11  Lanchonete                     USD 0,00   R$ 0,00      R$ 36,80
Total para: NOME                                              R$ 2.036,80
```

- Coordenadas em **milésimos da largura**, `y` para baixo. Data em `x ≤ 150`; histórico até a coluna `USD` (ou metade da página).
- **O valor tem de estar na coluna "R$"** (achada no cabeçalho, com folga de 40; plano B `x ≥ 850`). Senão, se o OCR
  perder o valor, o leitor pegaria o `R$ 0,00` da cotação e a compra entraria zerada.
- `SALDO ANTERIOR` **não vira lançamento**: a data dele é o vencimento anterior; as compras vão para o **vencimento
  seguinte** (17/11 → 17/12). Sem essa linha, usa dia 17 do mês seguinte à emissão e avisa.
- Ano das datas: pela data de emissão (`Data: dd/mm/aaaa`), com folga de 1 mês para o saldo anterior.
- Depois que a fatura fecha (até o vencimento) o **mesmo print diz "Fechado"**, mesmo layout. É aceito, com aviso de
  que o PDF da fatura fechada (texto) é mais confiável.
- Print comprido é **fatiado em páginas e a última linha de uma página reaparece no topo da seguinte** (dez/2026).
  Ver [armadilhas §3.3](03-armadilhas-e-casos-dificeis.md#33-ocr).
- Parcela aparece com a data da **primeira** compra (ex.: compra de maio numa fatura de dezembro). Não é erro.
- Reimportar a aberta várias vezes no mês não duplica (`id_externo` com vencimento + data + valor + nome compactado).
  Quando a fatura fechar, o PDF fechado reconhece o que já entrou.
- **Tamanho**: o PDF da fatura aberta é grande porque a imagem vai sem compressão. O de nov/2026 tinha 22 MB; o de
  04/12/2026 tem **29,4 MB** (2 páginas) e passou do antigo limite de 25 MB. Desde 06/12/2026 o limite para PDF e
  imagem é **100 MB** (CSV continua 25 MB). O PDF de 29,4 MB é lido em ~5 s no Chrome.

## 2.4 Pluxee (`pluxee-pdf.js`)

```
Saldo disponível           ← até nov/2026: "Saldo total"
R$ 385,37                  ← valor numa das 3 linhas seguintes
Extrato atualizado em 04/12/2026
12 novembro 2026           ← cabeçalho do dia (mês por extenso)
Supermercado Exemplo   -R$ 34,34
Compra no Alimentação • 13:44
```

- Lista agrupada por dia; cada movimento são **duas linhas**: estabelecimento + valor com sinal, e tipo + hora.
- Valor com sinal na frente e `R$` no meio (`-R$ 34,34`, `+R$ 1.392,53`).
- **Não há totais.** A conferência é o saldo do PDF × saldo do sistema na data "Extrato atualizado em".
- Sem id do banco: o `id_externo` usa data + **hora** + valor + estabelecimento (a hora separa duas compras iguais).
- No sistema o banco se chama **`PLUXE`** (sem o segundo E), como já estava nos lançamentos antigos.
- **Mudança em dez/2026**: o app trocou a carteira "Multibenefícios" pela "Alimentação" e o rótulo `Saldo total`
  virou `Saldo disponível`. O leitor exigia o texto antigo e recusava o arquivo; hoje aceita os dois.

## 2.5 Santander — extrato e comprovante (`santander-pdf.js`, `santander-comprovante-pdf.js`)

- A conta é **conta-salário de passagem** (saldo sempre 0). Os dois arquivos são só **referência** (`somenteReferencia`):
  servem para reconhecer que o PIX recebido no Bradesco é **salário**, não transferência entre contas.
- Extrato: **sinal no fim** (`1.500,00-`). O primeiro `SALDO EM dd/mm` é o saldo inicial, o segundo é o final.
  Movimento × saldo pela borda direita mais próxima (`Movimento (R$)` vs `Saldo (R$)`). A linha seguinte ao
  movimento é complemento (CNPJ do pagador ou nome do favorecido). Mês/ano de referência vêm de `Resumo - mês/aaaa`.
- Comprovante: formato **rótulo numa linha, valor na linha de baixo**. `Instituição` aparece duas vezes, então é
  procurada **depois** de `Dados do recebedor` / `Dados do pagador`. Útil no meio do mês, antes do extrato mensal sair.

## 2.6 Nubank e Banco do Brasil (CSV)

Não são PDF, mas a escolha foi justamente **não ler o PDF deles**:
- **Nubank**: o CSV tem `Identificador` único por transação (reimportar não duplica). O PDF é recusado com explicação.
  O rendimento do mês só aparece no PDF — continua manual.
- **BB**: CSV em Latin-1 com `Saldo Anterior` / `S A L D O` para conferir. O PDF é recusado.
