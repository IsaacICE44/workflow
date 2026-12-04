from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import threading
import time
import unittest

from memoria import Memory


NOTE = {
    "categoria": "decisoes",
    "assunto": "sessao-login",
    "titulo": "Sessão de login",
    "resumo": "A sessão expira após 30 minutos.",
    "detalhes": "## Evidência\n\nConfirmado no teste de integração.",
}


class MemoryTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.memory = Memory(self.root)

    def record(self, response_id="r1", response="Texto integral.", **changes):
        capture = {"run": "w", "agent": "impl", "response_id": response_id,
                   "response": response, "notes": [NOTE], **changes}
        return self.memory.record(**capture)

    def cli(self, *arguments, stdin=None):
        return subprocess.run(
            [sys.executable, str(Path(__file__).with_name("memoria.py")),
             "--root", str(self.root), *arguments],
            input=stdin, capture_output=True,
        )

    def test_captura_busca_e_leitura(self):
        self.assertEqual(self.record(), "respostas/w/impl/r1.txt")
        results = self.memory.search("sessao LOGIN")
        self.assertEqual(
            results[0],
            "Sessão de login | A sessão expira após 30 minutos. | decisoes/sessao-login.md",
        )
        page, more = self.memory.read("decisoes/sessao-login.md")
        self.assertIn("## Fonte\n\nrespostas/w/impl/r1.txt", page)
        self.assertFalse(more)
        self.assertEqual(self.memory.read("respostas/w/impl/r1.txt"), ("Texto integral.", False))

    def test_captura_repetida_e_id_reutilizado(self):
        self.record()
        self.record()
        with self.assertRaisesRegex(ValueError, "outra resposta"):
            self.record(response="Outro texto.")

    def test_captura_sem_notas_fica_pesquisavel(self):
        self.memory.record(run="w", agent="impl", response_id="r1", response="Relatório zebra.")
        results = self.memory.search("zebra")
        self.assertEqual(len(results), 1)
        self.assertTrue(results[0].startswith("Resposta de impl (w/r1) | Relatório zebra. | resultados/"))

    def test_campos_invalidos_sao_recusados(self):
        invalid = [
            {"response": None},
            {"notes": [{**NOTE, "titulo": 5}]},
            {"notes": [{**NOTE, "detalhes": 3}]},
            {"notes": [{**NOTE, "resumo": "  "}]},
            {"notes": [{**NOTE, "categoria": "outra"}]},
            {"notes": [{**NOTE, "assunto": "../fora"}]},
            {"notes": [NOTE, NOTE]},
            {"notes": [{**NOTE, "categoria": "resultados", "assunto": "resposta-1"}]},
            {"notes": "abc"},
            {"run": "CON"},
        ]
        for changes in invalid:
            with self.subTest(changes), self.assertRaises(ValueError):
                self.record(**changes)
        self.assertEqual(list(self.root.rglob("*.md")), [])

    def test_assuntos_vem_antes_dos_registros_de_resposta(self):
        for number in range(1, 7):
            note = {**NOTE, "resumo": f"A sessão expira após {number}0 minutos de login."}
            self.record(response_id=f"r{number}", response=f"Texto {number}.", notes=[note])
        self.record(response_id="r7", response="Texto 7.", notes=[{
            "categoria": "pendencias", "assunto": "sso", "titulo": "SSO",
            "resumo": "Falta integrar o login corporativo.",
        }])
        paths = [line.rsplit(" | ", 1)[1] for line in self.memory.search("sessão login")]
        self.assertEqual(paths[:2], ["decisoes/sessao-login.md", "pendencias/sso.md"])
        self.assertTrue(all(path.startswith("resultados/resposta-") for path in paths[2:]))

    def test_registro_da_mesma_resposta_nao_repete_o_assunto(self):
        self.record()
        self.assertEqual(
            [line.rsplit(" | ", 1)[1] for line in self.memory.search("sessão login")],
            ["decisoes/sessao-login.md"],
        )
        only_receipt = self.memory.search("assuntos")
        self.assertEqual(len(only_receipt), 1)
        path = only_receipt[0].rsplit(" | ", 1)[1]
        self.assertRegex(path, r"^resultados/resposta-[0-9a-f]{16}\.md$")
        self.assertIn("- [[decisoes/sessao-login]]", self.memory.read(path)[0])

    def test_termos_repetidos_nao_ocupam_o_limite_da_consulta(self):
        self.record()
        query = " ".join(["de De DE"] * 6) + " login"
        self.assertEqual(len(self.memory.search(query)), 1)

    def test_registro_com_nome_antigo_continua_valendo(self):
        self.record()
        receipt, = (self.root / "resultados").glob("resposta-*.md")
        key = hashlib.sha256(b"respostas/w/impl/r1.txt").hexdigest()
        self.assertEqual(receipt.stem, "resposta-" + key[:16])
        receipt.rename(receipt.with_name(f"resposta-{key}.md"))
        note = self.root / "decisoes" / "sessao-login.md"
        note.write_text("# Sessão\n\nEditado à mão.\n", encoding="utf-8")
        self.record()
        self.assertEqual(len(list((self.root / "resultados").iterdir())), 1)
        self.assertIn("Editado à mão.", note.read_text(encoding="utf-8"))

    def corpus(self):
        subjects = {
            "cache": ("Cache de imagens", "O cache de imagens usa LRU com 200 entradas."),
            "sessao-login": ("Sessão de login", "A sessão de login expira após 30 minutos."),
            "stamina": ("Stamina da esquiva", "A esquiva consome 20 de stamina."),
            **{f"tarefa-{n}": (f"Tarefa {n} de rotina", f"Revisão de rotina número {n} de dez.")
               for n in range(1, 9)},
        }
        for subject, (title, summary) in subjects.items():
            self.record(response_id=subject, response=f"Texto de {subject}.", notes=[{
                "categoria": "descobertas", "assunto": subject, "titulo": title, "resumo": summary,
            }])

    def paths(self, query, **options):
        return [line.rsplit(" | ", 1)[1] for line in self.memory.search(query, **options)]

    def test_termos_comuns_nao_trazem_notas_sem_relacao(self):
        self.corpus()
        self.assertEqual(sorted(self.paths("imagens de login")),
                         ["descobertas/cache.md", "descobertas/sessao-login.md"])
        self.assertEqual(len(self.paths("imagens de login", relevance=0)), 2)
        self.assertEqual(len(self.paths("imagens login rotina", relevance=0)), 4)

    def test_consulta_longa_usa_todos_os_termos(self):
        self.corpus()
        brief = "Preciso que você revise o módulo e confira se a mudança de hoje mantém o " \
                "comportamento esperado em todos os casos antes da entrega, incluindo a stamina."
        self.assertEqual(self.paths(brief)[0], "descobertas/stamina.md")

    def test_termo_citado_so_nos_detalhes_continua_aparecendo(self):
        self.corpus()
        self.record(response_id="longa", response="Texto longo.", notes=[{
            "categoria": "pendencias", "assunto": "auditoria", "titulo": "Auditoria",
            "resumo": "Pendente para o próximo ciclo.",
            "detalhes": "Parágrafo de contexto sem relação. " * 40 + "Afeta a stamina.",
        }])
        self.assertEqual(self.paths("stamina"),
                         ["descobertas/stamina.md", "pendencias/auditoria.md"])

    def test_palavras_comuns_do_pedido_nao_trazem_notas(self):
        self.corpus()
        self.assertEqual(self.paths("para que serve a tela de ajuda do sistema"), [])
        self.assertEqual(self.paths("fonte"), [])

    def test_minimo_de_termos_em_comum(self):
        self.corpus()
        self.assertEqual(self.paths("corrigir a sessão de login", min_terms=2),
                         ["descobertas/sessao-login.md"])
        self.assertEqual(self.paths("corrigir o cache do servidor", min_terms=2), [])
        self.assertEqual(self.paths("cache", min_terms=2), ["descobertas/cache.md"])

    def test_busca_por_prefixo(self):
        self.corpus()
        self.assertEqual(self.paths("esqu stam"), ["descobertas/stamina.md"])
        self.assertEqual(self.paths("entrada"), ["descobertas/cache.md"])
        self.assertEqual(self.paths("sta"), [])

    def test_gravacao_espera_o_leitor_soltar_o_arquivo(self):
        self.record()
        reader = (self.root / "decisoes" / "sessao-login.md").open(encoding="utf-8")
        timer = threading.Timer(0.1, reader.close)
        timer.start()
        self.addCleanup(timer.join)
        self.record(response_id="r2", response="Texto 2.",
                    notes=[{**NOTE, "resumo": "A sessão expira após 60 minutos."}])
        self.assertIn("60 minutos", self.memory.read("decisoes/sessao-login.md")[0])

    def test_indice_acompanha_edicao_e_exclusao(self):
        self.record()
        note = self.root / "decisoes" / "sessao-login.md"
        note.write_text("# Sessão\n\nAgora expira em duas horas.\n", encoding="utf-8")
        self.assertEqual(self.memory.search("duas horas")[0],
                         "Sessão | Agora expira em duas horas. | decisoes/sessao-login.md")
        note.unlink()
        self.assertEqual(self.memory.search("duas horas"), [])

    def test_indice_de_versao_anterior_e_refeito(self):
        self.record()
        with closing(sqlite3.connect(self.root / "indice.sqlite")) as db, db:
            db.executescript("""
                DROP TABLE files;
                DROP TABLE notes;
                PRAGMA user_version = 0;
                CREATE TABLE files (path TEXT PRIMARY KEY, stamp TEXT NOT NULL);
                CREATE VIRTUAL TABLE notes USING fts5(path UNINDEXED, title, summary, body);
                INSERT INTO files VALUES ('decisoes/apagada.md', 'x');
                INSERT INTO notes VALUES ('decisoes/apagada.md', 'Fantasma', 'login', 'login');
            """)
        self.assertEqual(self.paths("login"), ["decisoes/sessao-login.md"])
        self.assertEqual(self.paths("login"), ["decisoes/sessao-login.md"])

    def test_arquivo_fora_de_utf8_nao_interrompe_a_busca(self):
        self.record()
        (self.root / "descobertas").mkdir()
        (self.root / "descobertas" / "legado.md").write_bytes(b"# Legado\n\nSess\xe3o login antiga\n")
        paths = [line.rsplit(" | ", 1)[1] for line in self.memory.search("login")]
        self.assertIn("decisoes/sessao-login.md", paths)
        self.assertIn("descobertas/legado.md", paths)

    def test_indice_corrompido_e_refeito(self):
        self.record()
        (self.root / "indice.sqlite").write_bytes(b"isto nao e um banco sqlite " * 200)
        self.assertEqual(self.paths("login"), ["decisoes/sessao-login.md"])
        (self.root / "indice.sqlite").write_bytes(b"lixo " * 2000)
        self.record(response_id="r2", response="Texto 2.", notes=[{**NOTE, "assunto": "outra"}])
        self.assertEqual(len(self.paths("login")), 2)

    def test_busca_nao_espera_quem_esta_gravando(self):
        self.record()
        self.assertEqual(self.paths("login"), ["decisoes/sessao-login.md"])
        (self.root / "decisoes" / "nova.md").write_text("# Nova\n\nOutro login.\n", encoding="utf-8")
        with closing(sqlite3.connect(self.root / "indice.sqlite")) as writer:
            writer.execute("BEGIN IMMEDIATE")
            started = time.monotonic()
            self.assertEqual(self.paths("login"), ["decisoes/sessao-login.md"])
            self.assertLess(time.monotonic() - started, 6)
            writer.rollback()
        self.assertEqual(len(self.paths("login")), 2)

    def test_nota_com_nome_livre_e_encontrada_e_lida(self):
        self.record()
        folder = self.root / "descobertas"
        folder.mkdir()
        (folder / "Minha Nota (v2).md").write_text("# Livre\n\nLogin pelo SSO.\n", encoding="utf-8")
        (folder / "legado.md").write_bytes(b"# Legado\n\nSess\xe3o login antiga\n")
        for path in ("descobertas/Minha Nota (v2).md", "descobertas/legado.md"):
            self.assertIn(path, self.paths("login"))
            self.assertIn("ogin", self.memory.read(path)[0])
        with self.assertRaisesRegex(ValueError, "não encontrada"):
            self.memory.read("descobertas/ausente.md")

    def test_nota_grande_demais_fica_fora_do_indice(self):
        self.record()
        (self.root / "decisoes" / "enorme.md").write_text("# Enorme\n\n" + "login " * 200_000, encoding="utf-8")
        self.assertEqual(self.paths("login"), ["decisoes/sessao-login.md"])

    def test_prefixo_do_mesmo_termo_conta_uma_vez(self):
        self.corpus()
        self.assertEqual(self.paths("cach cache servidor", min_terms=2), [])
        self.assertEqual(self.paths("cache servidor sessão login", min_terms=2),
                         ["descobertas/sessao-login.md"])

    def test_pasta_de_categoria_que_aponta_para_fora_e_recusada(self):
        outside = TemporaryDirectory()
        self.addCleanup(outside.cleanup)
        (Path(outside.name) / "segredo.md").write_text("# Segredo\n\nLogin externo.\n", encoding="utf-8")
        link = self.root / "decisoes"
        try:
            os.symlink(outside.name, link, target_is_directory=True)
        except OSError:
            try:
                import _winapi
                _winapi.CreateJunction(outside.name, str(link))
            except (ImportError, OSError):
                self.skipTest("o sistema não permite criar o vínculo")
        self.addCleanup(lambda: os.rmdir(link) if os.name == "nt" else os.unlink(link))
        self.assertEqual(self.paths("login"), [])
        with self.assertRaisesRegex(ValueError, "fora dela"):
            self.record()
        with self.assertRaises(ValueError):
            self.memory.read("decisoes/segredo.md")
        self.assertEqual([path.name for path in Path(outside.name).iterdir()], ["segredo.md"])

    def test_leitura_paginada(self):
        response = "ação é ü\r\n" * 600
        self.record(response=response)
        pages, offset, more = [], 0, True
        while more:
            page, more = self.memory.read("respostas/w/impl/r1.txt", offset)
            pages.append(page)
            offset += len(page)
        self.assertEqual("".join(pages), response.replace("\r\n", "\n"))
        self.assertEqual(self.memory.read("respostas/w/impl/r1.txt", 10**6), ("", None))

    def test_leitura_recusa_caminhos_fora_da_memoria(self):
        self.record()
        for path in ("../memoria.py", "decisoes/../indice.sqlite", "indice.sqlite",
                     str(self.root / "decisoes" / "sessao-login.md"), "outra/sessao-login.md"):
            with self.subTest(path), self.assertRaises(ValueError):
                self.memory.read(path)

    def test_linha_de_comando(self):
        capture = {"run": "w", "agent": "impl", "response_id": "r1",
                   "response": "Texto integral.", "notes": [NOTE]}
        done = self.cli("registrar", stdin=json.dumps(capture).encode("utf-8"))
        self.assertEqual((done.returncode, done.stdout.decode("utf-8").strip()),
                         (0, "respostas/w/impl/r1.txt"))
        done = self.cli("buscar", "sessão")
        self.assertIn("decisoes/sessao-login.md", done.stdout.decode("utf-8"))
        done = self.cli("buscar", "sessão servidor", "--termos", "2")
        self.assertEqual(done.stdout.decode("utf-8").strip(), "")
        done = self.cli("buscar", "--", "- sessão")
        self.assertIn("decisoes/sessao-login.md", done.stdout.decode("utf-8"))
        done = self.cli("ler", "decisoes/sessao-login.md", "--tamanho", "20")
        self.assertIn("[continua em --offset 20]", done.stdout.decode("utf-8"))
        for payload in ({**capture, "response_id": "r2", "response": None},
                        {**capture, "response_id": "r3", "notes": [{"categoria": "decisoes"}]}):
            done = self.cli("registrar", stdin=json.dumps(payload).encode("utf-8"))
            error = done.stderr.decode("utf-8")
            self.assertEqual(done.returncode, 1)
            self.assertNotIn("Traceback", error)
        self.assertIn("Campo obrigatório ausente: 'assunto'", error)


if __name__ == "__main__":
    unittest.main()
