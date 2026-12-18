# Valida as bibliotecas antes de iniciar o servidor.
from importlib import import_module

try:
    import_module("aiohttp.web")
    getattr(import_module("openpyxl"), "load_workbook")
except ModuleNotFoundError as erro:
    dependencia = erro.name or "aiohttp/openpyxl"
    raise SystemExit(
        f"Dependência ausente: {dependencia}. Instale com: "
        "python -m pip install openpyxl aiohttp"
    ) from erro
