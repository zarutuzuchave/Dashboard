"use strict";

// Aplica filtros sempre sobre a lista original.
const aplicar = () => {
  clearTimeout(timerBusca);
  const busca = normalizar($("busca").value.trim());
  const codigos = new Set(busca.split(/[;,\s]+/).filter(Boolean));
  const lista = codigos.size > 1 && [...codigos].every(c => /^MNM\d+$/.test(c));
  const termos = busca.split(/\s+/).filter(Boolean);
  resultado = base.filter(p =>
    (aba !== "favoritos" || favoritos.has(p.chave)) &&
    (!filtros.grupo || filtros.grupo.includes(p.grupo)) &&
    (!filtros.situacao || p.inativo === (filtros.situacao === "inativo")) &&
    (!filtros.alerta || p[filtros.alerta]) &&
    (!filtros.deposito || p.deposito === filtros.deposito) &&
    (!filtros.faixa || p.faixa === filtros.faixa) &&
    (!filtros.tipo || (p.produto && p.repetida === (filtros.tipo === "repetida"))) &&
    (aba !== "revisao" || p.repetida) &&
    (lista ? codigos.has(normalizar(p.codigo)) : termos.every(termo => p.busca.includes(termo)))
  );
  pagina = 1;
  if (aba === "revisao") {
    const nomes = new Set(resultado.map(p => p.produto.toUpperCase()));
    const inativos = resultado.filter(p => p.produto.toUpperCase() === "INATIVADO").length;
    $("balanco").textContent = [numero(nomes.size) + " descrições", numero(resultado.length) + " cadastros",
      numero(resultado.length - nomes.size) + " além da primeira ocorrência na seleção", inativos + " inativados"].join(" · ");
  }
  mostrarFiltros();
  if (aba === "geral") resumo();
  ordenar();
};

const mostrarFiltros = () => {
  const nomes = {
    grupo: filtros.grupo?.map(rotulo).join(", "),
    situacao: filtros.situacao === "inativo" ? "Inativados" : "Exceto inativados",
    alerta: {similar:"Semelhantes", ausente:"Dados incompletos", duplicado:"Código repetido"}[filtros.alerta],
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
};

const alternarFiltro = (chave, valor) => {
  if (chave === "grupo") {
    if (filtros.grupo?.includes(valor)) {
      filtros.grupo = filtros.grupo.filter(g => g !== valor);
      if (!filtros.grupo.length) delete filtros.grupo;
    } else filtros.grupo = [...(filtros.grupo || []), valor];
  } else filtros[chave] = filtros[chave] === valor ? "" : valor;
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
});
$("repeticoes").onclick = () => alternarFiltro("tipo", "repetida");
$("grupo").oninput = () => $("grupo").setCustomValidity("");
$("filtros").addEventListener("close", () => $("grupo").setCustomValidity(""));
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
  $("escolhas").replaceChildren();
  for (const g of escolhidos) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = g + " ×";
    b.onclick = () => { escolhidos.delete(g); mostrarGrupos(); };
    $("escolhas").append(b);
  }
}
function adicionarGrupo() {
  const texto = $("grupo").value.trim();
  if (!texto) return true;
  const item = base.find(p => normalizar(p.grupo) === normalizar(texto));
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
  opcoes("salvos","Filtros salvos",[...consultas.keys()]);
  $("filtrar").setAttribute("aria-expanded","true");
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
  $("filtros").close();
  aplicar();
};
$("guardar").onclick = () => {
  if (!adicionarGrupo()) return;
  const nome = prompt("Nome da consulta")?.trim();
  if (!nome || (consultas.has(nome) && !confirm("Substituir a consulta existente?"))) return;
  consultas.set(nome, {f:lerCampos(), busca:$("busca").value});
  salvar(chaveConsultas(),JSON.stringify([...consultas]));
  opcoes("salvos","Filtros salvos",[...consultas.keys()]);
  $("salvos").value = nome;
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
  if (!$("salvos").value || !confirm("Excluir esta consulta?")) return;
  consultas.delete($("salvos").value);
  salvar(chaveConsultas(),JSON.stringify([...consultas]));
  opcoes("salvos","Filtros salvos",[...consultas.keys()]);
};
