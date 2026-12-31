"use strict";

// Helper para não repetir a atualização do <select> e localStorage
const atualizarSalvos = (selecionar = "") => {
  salvar(chaveConsultas(), JSON.stringify([...consultas]));
  opcoes("salvos", "Filtros salvos", [...consultas.keys()]);
  if (selecionar) $("salvos").value = selecionar;
};

// Aplica filtros sempre sobre a lista original.
const aplicar = () => {
  clearTimeout(timerBusca);

  const busca = normalizar($("busca").value.trim());
  const partes = busca ? busca.split(/[;,\s]+/).filter(Boolean) : [];
  const codigos = new Set(partes);
  const lista = codigos.size > 1 && partes.every(c => /^MNM\d+$/i.test(c));
  const termos = busca ? busca.split(/\s+/).filter(Boolean) : [];
  const grupos = filtros.grupo?.length ? new Set(filtros.grupo) : null;

  resultado = base.filter(p =>
    (aba !== "favoritos" || favoritos.has(p.chave)) &&
    (!grupos || grupos.has(p.grupo)) &&
    (!filtros.situacao || p.inativo === (filtros.situacao === "inativo")) &&
    (!filtros.alerta || p[filtros.alerta]) &&
    (!filtros.deposito || p.deposito === filtros.deposito) &&
    (!filtros.faixa || p.faixa === filtros.faixa) &&
    (!filtros.tipo || (p.produto && p.repetida === (filtros.tipo === "repetida"))) &&
    (aba !== "revisao" || p.repetida) &&
    (lista ? codigos.has(normalizar(p.codigo)) : termos.every(t => p.busca.includes(t)))
  );

  pagina = 1;

  if (aba === "revisao") {
    const nomes = new Set(resultado.map(p => p.produto.toUpperCase()));
    const inativos = resultado.filter(p => p.inativo).length;
    $("balanco").textContent = [
      `${numero(nomes.size)} descrições`,
      `${numero(resultado.length)} cadastros`,
      `${numero(resultado.length - nomes.size)} além da primeira ocorrência na seleção`,
      `${inativos} inativados`
    ].join(" · ");
  }

  mostrarFiltros();
  if (aba === "geral") resumo();
  ordenar();
  $("pdf").disabled = !resultado.length;
};

const mostrarFiltros = () => {
  const buscaTexto = $("busca").value.trim();
  const nomes = {
    grupo: filtros.grupo?.map(rotulo).join(", "),
    situacao: filtros.situacao === "inativo" ? "Inativados" : "Exceto inativados",
    alerta: { similar: "Semelhantes", ausente: "Dados incompletos", duplicado: "Código repetido" }[filtros.alerta],
    deposito: "Depósito " + filtros.deposito,
    faixa: "Tamanho do grupo • " + faixas[filtros.faixa],
    tipo: filtros.tipo === "repetida" ? "Descrições repetidas" : "Descrições sem repetição",
    busca: `Busca por “${buscaTexto}”`
  };

  const chaves = campos.filter(c => filtros[c]);
  $("nFiltros").textContent = chaves.length;
  $("nFiltros").hidden = !chaves.length;

  if (buscaTexto) chaves.push("busca");
  $("ativos").hidden = !chaves.length;
  $("ativos").innerHTML = chaves.map(c =>
    `<button data-remover="${c}" title="Remover filtro">${escapar(nomes[c])}${icone("fechar")}</button>`
  ).join("") + '<button data-remover="todos">Limpar tudo</button>';

  $("repeticoes").setAttribute("aria-pressed", filtros.tipo === "repetida");
};

const alternarFiltro = (chave, valor) => {
  if (chave === "grupo") {
    const atual = new Set(filtros.grupo || []);
    if (atual.has(valor)) atual.delete(valor);
    else atual.add(valor);
    if (atual.size) filtros.grupo = [...atual];
    else delete filtros.grupo;
  } else {
    if (filtros[chave] === valor) delete filtros[chave];
    else filtros[chave] = valor;
  }
  aplicar();
};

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

$("filtros").addEventListener("close", () => {
  $("filtrar").setAttribute("aria-expanded", "false");
  $("grupo").setCustomValidity("");
});

$("repeticoes").onclick = () => alternarFiltro("tipo", "repetida");
$("grupo").oninput = () => $("grupo").setCustomValidity("");
$("busca").oninput = () => {
  clearTimeout(timerBusca);
  $("pdf").disabled = true;
  timerBusca = setTimeout(aplicar, 250);
};
$("atualizar").onclick = () => carregar();

let escolhidos = new Set();
const chaveConsultas = () => baseAtiva === original ? "consultas" : "consultas:" + baseAtiva;
let consultas = new Map();

function mostrarGrupos() {
  $("escolhas").replaceChildren(...[...escolhidos].map(g => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${g} ×`;
    b.onclick = () => { escolhidos.delete(g); mostrarGrupos(); };
    return b;
  }));
}

function adicionarGrupo() {
  const texto = $("grupo").value.trim();
  if (!texto) return true;
  const alvo = normalizar(texto);
  const item = base.find(p => normalizar(p.grupo) === alvo);
  if (!item) {
    $("grupo").setCustomValidity("Escolha um grupo da lista.");
    $("grupo").reportValidity();
    return false;
  }
  escolhidos.add(item.grupo);
  $("grupo").value = "";
  mostrarGrupos();
  return true;
}

$("adicionar").onclick = adicionarGrupo;

function preencher(f) {
  escolhidos = new Set(f.grupo || []);
  mostrarGrupos();
  campos.forEach(c => $(c).value = c === "grupo" ? "" : f[c] || "");
  $("grupo").setCustomValidity("");
}

function lerCampos() {
  const f = {};
  for (const c of campos) if (c !== "grupo" && $(c).value) f[c] = $(c).value;
  if (escolhidos.size) f.grupo = [...escolhidos];
  if (aba === "revisao") delete f.tipo;
  return f;
}

$("filtrar").onclick = () => {
  preencher(filtros);
  opcoes("salvos", "Filtros salvos", [...consultas.keys()]);
  $("filtrar").setAttribute("aria-expanded", "true");
  $("filtros").showModal();
};

$("formFiltros").onsubmit = e => {
  e.preventDefault();
  if (!adicionarGrupo()) return;
  filtros = lerCampos();
  $("filtros").close();
  aplicar();
};

$("formFiltros").onreset = () => {
  filtros = {};
  escolhidos.clear();
  mostrarGrupos();
  $("filtros").close();
  aplicar();
};

$("guardar").onclick = () => {
  if (!adicionarGrupo()) return;
  const nome = prompt("Nome da consulta")?.trim();
  if (!nome || (consultas.has(nome) && !confirm("Substituir a consulta existente?"))) return;
  consultas.set(nome, { f: lerCampos(), busca: $("busca").value });
  atualizarSalvos(nome);
};

$("salvos").onchange = () => {
  const q = consultas.get($("salvos").value);
  if (!q) return;
  preencher(q.f);
  $("busca").value = q.busca;
  filtros = lerCampos();
  $("filtros").close();
  aplicar();
};

$("apagar").onclick = () => {
  const nome = $("salvos").value;
  if (!nome || !confirm("Excluir esta consulta?")) return;
  consultas.delete(nome);
  atualizarSalvos();
};