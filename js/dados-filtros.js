"use strict";
// Aplica filtros sempre sobre a lista original.
const aplicar = () => {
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
};

const mostrarFiltros = () => {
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
};

const alternarFiltro = (chave, valor) => {
  filtros[chave] = filtros[chave] === valor ? "" : valor;
  aplicar();
};

