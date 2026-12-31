import json
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from threading import Lock
from zipfile import BadZipFile

from catalogo import (ABA, DADOS, ORIGINAL, PASTA, arquivos_produtos,
                      classificar, criar_excel, ler_produtos)

TIPOS = {".svg": "image/svg+xml", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".jpeg": "image/jpeg", ".jpg": "image/jpeg"}
EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
# Publica somente os recursos da interface, sem expor a pasta do projeto.
RECURSOS = {}
for pasta in ("js", "css", "assets"):
    for caminho in (PASTA / pasta).iterdir():
        if caminho.suffix in TIPOS and caminho.is_file() and not caminho.is_symlink():
            RECURSOS[f"/{pasta}/{caminho.name}"] = caminho


_lock = Lock()
_cache = {}


def versao_arquivo(arquivo):
    info = arquivo.stat()
    return f"{info.st_mtime_ns}-{info.st_size}-{info.st_ino}"


def catalogo(arquivo, forcar=False):
    with _lock:
        versao = versao_arquivo(arquivo)
        if forcar or arquivo not in _cache or _cache[arquivo][0] != versao:
            produtos = ler_produtos(arquivo)
            if versao_arquivo(arquivo) != versao:
                raise OSError("Arquivo alterado durante a leitura")
            _cache[arquivo] = versao, produtos
        return _cache[arquivo]


def api_produtos(forcar=False, base=""):
    try:
        arquivos = arquivos_produtos(DADOS)
    except OSError:
        return 422, {"erro": "Não foi possível acessar planilhas/produtos."}
    with _lock:
        for antigo in set(_cache).difference(arquivos.values()):
            del _cache[antigo]
    resposta = {"bases": list(arquivos), "aba": ABA, "avisos": [], "incluidas": []}
    if not arquivos:
        return 422, dict(resposta, erro=f"Coloque {ORIGINAL} na pasta do programa ou um .xlsx em planilhas/produtos.")
    if base and base != "*" and base not in arquivos:
        return 404, dict(resposta, erro="Base não encontrada. Selecione outra planilha.")
    nomes = list(arquivos)
    if not base and ORIGINAL in nomes:
        nomes.remove(ORIGINAL)
        nomes.insert(0, ORIGINAL)
    if base and base != "*":
        nomes = [base]
    produtos = []
    versoes = {}
    for nome in nomes:
        try:
            versao, linhas = catalogo(arquivos[nome], forcar)
        except PermissionError:
            motivo = "Sem acesso. Feche o arquivo no Excel e tente novamente."
        except ValueError as exc:
            motivo = str(exc)
        except Exception:
            # Uma pasta de trabalho danificada não deve interromper as demais.
            motivo = "Não foi possível ler o arquivo. Confira o formato .xlsx e clique em Atualizar."
        else:
            versoes[nome] = versao
            resposta["incluidas"].append(nome)
            # A classificação consolidada nunca modifica as linhas do cache.
            produtos.extend(dict(linha, origem=nome) for linha in linhas)
            if base != "*":
                break
            continue
        resposta["avisos"].append(f"{nome} — {motivo}")
    if not versoes:
        return 422, dict(resposta, erro=" ".join(resposta["avisos"]))
    selecionada = "*" if base == "*" else next(iter(versoes))
    return 200, dict(resposta, base=selecionada, produtos=classificar(produtos),
                     versao=versoes.get(selecionada), arquivo="Todas as bases" if base == "*" else selecionada)


def exportar_excel(pedido):
    try:
        nome = pedido.get("base", ORIGINAL) if isinstance(pedido, dict) else ORIGINAL
        if nome == "*":
            return 422, "Escolha uma base individual para exportar o Excel."
        versao, linhas_base = catalogo(arquivos_produtos(DADOS)[nome])
        produtos = classificar([dict(p) for p in linhas_base])
        if pedido["versao"] != versao:
            return 409, "Planilha alterada. Atualize antes de exportar."
        por_linha = {p["linha"]: p for p in produtos}
        linhas = pedido["linhas"]
        if not isinstance(linhas, list) or not linhas or len(linhas) > len(produtos):
            raise ValueError
        if any(type(n) is not int for n in linhas):
            raise ValueError
        selecao = [por_linha[n] for n in linhas]
    except (KeyError, TypeError, ValueError, OSError, BadZipFile):
        return 422, "Confira a planilha e atualize a seleção."
    return 200, criar_excel(selecao)


class Painel(BaseHTTPRequestHandler):
    timeout = 30

    def responder(self, status, corpo, tipo="text/plain; charset=utf-8"):
        if isinstance(corpo, str):
            corpo = corpo.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(corpo)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path in ("/", "/index.html"):
            self.responder(200, (PASTA / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif url.path == "/api/produtos":
            parametros = parse_qs(url.query)
            status, dados = api_produtos(parametros.get("reler") == ["1"],
                                          parametros.get("base", [""])[0])
            self.responder(status, json.dumps(dados, ensure_ascii=False), "application/json")
        elif url.path in RECURSOS:
            arquivo = RECURSOS[url.path]
            self.responder(200, arquivo.read_bytes(), TIPOS[arquivo.suffix])
        else:
            self.send_error(405 if url.path == "/api/excel" else 404)

    do_HEAD = do_GET

    def do_POST(self):
        if urlsplit(self.path).path != "/api/excel":
            return self.send_error(404)
        if self.headers.get_content_type() != "application/json":
            return self.send_error(415)
        try:
            tamanho = int(self.headers.get("Content-Length", "0"))
            if tamanho > 1024 * 1024:
                return self.send_error(413)
            if tamanho <= 0:
                raise ValueError
            pedido = json.loads(self.rfile.read(tamanho))
        except (ValueError, RecursionError):
            return self.responder(400, "Pedido de exportação inválido.")
        status, corpo = exportar_excel(pedido)
        if status == 200:
            self.responder(status, corpo, EXCEL)
        else:
            self.responder(status, corpo)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 5000), Painel) as servidor:
        endereco = "http://127.0.0.1:5000"
        print(f"Dashboard em {endereco}  |  Ctrl+C para encerrar", flush=True)
        if "--abrir" in sys.argv or (getattr(sys, "frozen", False) and "--sem-navegador" not in sys.argv):
            webbrowser.open(endereco)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass
