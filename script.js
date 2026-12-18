"use strict";

const $ = id => document.getElementById(id);
const numero = n => n.toLocaleString("pt-BR");
const comparar = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" }).compare;
const normalizar = texto => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const rotulo = nome => nome ? nome[0] + nome.slice(1).toLowerCase() : "Sem grupo";
const icone = nome => `<svg aria-hidden="true"><use href="#${nome}"/></svg>`;
const unicos = lista => [...new Set(lista.filter(Boolean))];

// Os dados da planilha são sempre mostrados como texto, nunca como HTML.
function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML.replaceAll('"', "&quot;");
}

const titulos = { geral: "Painel de produtos", catalogo: "Catálogo de produtos", favoritos: "Favoritos" };
const faixas = ["1 cadastro", "2 a 4", "5 a 9", "10 a 49", "50 ou mais"];
const faixaDe = n => n === 1 ? 0 : n <= 4 ? 1 : n <= 9 ? 2 : n <= 49 ? 3 : 4;
const campos = ["grupo", "deposito", "faixa", "tipo"];
let base = [], resultado = [], favoritos = new Set();
let aba = "geral", planilha = "", atualizado = null;
let pagina = 1, ordem = "codigo", sentido = 1;
let filtros = {};
let timerMensagem;

function avisar(texto) {
  clearTimeout(timerMensagem);
  $("mensagem").textContent = texto;
  $("mensagem").hidden = false;
  timerMensagem = setTimeout(() => $("mensagem").hidden = true, 2600);
}

function opcoes(id, titulo, valores) {
  const select = $(id);
  select.replaceChildren(new Option(titulo, ""));
  valores.forEach((valor, i) => select.add(new Option(valor, id === "faixa" ? String(i) : valor)));
}

function contarFavoritos() {
  const total = base.filter(p => favoritos.has(p.chave)).length;
  $("nFavoritos").hidden = !total;
  $("nFavoritos").textContent = numero(total);
}

async function carregar() {
  $("atualizar").disabled = true;
  $("aviso").hidden = true;
  $("hora").textContent = "Lendo planilha…";
  try {
    const resposta = await fetch("/api/produtos", { cache: "no-store" });
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro);

    base = dados.produtos;
    for (const item of base) {
      item.busca = normalizar(item.produto + " " + item.codigo);
      item.faixa = item.grupo ? String(faixaDe(item.tamanho)) : "";
      item.chave = item.codigo || "linha-" + item.linha;
    }

    const depositos = unicos(base.map(p => p.deposito)).sort(comparar);
    opcoes("deposito", "Todos os depósitos", depositos);
    opcoes("grupo", "Todos os grupos", unicos(base.map(p => p.grupo)).sort(comparar));
    opcoes("faixa", "Todos os tamanhos", faixas);
    $("local").textContent = depositos.length === 1 ? "Depósito " + depositos[0] : numero(depositos.length) + " depósitos";
    $("nomeArquivo").textContent = dados.arquivo;
    planilha = dados.aba;
    $("fonte").disabled = false;
    if (atualizado) avisar("Dados atualizados.");
    atualizado = new Date();
    $("hora").textContent = "Atualizado às " + atualizado.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
    contarFavoritos();
    aplicar();
  } catch (erro) {
    $("aviso").textContent = erro instanceof TypeError || erro instanceof SyntaxError
      ? "Sem conexão com o servidor local. Execute python app.py e abra http://127.0.0.1:5000."
      : erro.message;
    $("aviso").hidden = false;
    $("hora").textContent = atualizado ? "Falha ao atualizar. Dados anteriores em exibição." : "Dados indisponíveis";
  } finally {
    $("atualizar").disabled = false;
  }
}

// O filtro de repetição e o tamanho do grupo usam a base completa.
function aplicar() {
  const termos = normalizar($("busca").value.trim()).split(/\s+/).filter(Boolean);
  resultado = base.filter(p =>
    (aba !== "favoritos" || favoritos.has(p.chave)) &&
    (!filtros.grupo || p.grupo === filtros.grupo) &&
    (!filtros.deposito || p.deposito === filtros.deposito) &&
    (!filtros.faixa || p.faixa === filtros.faixa) &&
    (!filtros.tipo || (p.produto && p.repetida === (filtros.tipo === "repetida"))) &&
    termos.every(termo => p.busca.includes(termo))
  );
  pagina = 1;
  mostrarFiltros();
  if (aba === "geral") resumo();
  ordenar();
}

function mostrarFiltros() {
  const nomes = {
    grupo: rotulo(filtros.grupo),
    deposito: "Depósito " + filtros.deposito,
    faixa: "Tamanho do grupo • " + faixas[filtros.faixa],
    tipo: filtros.tipo === "repetida" ? "Descrições repetidas" : "Descrições sem repetição",
    busca: "Busca por “" + $("busca").value.trim() + "”"
  };
  const chaves = campos.filter(c => filtros[c]);
  $("nFiltros").textContent = chaves.length;
  $("nFiltros").hidden = !chaves.length;
  if ($("busca").value.trim()) chaves.push("busca");
  $("ativos").hidden = !chaves.length;
  $("ativos").innerHTML = chaves.map(c => `
    <button data-remover="${c}" title="Remover filtro">${escapar(nomes[c])}${icone("fechar")}</button>
  `).join("") + '<button data-remover="todos">Limpar tudo</button>';
  $("repeticoes").setAttribute("aria-pressed", filtros.tipo === "repetida");
}

function alternarFiltro(chave, valor) {
  filtros[chave] = filtros[chave] === valor ? "" : valor;
  aplicar();
}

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
$("top").onchange = resumo;
$("atualizar").onclick = carregar;

function resumo() {
  const grupos = new Map();
  const distintas = new Set(), repetidas = new Set(), codigos = new Set();
  const tamanhos = faixas.map(() => 0);
  for (const p of resultado) {
    if (p.codigo) codigos.add(p.codigo);
    if (p.produto) distintas.add(p.produto.toUpperCase());
    if (p.repetida) repetidas.add(p.produto.toUpperCase());
    if (!p.grupo) continue;
    if (!grupos.has(p.grupo)) tamanhos[p.faixa]++;
    grupos.set(p.grupo, (grupos.get(p.grupo) || 0) + 1);
  }
  $("codigos").textContent = numero(codigos.size);
  $("distintas").textContent = numero(distintas.size);
  $("repetidas").textContent = numero(repetidas.size);
  $("grupos").textContent = numero(grupos.size);
  barras([...grupos.entries()].sort((a, b) => b[1] - a[1] || comparar(a[0], b[0])));
  rosca(tamanhos, grupos.size);
}

function barras(grupos) {
  const painel = $("barras");
  const lista = grupos.slice(0, Number($("top").value));
  painel.style.setProperty("--barras", lista.length);
  if (!lista.length) {
    painel.innerHTML = '<p class="vazio">Nenhum grupo nesta seleção.</p>';
    return;
  }

  const maior = lista[0][1];
  const escala = Math.max(1, 10 ** Math.floor(Math.log10(maior / 4)));
  const passo = Math.ceil(maior / 4 / escala) * escala;
  const maximo = passo * 4;
  const grade = Array.from({length: 5}, (_, i) =>
    `<div style="bottom:${25 * i}%"><span>${numero(passo * i)}</span></div>`
  ).join("");

  const colunas = lista.map(([grupo, n]) => {
    const parte = (100 * n / resultado.length).toLocaleString("pt-BR", {maximumFractionDigits: 1});
    return `<button class="coluna" data-grupo="${escapar(grupo)}"
      data-dica="${escapar(grupo)} • ${numero(n)} de ${numero(resultado.length)} (${parte}%)"
      style="--valor:${100 * n / maximo}%">
      <b><span>${numero(n)}</span></b><small>${escapar(rotulo(grupo))}</small>
    </button>`;
  }).join("");
  painel.innerHTML = `<div class="grade">${grade}</div><div class="colunas">${colunas}</div>`;
}

function rosca(tamanhos, total) {
  $("totalGrupos").textContent = numero(total);
  $("legendaGrupos").textContent = total === 1 ? "grupo" : "grupos";
  let inicio = 0;
  const varias = tamanhos.filter(Boolean).length > 1;
  let desenho = total ? "" : '<circle cx="60" cy="60" r="49" stroke="var(--etiqueta)"/>';
  $("legenda").innerHTML = tamanhos.map((n, i) => {
    const cor = `var(--serie${i + 1})`;
    const pct = total ? 100 * n / total : 0;
    const espaco = varias ? Math.min(.55, pct / 5) : 0;
    const valor = total ? pct.toFixed(1).replace(".", ",") + "%" : "—";
    if (n) {
      desenho += `<circle data-faixa="${i}" class="segmento" cx="60" cy="60" r="49" pathLength="100"
        stroke="${cor}" stroke-dasharray="${pct - espaco} 100" stroke-dashoffset="${-inicio - espaco / 2}"/>`;
      inicio += pct;
    }
    return `<button data-faixa="${i}" ${n ? "" : "disabled"}>
      <i style="background:${cor}"></i><span>${faixas[i]}</span><b>${numero(n)}</b><small>${valor}</small>
    </button>`;
  }).join("");
  $("rosca").innerHTML = desenho;
  $("legenda").querySelectorAll("button").forEach(botao => {
    const arco = $("rosca").querySelector(`[data-faixa="${botao.dataset.faixa}"]`);
    if (!arco) return;
    botao.onmouseenter = () => arco.classList.add("destaque");
    botao.onmouseleave = () => arco.classList.remove("destaque");
  });
}

$("resumo").addEventListener("click", evento => {
  const alvo = evento.target.closest("[data-grupo], [data-faixa]");
  if (!alvo) return;
  $("dica").hidden = true;
  if (alvo.dataset.grupo) alternarFiltro("grupo", alvo.dataset.grupo);
  else alternarFiltro("faixa", alvo.dataset.faixa);
});

// A página limita só a exibição. A exportação usa todo o resultado ordenado.
const cabecalhos = document.querySelectorAll("[data-coluna]");
function ordenar() {
  resultado.sort((a, b) => sentido * (ordem === "linha" ? a.linha - b.linha : comparar(a[ordem], b[ordem])));
  for (const botao of cabecalhos) {
    const ativo = botao.dataset.coluna === ordem;
    botao.querySelector("svg")?.remove();
    botao.insertAdjacentHTML("beforeend", icone(ativo ? "baixo" : "ordenar"));
    if (ativo) botao.parentElement.setAttribute("aria-sort", sentido === 1 ? "ascending" : "descending");
    else botao.parentElement.removeAttribute("aria-sort");
  }
  tabela();
}

for (const botao of cabecalhos) {
  botao.onclick = () => {
    const campo = botao.dataset.coluna;
    sentido = campo === ordem ? -sentido : campo === "linha" ? -1 : 1;
    ordem = campo;
    pagina = 1;
    ordenar();
  };
}

function tabela() {
  const limite = Number($("limite").value);
  const total = resultado.length;
  $("exportar").disabled = !total;
  $("contagem").textContent = numero(total);
  const paginas = Math.max(1, Math.ceil(total / limite));
  pagina = Math.min(pagina, paginas);
  const inicio = (pagina - 1) * limite;
  const fim = Math.min(inicio + limite, total);
  $("linhas").innerHTML = resultado.slice(inicio, fim).map((p, i) => {
    const favorito = favoritos.has(p.chave);
    const acao = favorito ? "Remover dos favoritos" : "Adicionar aos favoritos";
    return `<tr data-indice="${inicio + i}">
      <td>${p.codigo ? `<button class="codigo" title="Copiar código">${escapar(p.codigo)} ${icone("copiar")}</button>` : "—"}</td>
      <td><button class="produto" title="Ver detalhes">${escapar(p.produto || "Sem descrição")}</button></td>
      <td>${p.grupo ? `<button class="etiqueta" title="Filtrar por grupo">${escapar(rotulo(p.grupo))}</button>` : "—"}</td>
      <td>${escapar(p.deposito || "—")}</td>
      <td>${p.linha}</td>
      <td><button class="icone favorito" aria-label="${acao}" title="${acao}" aria-pressed="${favorito}">${icone("estrela")}</button></td>
    </tr>`;
  }).join("");
  $("vazio").hidden = total > 0;
  $("vazio").textContent = aba === "favoritos" && $("nFavoritos").hidden
    ? "Use a estrela no catálogo para guardar seus produtos favoritos neste navegador."
    : "Nenhum produto encontrado. Altere a busca ou limpe os filtros.";
  $("intervalo").textContent = total ? `${numero(inicio + 1)}–${numero(fim)} de ${numero(total)}` : "0 resultados";
  const primeira = Math.max(1, Math.min(pagina - 2, paginas - 4));
  let links = `<button aria-label="Página anterior" data-pagina="${pagina - 1}" ${pagina === 1 ? "disabled" : ""}><span class="voltar">${icone("seta")}</span></button>`;
  for (let n = primeira; n <= Math.min(paginas, primeira + 4); n++) {
    links += `<button data-pagina="${n}" ${n === pagina ? 'aria-current="page"' : ""}>${n}</button>`;
  }
  $("paginas").innerHTML = links + `<button aria-label="Próxima página" data-pagina="${pagina + 1}" ${pagina === paginas ? "disabled" : ""}>${icone("seta")}</button>`;
}

$("paginas").onclick = evento => {
  const botao = evento.target.closest("button");
  if (!botao || botao.disabled) return;
  pagina = Number(botao.dataset.pagina);
  tabela();
  $("nomeTabela").scrollIntoView({block: "start"});
};
$("limite").onchange = () => { pagina = 1; tabela(); };

function salvar(chave, valor) {
  try { localStorage.setItem("mnm-" + chave, valor); }
  catch { avisar("O navegador não permitiu salvar suas preferências."); }
}

function detalhes(titulo, texto, pares, nota) {
  $("nomeDetalhe").textContent = titulo;
  const informacoes = pares.map(([nome, valor]) => `<dt>${nome}</dt><dd>${escapar(valor || "—")}</dd>`).join("");
  $("conteudo").innerHTML = `<p><strong>${escapar(texto)}</strong></p><dl>${informacoes}</dl><p>${escapar(nota)}</p>`;
  $("detalhes").showModal();
}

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

function campoCSV(valor) {
  let texto = String(valor);
  if (/^[=+@-]/.test(texto)) texto = "'" + texto;
  return '"' + texto.replaceAll('"', '""') + '"';
}

$("exportar").onclick = () => {
  const linhas = resultado.map(p => [p.codigo, p.produto, p.grupo, p.deposito, p.linha].map(campoCSV).join(";"));
  const conteudo = "\uFEFFCódigo;Produto;Grupo;Depósito;Linha\r\n" + linhas.join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([conteudo], {type: "text/csv;charset=utf-8"}));
  link.download = "MNM_" + aba + "_" + resultado.length + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

function navegar() {
  const destino = location.hash.slice(1);
  aba = Object.hasOwn(titulos, destino) ? destino : "geral";
  $("titulo").textContent = titulos[aba];
  $("resumo").hidden = aba !== "geral";
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + aba) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (atualizado) aplicar();
  window.scrollTo(0, 0);
}

function tema(escuro) {
  document.documentElement.classList.toggle("escuro", escuro);
  $("tema").innerHTML = icone(escuro ? "sol" : "lua");
  $("tema").title = escuro ? "Usar modo claro" : "Usar modo escuro";
  $("tema").setAttribute("aria-label", $("tema").title);
}

$("tema").onclick = () => {
  const escuro = !document.documentElement.classList.contains("escuro");
  tema(escuro);
  salvar("tema", escuro ? "escuro" : "claro");
};

function mostrarDica(alvo) {
  const dica = $("dica");
  dica.textContent = alvo.dataset.dica;
  dica.hidden = false;
  const pos = alvo.getBoundingClientRect();
  dica.style.left = Math.max(8, Math.min(innerWidth - dica.offsetWidth - 8, pos.left + (pos.width - dica.offsetWidth) / 2)) + "px";
  dica.style.top = (pos.top > dica.offsetHeight + 12 ? pos.top - dica.offsetHeight - 8 : pos.bottom + 8) + "px";
}

document.addEventListener("mouseover", evento => {
  const alvo = evento.target.closest("[data-dica]");
  if (alvo) mostrarDica(alvo);
  else $("dica").hidden = true;
});
document.addEventListener("focusin", evento => {
  if (evento.target.dataset.dica) mostrarDica(evento.target);
  else $("dica").hidden = true;
});
window.addEventListener("scroll", () => $("dica").hidden = true, true);
document.addEventListener("keydown", evento => {
  if (evento.key === "Escape") $("dica").hidden = true;
  if (evento.key === "/" && !evento.target.matches("input,select") && !document.querySelector("dialog[open]")) {
    evento.preventDefault();
    $("busca").focus();
  }
});
document.querySelectorAll(".sair").forEach(b => b.onclick = () => b.closest("dialog").close());
window.addEventListener("hashchange", navegar);

try {
  favoritos = new Set(JSON.parse(localStorage.getItem("mnm-favoritos") || "[]"));
  tema(localStorage.getItem("mnm-tema") === "escuro");
} catch { tema(false); }
navegar();
carregar();
