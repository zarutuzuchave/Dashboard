"use strict";
const salvar = (chave, valor) => {
  try { localStorage.setItem("mnm-" + chave, valor); }
  catch { avisar("O navegador não permitiu salvar suas preferências."); }
};

const detalhes = (titulo, texto, pares, nota) => {
  $("nomeDetalhe").textContent = titulo;
  const informacoes = pares.map(([nome, valor]) => `<dt>${nome}</dt><dd>${escapar(valor || "—")}</dd>`).join("");
  $("conteudo").innerHTML = `<p><strong>${escapar(texto)}</strong></p><dl>${informacoes}</dl><p>${escapar(nota)}</p>`;
  $("detalhes").showModal();
};

// Conecta a tabela aos favoritos, à cópia e aos detalhes.
$("fonte").onclick = () => detalhes("Fonte de dados", $("nomeArquivo").textContent, [
  ["Aba", planilha], ["Cadastros", numero(base.length)],
  ["Última leitura", atualizado.toLocaleString("pt-BR")]
], "O painel lê a planilha local sem alterá-la. Após salvar no Excel, clique em Atualizar. O grupo usa a primeira palavra do produto. Descrições repetidas são nomes iguais em duas ou mais linhas da base, contados uma vez, sem diferenciar maiúsculas e minúsculas.");

$("linhas").onclick = async evento => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  const item = resultado[botao.closest("tr").dataset.indice];
  if (botao.matches(".favorito")) {
    if (favoritos.has(item.chave)) favoritos.delete(item.chave);
    else favoritos.add(item.chave);
    salvar("favoritos", JSON.stringify([...favoritos]));
    contarFavoritos();
    if (aba === "favoritos") {
      resultado = resultado.filter(p => favoritos.has(p.chave));
    }
    tabela();
  } else if (botao.matches(".codigo")) {
    try {
      await navigator.clipboard.writeText(item.codigo);
      avisar(item.codigo + " copiado.");
    } catch { window.prompt("Copie o código com Ctrl+C", item.codigo); }
  } else if (botao.matches(".etiqueta")) {
    alternarFiltro("grupo", item.grupo);
  } else {
    const iguais = base.filter(p => p.produto.toUpperCase() === item.produto.toUpperCase() && p.linha !== item.linha);
    const nota = item.repetida ? "Outros códigos com a mesma descrição — " + iguais.map(p => p.codigo || "linha " + p.linha).join(", ")
      : item.produto ? "Esta descrição aparece uma vez na planilha." : "Descrição ausente na planilha.";
    detalhes("Detalhes do produto", item.produto, [
      ["Código", item.codigo], ["Grupo", rotulo(item.grupo)], ["Depósito", item.deposito],
      ["Linha no Excel", String(item.linha)]
    ], nota);
  }
};

