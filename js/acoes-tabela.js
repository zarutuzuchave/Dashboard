"use strict";
// Ordena a tabela; a exportação inclui todos os resultados filtrados.
const cabecalhos = document.querySelectorAll("[data-coluna]");
const ordenar = () => {
  resultado.sort((a, b) => sentido * (ordem === "linha" ? a.linha - b.linha : comparar(a[ordem], b[ordem])));
  for (const botao of cabecalhos) {
    const ativo = botao.dataset.coluna === ordem;
    botao.querySelector("svg")?.remove();
    botao.insertAdjacentHTML("beforeend", icone(ativo ? "baixo" : "ordenar"));
    if (ativo) botao.parentElement.setAttribute("aria-sort", sentido === 1 ? "ascending" : "descending");
    else botao.parentElement.removeAttribute("aria-sort");
  }
  tabela();
};

for (const botao of cabecalhos) {
  botao.onclick = () => {
    const campo = botao.dataset.coluna;
    sentido = campo === ordem ? -sentido : campo === "linha" ? -1 : 1;
    ordem = campo;
    pagina = 1;
    ordenar();
  };
}

const campoCSV = valor => {
  let texto = String(valor);
  if (/^[=+@-]/.test(texto)) texto = "'" + texto;
  return '"' + texto.replaceAll('"', '""') + '"';
};

$("exportar").onclick = () => {
  const linhas = resultado.map(p => [p.codigo, p.produto, p.grupo, p.deposito, p.linha].map(campoCSV).join(";"));
  const conteudo = "\uFEFFCódigo;Produto;Grupo;Depósito;Linha\r\n" + linhas.join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([conteudo], {type: "text/csv;charset=utf-8"}));
  link.download = "MNM_" + aba + "_" + resultado.length + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

