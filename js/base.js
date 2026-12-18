"use strict";

const $ = id => document.getElementById(id);
const numero = n => n.toLocaleString("pt-BR");
const comparar = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" }).compare;
const normalizar = texto => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const rotulo = nome => nome ? nome[0] + nome.slice(1).toLowerCase() : "Sem grupo";
const icone = nome => `<svg aria-hidden="true"><use href="#${nome}"/></svg>`;
const unicos = lista => [...new Set(lista.filter(Boolean))];

// Escapa valores da planilha antes de inseri-los no HTML.
const escapar = texto => {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML.replaceAll('"', "&quot;");
};

// Mantém os dados e filtros compartilhados entre os scripts.
const titulos = { geral: "Painel de produtos", catalogo: "Catálogo de produtos", favoritos: "Favoritos" };
const faixas = ["1 cadastro", "2 a 4", "5 a 9", "10 a 49", "50 ou mais"];
const faixaDe = n => n === 1 ? 0 : n <= 4 ? 1 : n <= 9 ? 2 : n <= 49 ? 3 : 4;
const campos = ["grupo", "deposito", "faixa", "tipo"];
let base = [], resultado = [], favoritos = new Set();
let aba = "geral", planilha = "", atualizado = null;
let pagina = 1, ordem = "codigo", sentido = 1;
let filtros = {};
let timerMensagem;

const avisar = texto => {
  clearTimeout(timerMensagem);
  $("mensagem").textContent = texto;
  $("mensagem").hidden = false;
  timerMensagem = setTimeout(() => $("mensagem").hidden = true, 2600);
};

const opcoes = (id, titulo, valores) => {
  const select = $(id);
  select.replaceChildren(new Option(titulo, ""));
  valores.forEach((valor, i) => select.add(new Option(valor, id === "faixa" ? String(i) : valor)));
};

const contarFavoritos = () => {
  const total = base.filter(p => favoritos.has(p.chave)).length;
  $("nFavoritos").hidden = !total;
  $("nFavoritos").textContent = numero(total);
};

