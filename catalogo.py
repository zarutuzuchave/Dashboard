import sys
import unicodedata
from collections import Counter
from io import BytesIO
from pathlib import Path

# Valida as bibliotecas antes de iniciar o servidor.
try:
    from openpyxl import Workbook, load_workbook
    from openpyxl.styles import Font, PatternFill
except ModuleNotFoundError as erro:
    dependencia = erro.name or "openpyxl"
    raise SystemExit(
        f"Dependência ausente: {dependencia}. Instale com: "
        "python -m pip install -r requirements.txt"
    ) from erro


# Define a planilha, a aba e as colunas usadas pelo catálogo.
PASTA = Path(__file__).resolve().parent
# No executável, a planilha fica ao lado do programa e os recursos ficam no pacote.
DADOS = Path(sys.executable).resolve().parent if getattr(sys, "frozen", False) else PASTA
ORIGINAL = "COD_MNM2.xlsx"
# Apenas a categoria cadastrada é lida. Novas categorias podem usar outro leitor.
def arquivos_produtos(raiz):
    pasta = raiz / "planilhas" / "produtos"
    arquivos = {}
    if pasta.is_dir() and not pasta.is_symlink():
        for arquivo in sorted(pasta.iterdir(), key=lambda p: p.name.casefold()):
            if (arquivo.suffix.lower() == ".xlsx" and not arquivo.name.startswith(("~$", "."))
                    and not arquivo.is_symlink() and arquivo.is_file()):
                arquivos[arquivo.name] = arquivo
    legado = raiz / ORIGINAL
    if legado.is_file() and not legado.is_symlink():
        arquivos.setdefault(ORIGINAL, legado)
    return arquivos



ABA = "PRODUTOS"
LINHA_CABECALHO = 5
COLUNAS = {"Produto": "produto", "Código": "codigo", "Depósito": "deposito"}


ABREVIACOES = {
    "PARAF": "PARAFUSO", "ROLAM": "ROLAMENTO", "ABRAC": "ABRACADEIRA",
    "MANG": "MANGUEIRA", "VALV": "VALVULA", "ARRUEL": "ARRUELA",
}


def grupo_de(nome):
    if not nome:
        return ""
    palavra = nome.split(maxsplit=1)[0].upper().rstrip(".")
    grupo = "".join(c for c in unicodedata.normalize("NFD", palavra)
                    if not unicodedata.combining(c))
    return ABREVIACOES.get(grupo, grupo)


def ler_produtos(arquivo):
    planilha = load_workbook(arquivo, read_only=True, data_only=True)
    try:
        if ABA not in planilha.sheetnames:
            raise ValueError(f"A aba {ABA} não existe.")
        folha = planilha[ABA]
        cabecalhos = [celula.value for celula in folha[LINHA_CABECALHO]]
        for titulo in COLUNAS:
            if cabecalhos.count(titulo) != 1:
                raise ValueError(f"Confira a coluna {titulo} na linha {LINHA_CABECALHO}. Ela deve aparecer uma vez.")
        indices = {titulo: cabecalhos.index(titulo) for titulo in COLUNAS}

        dados = []
        # Mantém o número original da linha para localizar produtos no Excel.
        for numero_linha, valores in enumerate(
            folha.iter_rows(min_row=LINHA_CABECALHO + 1, values_only=True),
            start=LINHA_CABECALHO + 1,
        ):
            registro = {
                COLUNAS[titulo]: str(valores[indice] if indice < len(valores) and valores[indice] is not None else "").strip()
                for titulo, indice in indices.items()
            }
            if any(registro[coluna] for coluna in COLUNAS.values()):
                registro["linha"] = numero_linha
                dados.append(registro)
    finally:
        planilha.close()

    return dados


def classificar(dados):
    nomes = [registro["produto"].upper() for registro in dados]
    grupos = [grupo_de(nome) for nome in nomes]
    contagem_grupos = Counter(grupo for grupo in grupos if grupo)
    contagem_nomes = Counter(nome for nome in nomes if nome)
    for registro, nome, grupo in zip(dados, nomes, grupos):
        registro["grupo"] = grupo
        registro["tamanho"] = contagem_grupos.get(grupo, 0)
        registro["repetida"] = bool(nome) and contagem_nomes[nome] > 1
    return dados


def criar_excel(produtos):
    livro = Workbook()
    aba = livro.active
    aba.title = "Produtos"
    aba.append(["Código", "Produto", "Grupo", "Depósito", "Linha", "Descrição repetida"])
    for celula in aba[1]:
        celula.font = Font(bold=True, color="FFFFFF")
        celula.fill = PatternFill("solid", fgColor="163456")
    for letra, largura in zip("ABCDEF", (18, 78, 25, 15, 12, 24)):
        aba.column_dimensions[letra].width = largura
    for linha, p in enumerate(produtos, 2):
        for coluna, campo in enumerate(("codigo", "produto", "grupo", "deposito"), 1):
            celula = aba.cell(linha, coluna, p[campo])
            celula.data_type = "s"
        aba.cell(linha, 5, p["linha"])
        aba.cell(linha, 6, "Sim" if p["repetida"] else "Não")
    aba.freeze_panes = "A2"
    aba.auto_filter.ref = aba.dimensions
    saida = BytesIO()
    livro.save(saida)
    return saida.getvalue()
