"use strict";

const $ = id => document.getElementById(id);
const numero = n => n.toLocaleString("pt-BR");
const comparar = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" }).compare;
const normalizar = texto => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const rotulo = nome => nome ? nome[0] + nome.slice(1).toLowerCase() : "Sem grupo";
const icone = nome => `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="/assets/${nome}.svg#icone"/></svg>`;
const unicos = lista => [...new Set(lista.filter(Boolean))];

// Escapa valores da planilha antes de inseri-los no HTML (mais rápido que createElement).
const mapaEscape = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapar = texto => String(texto ?? "").replace(/[&<>"']/g, c => mapaEscape[c]);

// Mantém os dados e filtros compartilhados entre os scripts.
const titulos = { geral: "Dashboard", catalogo: "Catálogo de produtos", favoritos: "Favoritos", revisao: "Descrições repetidas" };
const faixas = ["1 cadastro", "2 a 4", "5 a 9", "10 a 49", "50 ou mais"];
const faixaDe = n => n === 1 ? 0 : n <= 4 ? 1 : n <= 9 ? 2 : n <= 49 ? 3 : 4;
const campos = ["grupo", "deposito", "faixa", "tipo", "situacao", "alerta"];
const original = "COD_MNM2.xlsx";

let base = [], resultado = [], favoritos = new Set();
let aba = "geral", planilha = "", atualizado = null;
let pagina = 1, ordem = "codigo", sentido = 1;
let filtros = {}, baseAtiva = "", incluidas = [], timerBusca, timerMensagem;
const nomeBase = () => baseAtiva === "*" ? "Todas as bases" : baseAtiva;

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

function lerLocal(chave, padrao) {
  try { return JSON.parse(localStorage.getItem("mnm-" + chave)) ?? padrao; }
  catch { return padrao; }
}

// Carrega os produtos e atualiza os filtros da página.
const carregar = async (escolha = baseAtiva) => {
  if ($("atualizar").disabled) return;
  $("bases").disabled = true;
  $("fonte").disabled = true;
  $("historico").disabled = true;
  $("atualizar").disabled = true;
  $("atualizar").setAttribute("aria-busy", "true");
  document.body.classList.add("carregando");
  $("aviso").hidden = true;
  $("hora").textContent = "Lendo planilha…";

  let etapa = "conexao";
  try {
    const params = new URLSearchParams({ base: escolha });
    const resposta = await fetch("/api/produtos?" + params, { cache: "no-store" });
    etapa = "resposta";
    const dados = await resposta.json();

    if (dados.bases) {
      const opcoesBase = dados.bases.map(nome => new Option(nome, nome));
      if (dados.bases.length) opcoesBase.unshift(new Option("Todas as bases", "*"));
      $("bases").replaceChildren(...opcoesBase);
    }
    if (!resposta.ok) throw new Error(dados.erro);

    etapa = "interface";
    analisar(dados.produtos);
    for (const item of dados.produtos) {
      item.busca = normalizar(`${item.produto} ${item.codigo} ${item.grupo}`);
      item.faixa = item.grupo ? String(faixaDe(item.tamanho)) : "";
      const id = item.codigo && !item.repetidoLocal ? item.codigo : "linha-" + item.linha;
      item.chave = item.origem === original ? id : JSON.stringify([item.origem, id]);
    }

    base = dados.produtos;
    if (baseAtiva !== dados.base) {
      filtros = {};
      $("busca").value = "";
    }
    baseAtiva = dados.base;
    incluidas = dados.incluidas;
    $("bases").value = baseAtiva;
    $("bases").title = nomeBase();
    salvar("baseAtiva", JSON.stringify(baseAtiva));
    consultas = new Map(lerLocal(chaveConsultas(), []));
    await registrarBases(base);

    if (dados.avisos.length) {
      $("aviso").textContent = "Arquivos ignorados durante a leitura\n" + dados.avisos.join("\n");
      $("aviso").hidden = false;
    }

    const depositos = unicos(base.map(p => p.deposito)).sort(comparar);
    const grupos = unicos(base.map(p => p.grupo)).sort(comparar);

    opcoes("deposito", "Todos os depósitos", depositos);
    opcoes("faixa", "Todos os tamanhos", faixas);
    $("gruposLista").replaceChildren(...grupos.map(g => new Option(g, g)));

    if (filtros.grupo) filtros.grupo = filtros.grupo.filter(g => grupos.includes(g));
    if (!filtros.grupo?.length) delete filtros.grupo;
    if (!depositos.includes(filtros.deposito)) delete filtros.deposito;

    $("deposito").parentElement.hidden = depositos.length < 2;
    $("local").textContent = depositos.length === 1 ? "Depósito " + depositos[0] : numero(depositos.length) + " depósitos";
    planilha = dados.aba;
    $("fonte").disabled = false;

    if (atualizado) avisar("Dados atualizados.");
    atualizado = new Date();
    $("hora").textContent = "Atualizado às " + atualizado.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    contarFavoritos();
    aplicar();
  } catch (erro) {
    const selectBases = $("bases");
    if (baseAtiva && !Array.from(selectBases.options).some(o => o.value === baseAtiva)) {
      selectBases.add(new Option(nomeBase() + " (indisponível)", baseAtiva));
    }
    if (!baseAtiva) selectBases.add(new Option("Escolha uma base", ""));
    selectBases.value = baseAtiva;
    $("aviso").textContent = etapa === "conexao"
      ? "Sem conexão com o servidor local. Execute python app.py e abra http://127.0.0.1:5000."
      : etapa === "interface" ? "Erro ao montar o painel. Tente atualizar novamente."
      : erro instanceof SyntaxError ? "Resposta inválida do servidor." : erro.message;
    console.error(erro);
    $("aviso").hidden = false;
    $("hora").textContent = atualizado ? "Falha ao atualizar. Dados anteriores em exibição." : "Dados indisponíveis";
  } finally {
    $("bases").disabled = !$("bases").options.length;
    $("historico").disabled = $("fonte").disabled = !atualizado;
    $("atualizar").disabled = false;
    $("atualizar").removeAttribute("aria-busy");
    document.body.classList.remove("carregando");
  }
};

// Sincroniza a aba exibida com o endereço da página.
const navegar = () => {
  const destino = location.hash.slice(1);
  aba = Object.hasOwn(titulos, destino) ? destino : "geral";
  $("auditoria").hidden = aba !== "revisao";
  if (aba === "revisao") {
    ordem = "produto";
    sentido = 1;
    delete filtros.tipo;
  }
  $("tipo").parentElement.hidden = aba === "revisao";
  $("titulo").textContent = titulos[aba];
  $("resumo").hidden = aba !== "geral";
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + aba) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (atualizado) aplicar();
  window.scrollTo(0, 0);
};

// Posiciona as dicas perto do item que as originou.
const mostrarDica = alvo => {
  const dica = $("dica");
  dica.textContent = alvo.dataset.dica;
  dica.hidden = false;
  const pos = alvo.getBoundingClientRect();
  dica.style.left = Math.max(8, Math.min(innerWidth - dica.offsetWidth - 8, pos.left + (pos.width - dica.offsetWidth) / 2)) + "px";
  dica.style.top = (pos.top > dica.offsetHeight + 12 ? pos.top - dica.offsetHeight - 8 : pos.bottom + 8) + "px";
};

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

document.addEventListener("DOMContentLoaded", () => {
  favoritos = new Set(lerLocal("favoritos", []));
  iniciarListas();
  navegar();
  $("bases").onchange = () => carregar($("bases").value);
  carregar(lerLocal("baseAtiva", ""));
});

// A descrição original permanece intacta, inclusive em medidas e códigos.
function analisar(produtos) {
  const familias = new Map(), codigos = new Map(), locais = new Map();

  for (const p of produtos) {
    const chaveLocal = `${p.origem}\0${p.codigo}`;
    p._chaveLocal = chaveLocal;
    locais.set(chaveLocal, (locais.get(chaveLocal) || 0) + 1);
    codigos.set(p.codigo, (codigos.get(p.codigo) || 0) + 1);

    const norm = normalizar(p.produto);
    p.inativo = norm === "INATIVADO";
    p.ausente = !p.codigo || !p.produto || !p.deposito;

    const palavras = norm.split(/\s+/).filter(Boolean);
    const chave = [p.grupo, ...palavras].sort().join(" ");
    if (!familias.has(chave)) familias.set(chave, []);
    familias.get(chave).push(p);
  }

  for (const familia of familias.values()) {
    const diferente = new Set(familia.map(p => p.produto.toUpperCase())).size > 1;
    for (const p of familia) {
      p.repetidoLocal = locais.get(p._chaveLocal) > 1;
      delete p._chaveLocal;
      p.duplicado = !!p.codigo && codigos.get(p.codigo) > 1;
      p.similar = diferente && !!p.produto;
      p.pares = p.similar ? familia.filter(q => q.produto.toUpperCase() !== p.produto.toUpperCase()) : [];
    }
  }
}

// Uma transação por leitura mantém o histórico e a referência de cada arquivo juntos.
let historicos = new Map();
function registrar(produtos, salvo) {
  const anterior = salvo?.atual;
  const atual = Object.fromEntries(produtos.map(p => [p.repetidoLocal || !p.codigo ? "#linha " + p.linha : p.codigo, [p.produto, p.deposito]]));
  const registros = salvo?.registros || [];
  const mudancas = [];

  if (anterior) {
    for (const [k, v] of Object.entries(atual)) {
      if (!Object.hasOwn(anterior, k)) mudancas.push(`Adicionado · ${k} · ${v.join(" / ")}`);
      else if (v.some((x, i) => x !== anterior[k][i])) mudancas.push(`Alterado · ${k} · ${anterior[k].join(" / ")} → ${v.join(" / ")}`);
    }
    for (const k of Object.keys(anterior)) {
      if (!Object.hasOwn(atual, k)) mudancas.push(`Removido · ${k} · ${anterior[k].join(" / ")}`);
    }
    if (!mudancas.length) return salvo;
  }

  registros.unshift({ data: new Date().toLocaleString("pt-BR"), total: produtos.length, n: mudancas.length, itens: mudancas.slice(0, 100) });
  return { atual, registros: registros.slice(0, 10) };
}

async function registrarBases(produtos) {
  historicos = new Map();
  const arquivos = new Map(incluidas.map(nome => [nome, []]));
  for (const p of produtos) {
    if (!arquivos.has(p.origem)) arquivos.set(p.origem, []);
    arquivos.get(p.origem).push(p);
  }

  try {
    const db = await new Promise((resolve, reject) => {
      const conexao = indexedDB.open("mnm-produtos", 1);
      conexao.onupgradeneeded = () => conexao.result.createObjectStore("arquivos");
      conexao.onsuccess = () => resolve(conexao.result);
      conexao.onerror = () => reject(conexao.error);
    });
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction("arquivos", "readwrite");
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
        const loja = tx.objectStore("arquivos");
        for (const [nome, linhas] of arquivos) {
          const leitura = loja.get(nome);
          leitura.onsuccess = () => {
            const legado = nome === original && !leitura.result
              ? { atual: lerLocal("base", null), registros: lerLocal("historico", []) } : null;
            const registro = registrar(linhas, leitura.result || legado);
            if (registro !== leitura.result) loja.put(registro, nome);
            historicos.set(nome, registro.registros);
          };
        }
      });
    } finally { db.close(); }
  } catch {
    historicos.clear();
    avisar("Não foi possível guardar o histórico neste navegador.");
  }
}

$("historico").onclick = () => {
  $("nomeDetalhe").textContent = "Histórico por arquivo";
  $("conteudo").innerHTML = "<p>Últimas 10 versões por arquivo neste navegador. Até 100 alterações por versão.</p>" +
    incluidas.map(nome => `<h3>${escapar(nome)}</h3>` + (historicos.get(nome)?.map(r =>
      `<details><summary>${escapar(r.data)} · ${numero(r.total)} cadastros · ${r.n ? numero(r.n) + " mudanças" : "Base inicial"}</summary>${r.itens.map(i => `<p>${escapar(i)}</p>`).join("")}</details>`
    ).join("") || "<p>Histórico indisponível.</p>")).join("");
  $("detalhes").showModal();
};