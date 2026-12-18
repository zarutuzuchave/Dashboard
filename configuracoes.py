from pathlib import Path

# Define a planilha, a aba e as colunas usadas pelo catálogo.
PASTA = Path(__file__).resolve().parent
PLANILHA = PASTA / "COD_MNM2.xlsx"
VIEWS = PASTA / "views"
ABA = "PRODUTOS"
LINHA_CABECALHO = 5
COLUNAS = {"Produto": "produto", "Código": "codigo", "Depósito": "deposito"}
