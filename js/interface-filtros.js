"use strict";
// Liga os controles da tela às buscas e filtros.
$("ativos").onclick = evento => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  const campo = botao.dataset.remover;
  if (campo === "todos" || campo === "busca") $("busca").value = "";
  if (campo === "todos") filtros = {};
  else delete filtros[campo];
  aplicar();
};
$("filtrar").onclick = () => {
  campos.forEach(c => $(c).value = filtros[c] || "");
  $("filtros").showModal();
};
$("formFiltros").onsubmit = evento => {
  evento.preventDefault();
  campos.forEach(c => filtros[c] = $(c).value);
  $("filtros").close();
  aplicar();
};
$("formFiltros").onreset = () => {
  filtros = {};
  $("filtros").close();
  aplicar();
};
$("repeticoes").onclick = () => alternarFiltro("tipo", "repetida");
$("busca").oninput = aplicar;
$("top").onchange = () => resumo();
$("atualizar").onclick = carregar;

