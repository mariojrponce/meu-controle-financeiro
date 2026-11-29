// editor-transacao.js
// Modal de edição de um lançamento já salvo — usado tanto no Extrato quanto
// na tela de Lançar (lista de últimos lançamentos).
import { ligarCampoDataInteligente, normalizarDataDigitada, brParaISO, isoParaBR, formatarReais } from "./utils.js";
import { criarComboboxTexto } from "./combobox.js";
import { mostrarToast, ligarFechamentoPorFundo, criarElemento, confirmarAcao, icone } from "./ui.js";
import { normalizarNomeBanco } from "./dados-comuns.js";

// Retorna uma Promise: resolve com os dados editados, ou null se cancelado.
// O mesmo formulário também é usado para CRIAR um lançamento novo (ex: botão
// "+" do Extrato): basta passar um objeto parcial em `transacao` (com os
// campos já conhecidos) e personalizar `titulo`/`textoSalvar`.
//
// `contextoInvestimento: true` liga o modo usado pela tela de Investimentos:
// troca os campos Movimentação/Classificação (que lá são sempre fixos,
// Externo/INVESTIMENTO) por Investimento + Dono da carteira, e relabela o
// Tipo pra Aporte/Resgate. Nesse modo também aparece o campo opcional "Onde
// está aplicado" (`banco_investimento`): o Banco continua sendo a conta de
// onde o dinheiro saiu (pro saldo do Extrato/Dashboard bater), e esse campo
// diz onde ele de fato está investido (ex: saiu do BRADESCO, está no
// MERCADO BITCOIN).
//
// `aoCopiar(dados)`: se passado, aparece o botão "Copiar" à esquerda. Ele cria
// um lançamento NOVO com o que está no formulário (o original fica como
// estava). Antes, compara o formulário com o que ele tinha ao abrir: sem
// mudança, pergunta se quer mesmo duplicar; com mudança, lista o que mudou.
// `aoCopiar` deve gravar e devolver true (fecha o modal) ou false (falhou,
// o modal continua aberto para tentar de novo).
export function abrirEditorTransacao(transacao, {
  bancosSugeridos = [],
  classificacoesSugeridas = [],
  investimentosSugeridos = [],
  donosSugeridos = [],
  aplicadosSugeridos = [],
  titulo = "Editar lançamento",
  textoSalvar = "Salvar alterações",
  contextoInvestimento = false,
  aoCopiar = null
} = {}) {
  return new Promise((resolve) => {
    const fundo = document.createElement("div");
    fundo.className = "modal-fundo";

    const caixa = document.createElement("div");
    caixa.className = "modal-caixa modal-caixa-editor";
    // Monta o formulário elemento por elemento (sem innerHTML).
    const dica = (texto) => criarElemento("span", { classe: "dica-inline", texto });
    const campo = (idControle, rotulo, controle, { inteiro = false, textoDica = "" } = {}) => criarElemento("div", { classe: inteiro ? "campo campo-inteiro" : "campo" },
      criarElemento("label", { for: idControle }, rotulo, textoDica ? [" ", dica(textoDica)] : null),
      controle);
    const entradaTexto = (id, atributos = {}) => criarElemento("input", { type: "text", id, ...atributos });
    const selecao = (id, opcoes) => criarElemento("select", { id }, opcoes.map(([valor, texto]) => criarElemento("option", { value: valor, texto })));

    caixa.append(
      criarElemento("h3", { texto: titulo }),
      criarElemento("form", { id: "form-editor-transacao" },
        criarElemento("div", { classe: "grade-campos" },
          campo("editor-valor", "Valor (R$)", criarElemento("input", { type: "number", id: "editor-valor", step: "0.01", min: "0.01", required: true, inputmode: "decimal" })),
          campo("editor-data", "Data", entradaTexto("editor-data", { required: true, placeholder: "dd/mm/aaaa", inputmode: "numeric" })),
          campo("editor-descricao", "Descrição", entradaTexto("editor-descricao", { required: true, maxlength: 120 }), { inteiro: true }),
          campo("editor-saida", "Detalhe", entradaTexto("editor-saida", { maxlength: 120 }), { inteiro: true, textoDica: "(onde gastou / de onde recebeu)" }),
          campo("editor-banco", "Banco", entradaTexto("editor-banco", { required: true, maxlength: 60 }),
            { inteiro: contextoInvestimento, textoDica: contextoInvestimento ? "(conta de onde saiu / para onde voltou)" : "" }),
          contextoInvestimento ? [
            campo("editor-aplicado", "Onde está aplicado", entradaTexto("editor-aplicado", { maxlength: 60, placeholder: "Ex.: Bradesco, Mercado Bitcoin" }),
              { inteiro: true, textoDica: "(opcional; vazio = descobre pelo Detalhe)" }),
            campo("editor-investimento", "Investimento", entradaTexto("editor-investimento", { required: true, maxlength: 60, placeholder: "Ex.: CDB Bradesco" })),
            campo("editor-dono", "Dono da carteira", entradaTexto("editor-dono", { required: true, maxlength: 60, placeholder: "Ex.: Eu, Mayara" }))
          ] : null,
          campo("editor-tipo", "Tipo", selecao("editor-tipo", contextoInvestimento
            ? [["SAIDA", "Aporte (dinheiro indo para o investimento)"], ["ENTRADA", "Resgate (dinheiro voltando para a conta)"]]
            : [["SAIDA", "Saída"], ["ENTRADA", "Entrada"]]), { inteiro: contextoInvestimento }),
          contextoInvestimento ? null : [
            campo("editor-tipo-mov", "Movimentação", selecao("editor-tipo-mov", [["EXTERNO", "Externo (real)"], ["INTERNO", "Interno (entre contas)"]])),
            campo("editor-classificacao", "Classificação", entradaTexto("editor-classificacao", { required: true, maxlength: 60 }))
          ]
        ),
        criarElemento("div", { classe: "modal-acoes", style: "margin-top: var(--e-6);" },
          aoCopiar ? criarElemento("button", {
            type: "button", id: "editor-copiar", classe: "botao botao-secundario", style: "margin-right: auto;",
            title: "Criar um lançamento novo com estes dados"
          }, icone("copiar"), " Copiar") : null,
          criarElemento("button", { type: "button", id: "editor-cancelar", classe: "botao botao-secundario", texto: "Cancelar" }),
          criarElemento("button", { type: "submit", classe: "botao botao-primario", texto: textoSalvar })
        )
      )
    );
    fundo.appendChild(caixa);
    document.body.appendChild(fundo);
    requestAnimationFrame(() => fundo.classList.add("aberto"));

    const campoValor = caixa.querySelector("#editor-valor");
    const campoData = caixa.querySelector("#editor-data");
    const campoDescricao = caixa.querySelector("#editor-descricao");
    const campoSaida = caixa.querySelector("#editor-saida");
    const campoBanco = caixa.querySelector("#editor-banco");
    const campoInvestimento = caixa.querySelector("#editor-investimento");
    const campoDono = caixa.querySelector("#editor-dono");
    const campoAplicado = caixa.querySelector("#editor-aplicado");
    const campoTipo = caixa.querySelector("#editor-tipo");
    const campoTipoMov = caixa.querySelector("#editor-tipo-mov");
    const campoClassificacao = caixa.querySelector("#editor-classificacao");

    campoValor.value = transacao.valor ?? "";
    campoData.value = isoParaBR(transacao.data);
    campoDescricao.value = transacao.descricao ?? "";
    campoSaida.value = transacao.saida ?? "";
    campoBanco.value = transacao.banco ?? "";
    if (campoInvestimento) campoInvestimento.value = transacao.investimento ?? "";
    if (campoDono) campoDono.value = transacao.dono_carteira ?? "";
    if (campoAplicado) campoAplicado.value = transacao.banco_investimento ?? "";
    campoTipo.value = transacao.tipo ?? "SAIDA";
    if (campoTipoMov) campoTipoMov.value = transacao.tipo_mov ?? "EXTERNO";
    if (campoClassificacao) campoClassificacao.value = transacao.classificacao_saida ?? "";

    ligarCampoDataInteligente(campoData);
    criarComboboxTexto(campoBanco, bancosSugeridos);
    if (campoClassificacao) criarComboboxTexto(campoClassificacao, classificacoesSugeridas);
    if (campoInvestimento) criarComboboxTexto(campoInvestimento, investimentosSugeridos);
    if (campoDono) criarComboboxTexto(campoDono, donosSugeridos);
    if (campoAplicado) criarComboboxTexto(campoAplicado, aplicadosSugeridos);

    function finalizar(resultado) {
      fundo.classList.remove("aberto");
      setTimeout(() => fundo.remove(), 150);
      resolve(resultado);
    }

    caixa.querySelector("#editor-cancelar").addEventListener("click", () => finalizar(null));
    ligarFechamentoPorFundo(fundo, () => finalizar(null));

    // Lê o formulário já normalizado (maiúsculas, data ISO), sem validar.
    function lerCampos() {
      const dataNormalizada = normalizarDataDigitada(campoData.value);
      const dados = {
        valor: parseFloat(campoValor.value),
        data: dataNormalizada ? brParaISO(dataNormalizada) : null,
        descricao: campoDescricao.value.trim().toUpperCase(),
        saida: campoSaida.value.trim().toUpperCase(),
        banco: normalizarNomeBanco(campoBanco.value.trim().toUpperCase()),
        tipo: campoTipo.value,
        tipo_mov: campoTipoMov ? campoTipoMov.value : "EXTERNO",
        classificacao_saida: campoClassificacao ? campoClassificacao.value.trim().toUpperCase() : "INVESTIMENTO"
      };
      if (campoInvestimento) dados.investimento = campoInvestimento.value.trim().toUpperCase();
      if (campoDono) dados.dono_carteira = campoDono.value.trim().toUpperCase();
      if (campoAplicado) dados.banco_investimento = normalizarNomeBanco(campoAplicado.value.trim().toUpperCase());
      return dados;
    }

    // Mostra o erro e devolve false se faltar algo obrigatório.
    function validar(dados) {
      if (!dados.valor || dados.valor <= 0 || !dados.descricao || !dados.banco || (campoClassificacao && !dados.classificacao_saida)
        || (contextoInvestimento && (!dados.investimento || !dados.dono_carteira))) {
        mostrarToast("Preencha todos os campos obrigatórios.", "erro");
        return false;
      }
      if (!dados.data) {
        campoData.classList.add("campo-invalido");
        mostrarToast("Data inválida. Use dd/mm/aaaa.", "erro");
        return false;
      }
      return true;
    }

    // "Antes": o formulário como abriu, para o botão Copiar saber o que mudou.
    const dadosIniciais = lerCampos();

    caixa.querySelector("#form-editor-transacao").addEventListener("submit", (evento) => {
      evento.preventDefault();
      const dadosEditados = lerCampos();
      if (!validar(dadosEditados)) return;
      finalizar(dadosEditados);
    });

    const botaoCopiar = caixa.querySelector("#editor-copiar");
    if (botaoCopiar) botaoCopiar.addEventListener("click", async () => {
      const dados = lerCampos();
      if (!validar(dados)) return;

      const textoOpcao = (select, valor) => [...(select?.options ?? [])].find((o) => o.value === valor)?.textContent ?? valor;
      const mostrar = (texto) => texto || "(vazio)";
      const campos = [
        ["valor", "Valor", (v) => (Number.isFinite(v) ? formatarReais(v) : "(vazio)")],
        ["data", "Data", (v) => (v ? isoParaBR(v) : "(vazio)")],
        ["descricao", "Descrição", mostrar],
        ["saida", "Detalhe", mostrar],
        ["banco", "Banco", mostrar],
        ["banco_investimento", "Onde está aplicado", mostrar],
        ["investimento", "Investimento", mostrar],
        ["dono_carteira", "Dono da carteira", mostrar],
        ["tipo", "Tipo", (v) => textoOpcao(campoTipo, v)],
        ["tipo_mov", "Movimentação", (v) => textoOpcao(campoTipoMov, v)],
        ["classificacao_saida", "Classificação", mostrar]
      ];
      const mudancas = campos
        .filter(([chave]) => chave in dados && dados[chave] !== dadosIniciais[chave])
        .map(([chave, rotulo, formatar]) => `• ${rotulo}: ${formatar(dadosIniciais[chave])} → ${formatar(dados[chave])}`);

      const confirmou = await confirmarAcao(mudancas.length === 0
        ? {
          titulo: "Duplicar lançamento?",
          mensagem: `Nada foi alterado: vai ficar um lançamento igual a este (${formatarReais(dados.valor)} em ${isoParaBR(dados.data)}). Deseja mesmo criar uma duplicata?`,
          textoConfirmar: "Criar duplicata"
        }
        : {
          titulo: "Salvar como novo lançamento?",
          mensagem: `${mudancas.length === 1 ? "Este item mudou" : "Estes itens mudaram"} em relação ao original:\n${mudancas.join("\n")}\n\nO original continua como está. Deseja salvar esta nova movimentação?`,
          textoConfirmar: "Salvar novo",
          classeConfirmar: "botao-primario"
        });
      if (!confirmou) return;

      botaoCopiar.disabled = true;
      try {
        if (await aoCopiar(dados)) finalizar(null);
      } finally {
        botaoCopiar.disabled = false;
      }
    });
  });
}
