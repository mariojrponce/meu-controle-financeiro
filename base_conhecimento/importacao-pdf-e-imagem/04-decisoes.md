# 4. Decisões tomadas

| # | Decisão | Por quê | Alternativa descartada |
|---|---------|---------|------------------------|
| 1 | Tudo roda **no navegador**: pdf.js e Tesseract copiados para `js/vendor/` | extrato é dado pessoal: não sai do computador; o site é estático (GitHub Pages), sem servidor | API de OCR/IA na nuvem; CDN (quebraria a CSP e depende de terceiro) |
| 2 | **Sem IA** para ler extratos: um leitor com regras por banco | resultado previsível e conferível ao centavo; erro aparece na conferência | modelo de linguagem lendo o PDF |
| 3 | Ler **texto com posição**, não só o texto | crédito/débito/saldo só se distinguem pela coluna | regex no texto puro |
| 4 | **Toda leitura é conferida** pelos números do próprio banco | detecta dígito errado do OCR e mudança de layout antes de gravar | confiar na leitura |
| 5 | OCR **só** para a fatura aberta do Bradesco | é o único caso que vale o esforço (sem alternativa em texto até a fatura fechar) | OCR genérico para qualquer imagem |
| 6 | Caixa (PDF imagem) **continua manual** | poucos lançamentos; decisão do Mario | OCR do extrato da Caixa |
| 7 | Nubank e BB por **CSV**, PDF recusado com explicação | CSV tem id único (Nubank) e é mais estável que o layout do PDF | manter dois leitores por banco |
| 8 | OCR com `psm 6` e, se não fechar, `psm 4` | `psm 6` é o modo indicado para tabela; `psm 4` é uma segunda chance quando a conta não fecha | uma só tentativa |
| 9 | Coordenadas do OCR em **milésimos da largura** | o mesmo leitor serve para print de qualquer resolução | pixels absolutos |
| 10 | Compras da fatura aberta no **vencimento seguinte**; saldo anterior não vira lançamento | é como o sistema já lançava o cartão; o saldo anterior já entrou pela fatura fechada | lançar na data da compra |
| 11 | Fatura aberta pode ser importada **várias vezes** | `id_externo` estável; a fechada depois reconhece o que já entrou | importar só uma vez por mês |
| 12 | Linha repetida na quebra de página só é descartada se **o total confirmar** | compras iguais no mesmo dia existem | descartar sempre que repetir |
| 13 | Ao mudar o layout, **aceitar o antigo e o novo** | arquivos antigos continuam importáveis e os testes antigos continuam valendo | trocar o texto antigo pelo novo |
| 14 | Arquivo não suportado recebe **explicação do porquê** e do que fazer | o usuário sabe se é erro ou decisão | "formato desconhecido" |
| 15 | Limite de **100 MB** por PDF/imagem e **25 MB** por CSV (10 MB planilha) | o arquivo é lido inteiro na memória do navegador, então precisa de teto; o PDF da fatura aberta é um print sem compressão e passou de 25 MB em dez/2026 | sem limite; 25 MB para tudo (recusava a fatura aberta) |
| 16 | Extratos reais em `modelo-extratos/` (**gitignored**), testes acham por pasta + pedaço do nome | o repositório é público e publica o site | copiar extratos para `testes/` |
| 17 | Santander é **só referência** (não vira banco) | conta-salário de passagem, saldo sempre 0 | lançar e transferir no mesmo dia |

## Pendências abertas

- Rendimento mensal do Nubank só no PDF: continua manual.
- A fatura aberta não projeta parcelas futuras (só a fechada).
