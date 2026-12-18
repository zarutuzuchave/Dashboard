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
  $("filtrar").setAttribute("aria-expanded", "true");
  $("filtros").showModal();
};
$("formFiltros").onsubmit = evento => {
  evento.preventDefault();
  campos.forEach(c => filtros[c] = $(c).value);
  $("filtrar").setAttribute("aria-expanded", "false");
  $("filtros").close();
  aplicar();
};
$("formFiltros").onreset = () => {
  filtros = {};
  $("filtrar").setAttribute("aria-expanded", "false");
  $("filtros").close();
  aplicar();
};
$("filtros").addEventListener("close", () => {
  $("filtrar").setAttribute("aria-expanded", "false");
});
$("repeticoes").onclick = () => alternarFiltro("tipo", "repetida");
$("busca").oninput = aplicar;
$("top").onchange = () => resumo();
$("atualizar").onclick = carregar;

