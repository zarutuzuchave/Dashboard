import json
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from io import BytesIO
from threading import Thread
from unittest.mock import patch

from app import Painel
from openpyxl import Workbook, load_workbook
from tempfile import TemporaryDirectory
from pathlib import Path
import app
from catalogo import grupo_de


class Dashboard(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.servidor = ThreadingHTTPServer(("127.0.0.1", 0), Painel)
        cls.addClassCleanup(cls.servidor.server_close)
        Thread(target=cls.servidor.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.servidor.shutdown)

    def solicitar(self, caminho, pedido=None):
        conexao = HTTPConnection(*self.servidor.server_address, timeout=10)
        try:
            if pedido is None:
                conexao.request("GET", caminho)
            else:
                conexao.request("POST", caminho, json.dumps(pedido), {"Content-Type": "application/json"})
            resposta = conexao.getresponse()
            return resposta.status, resposta.read()
        finally:
            conexao.close()

    def test_pagina(self):
        status, html = self.solicitar("/")
        self.assertEqual(status, 200)
        self.assertIn(b'id="busca"', html)
        self.assertNotIn(b'id="comparar"', html)
        self.assertNotIn(b'id="modo"', html)
        for caminho in ("/css/style.css", "/js/main.js", "/css/responsivo.css", "/assets/logo.jpeg", "/assets/painel.svg"):
            self.assertEqual(self.solicitar(caminho)[0], 200)
        for caminho in ("/app.py", "/COD_MNM2.xlsx", "/js/../app.py"):
            self.assertEqual(self.solicitar(caminho)[0], 404)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.raiz = Path(temp.name)
        self.pasta = self.raiz / "planilhas" / "produtos"
        self.pasta.mkdir(parents=True)
        for atributo, valor in (("DADOS", self.raiz), ("_cache", {})):
            remendo = patch.object(app, atributo, valor)
            remendo.start()
            self.addCleanup(remendo.stop)

    def criar(self, nome, produto="Parafuso", aba="PRODUTOS"):
        livro = Workbook()
        folha = livro.active
        folha.title = aba
        for _ in range(4):
            folha.append([""])
        folha.append(["Produto", "Código", "Depósito"])
        folha.append([produto, "MNM01", 3])
        livro.save(self.pasta / nome)

    def test_sem_planilha(self):
        status, dados = self.solicitar("/api/produtos")
        self.assertEqual(status, 422)
        self.assertIn("COD_MNM2.xlsx", json.loads(dados)["erro"])

    def test_consolidado(self):
        self.criar("a.xlsx")
        self.criar("b.xlsx")
        self.criar("outra.xlsx", aba="OUTRA")
        (self.pasta / "danificada.xlsx").write_bytes(b"abc")
        (self.pasta / "~$temporario.xlsx").touch()
        status, corpo = self.solicitar("/api/produtos?base=*")
        dados = json.loads(corpo)
        self.assertEqual(status, 200)
        self.assertEqual(len(dados["avisos"]), 2)
        self.assertEqual(len(dados["bases"]), 4)
        self.assertEqual([p["origem"] for p in dados["produtos"]], ["a.xlsx", "b.xlsx"])
        self.assertTrue(all(p["repetida"] and p["tamanho"] == 2 for p in dados["produtos"]))
        status, corpo = self.solicitar("/api/produtos?base=b.xlsx")
        unico = json.loads(corpo)["produtos"][0]
        self.assertFalse(unico["repetida"])
        self.assertEqual(unico["tamanho"], 1)
        self.assertEqual(self.solicitar("/api/produtos?base=outra.xlsx")[0], 422)
        self.assertEqual(self.solicitar("/api/produtos?base=../a.xlsx")[0], 404)

    def test_cache(self):
        self.criar("a.xlsx")
        self.criar("b.xlsx")
        with patch.object(app, "ler_produtos", wraps=app.ler_produtos) as ler:
            for _ in range(2):
                self.solicitar("/api/produtos?base=*")
            self.assertEqual(ler.call_count, 2)
            self.criar("b.xlsx", "Rolamento de teste")
            self.solicitar("/api/produtos?base=*")
            self.assertEqual(ler.call_count, 3)
            self.assertEqual(ler.call_args.args[0].name, "b.xlsx")
            self.solicitar("/api/produtos?base=a.xlsx&reler=1")
            self.assertEqual(ler.call_count, 4)

    def test_legado(self):
        self.criar(app.ORIGINAL)
        (self.pasta / app.ORIGINAL).rename(self.raiz / app.ORIGINAL)
        self.assertEqual(self.solicitar("/api/produtos")[0], 200)
        self.criar(app.ORIGINAL, "Porca")
        dados = json.loads(self.solicitar("/api/produtos?base=*")[1])
        self.assertEqual([p["produto"] for p in dados["produtos"]], ["Porca"])

    @patch.object(app, "catalogo")
    def test_excel(self, catalogo):
        self.criar(app.ORIGINAL)
        catalogo.return_value = "v1", [
            dict(linha=n, codigo=str(n), produto="=1+1", grupo="A", deposito="3", repetida=True)
            for n in (6, 7, 8)]
        pedido = {"versao": "v1", "linhas": [8, 6]}
        status, dados = self.solicitar("/api/excel", pedido)
        livro = load_workbook(BytesIO(dados))
        self.assertEqual([c.value for c in livro.active["A"]], ["Código", "8", "6"])
        self.assertEqual(livro.active["B2"].data_type, "s")
        pedido["versao"] = "antiga"
        status, dados = self.solicitar("/api/excel", pedido)
        self.assertEqual(status, 409)

class Classificacao(unittest.TestCase):
    def test_grupo(self):
        self.assertEqual(grupo_de("PARAF. 3/8"), "PARAFUSO")
        self.assertEqual(grupo_de("Válvula 1/2"), "VALVULA")
        self.assertEqual(grupo_de(""), "")
        self.assertEqual(grupo_de("PARAFUSO M8"), "PARAFUSO")
