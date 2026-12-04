import argparse
from contextlib import closing
import hashlib
import json
from pathlib import Path
import re
import sqlite3
from stat import S_ISREG
import sys
from tempfile import NamedTemporaryFile
import time
import unicodedata


CATEGORIES = ("decisoes", "descobertas", "pendencias", "resultados")
RECEIPTS = "resultados/resposta-"
SOURCE_SECTION = "\n## Fonte"
INDEX = "indice.sqlite"
INDEX_VERSION = 1
MAX_NOTE_BYTES = 1_000_000
MAX_CANDIDATES = 200
SEARCH_LOCK_SECONDS = 2
INDEX_BUDGET_SECONDS = 4
STOPWORDS = frozenset("""
    a o e as os um uma uns umas de do da dos das em no na nos nas por para pra com sem sob sobre
    entre ate que se como quando onde qual quais quem porque pois mas ou nem ja nao sim tambem
    muito muita muitos muitas mais menos so apenas este esta estes estas esse essa esses essas
    isto isso aquele aquela aquilo meu minha seu sua nosso nossa ele ela eles elas eu tu voce
    voces me te lhe ao aos pela pelo pelas pelos num numa ser estar ter haver foi era sao estao
    tem tinha vai vou fazer faz faco fazendo feito pode podem ha
    the of to in on for with and or is are be this that it at by an from
""".split())


def fold(value):
    decomposed = unicodedata.normalize("NFD", value.lower())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


def words(value):
    return re.findall(r"[^\W_]+", fold(value))


def slug(value):
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,79}", value) or re.fullmatch(
        r"con|prn|aux|nul|(?:com|lpt)[0-9]", value
    ):
        raise ValueError(f"Identificador inválido: {value}")
    return value


def text(value, name):
    if not isinstance(value, str):
        raise ValueError(f"O campo {name} deve ser texto")
    return value


def one_line(value, size):
    value = " ".join(value.split())
    return value if len(value) <= size else value[:size - 1] + "…"


def atomic_write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            handle.write(value.encode("utf-8"))
            handle.close()
            for attempt in range(5):
                try:
                    temporary.replace(path)
                    break
                except PermissionError:
                    if attempt == 4:
                        raise
                    time.sleep(0.05 * (attempt + 1))
        finally:
            temporary.unlink(missing_ok=True)


class Memory:
    def __init__(self, root):
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def folder(self, name):
        path = self.root / name
        if path.exists() and path.resolve() != path:
            raise ValueError(f"A pasta {name} da memória aponta para fora dela")
        return path

    def open_index(self, timeout):
        db = sqlite3.connect(self.root / INDEX, timeout=timeout)
        try:
            db.execute("PRAGMA trusted_schema = OFF")
            if db.execute("PRAGMA user_version").fetchone()[0] != INDEX_VERSION:
                db.executescript(f"""
                    DROP TABLE IF EXISTS files;
                    DROP TABLE IF EXISTS notes;
                    PRAGMA user_version = {INDEX_VERSION};
                """)
            db.executescript("""
                CREATE TABLE IF NOT EXISTS files (
                    path TEXT PRIMARY KEY, stamp TEXT NOT NULL
                );
                CREATE VIRTUAL TABLE IF NOT EXISTS notes USING fts5(
                    path UNINDEXED, title, summary, body,
                    tokenize='unicode61 remove_diacritics 2'
                );
            """)
            db.execute("SELECT count(*) FROM files").fetchone()
        except BaseException:
            db.close()
            raise
        return db

    def connect(self, timeout=15):
        try:
            return self.open_index(timeout)
        except sqlite3.OperationalError as error:
            if "locked" in str(error) or "busy" in str(error):
                raise
        except sqlite3.DatabaseError:
            pass
        (self.root / INDEX).unlink(missing_ok=True)
        return self.open_index(timeout)

    def record(self, *, run, agent, response_id, response, notes=()):
        text(response, "response")
        source = Path("respostas", slug(run), slug(agent), slug(response_id) + ".txt")
        response_key = hashlib.sha256(source.as_posix().encode("utf-8")).hexdigest()
        receipt = self.root / "resultados" / f"resposta-{response_key[:16]}.md"
        legacy = receipt.with_name(f"resposta-{response_key}.md")
        changes = {}
        for note in notes:
            if not isinstance(note, dict):
                raise ValueError("Cada nota deve ser um objeto")
            category = note["categoria"]
            if category not in CATEGORIES:
                raise ValueError(f"Categoria inválida: {category}")
            path = Path(category, slug(note["assunto"]) + ".md")
            if path in changes:
                raise ValueError(f"Assunto repetido na captura: {path}")
            if path.as_posix().startswith(RECEIPTS):
                raise ValueError(f"Assunto reservado aos registros de resposta: {path}")
            title = one_line(text(note["titulo"], "titulo"), 120)
            summary = one_line(text(note["resumo"], "resumo"), 160)
            if not title or not summary:
                raise ValueError("Título e resumo são obrigatórios")
            details = text(note.get("detalhes", ""), "detalhes").strip()
            changes[path] = (
                f"# {title}\n\n{summary}\n\n{details}\n\n"
                f"## Fonte\n\n{source.as_posix()}\n"
            )
        summaries = [body.splitlines()[2] for body in changes.values()]
        preview = one_line(" ".join(summaries) or response, 160)
        related = "\n".join(f"- [[{path.with_suffix('').as_posix()}]]" for path in changes)
        for name in {"respostas", "resultados", *(path.parts[0] for path in changes)}:
            self.folder(name)
        raw = self.root / source
        if not raw.parent.resolve().is_relative_to(self.root):
            raise ValueError("A pasta de respostas da memória aponta para fora dela")
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if raw.exists() and raw.read_bytes() != response.encode("utf-8"):
                raise ValueError("Esse ID já identifica outra resposta")
            if raw.exists() and (receipt.exists() or legacy.exists()):
                return source.as_posix()
            if not raw.exists():
                atomic_write(raw, response)
            for path, body in changes.items():
                atomic_write(self.root / path, body)
            atomic_write(receipt, (
                f"# Resposta de {agent} ({run}/{response_id})\n\n{preview}\n\n"
                f"## Assuntos\n\n{related}\n\n## Fonte\n\n{source.as_posix()}\n"
            ))
        return source.as_posix()

    def search(self, query, limit=4, relevance=0.15, min_terms=1):
        terms = [term for term in dict.fromkeys(words(query))
                 if len(term) > 1 and term not in STOPWORDS][:64]
        if not terms:
            return []
        counted = [term for term in terms if not any(
            other != term and len(term) > 3 and other.startswith(term) for other in terms)]
        required = max(1, min(min_terms, len(counted)))

        def shared(body):
            found = set(words(body.rpartition(SOURCE_SECTION)[0] or body))
            return sum(term in found or (len(term) > 3 and any(word.startswith(term) for word in found))
                       for term in counted)

        match = " OR ".join(f'"{term}"' + "*" * (len(term) > 3) for term in terms)
        with closing(self.connect(SEARCH_LOCK_SECONDS)) as db, db:
            try:
                db.execute("BEGIN IMMEDIATE")
                self.refresh(db)
            except sqlite3.OperationalError as error:
                if "locked" not in str(error) and "busy" not in str(error):
                    raise
            rows = db.execute(
                """SELECT path, title, summary, body, bm25(notes) FROM notes
                   WHERE notes MATCH ?
                   ORDER BY path LIKE 'resultados/resposta-%',
                            bm25(notes, 0, 6, 3, 1), path
                   LIMIT ?""",
                (match, MAX_CANDIDATES),
            ).fetchall()
            rows = [row for row in rows if shared(row[3]) >= required]
            floor = min((row[4] for row in rows), default=0) * max(0, min(relevance, 1))
            results, sources = [], set()
            for path, title, summary, body, score in rows:
                if score > floor:
                    continue
                source = body.rstrip().rpartition("\n")[2]
                if not path.startswith(RECEIPTS):
                    sources.add(source)
                elif source in sources:
                    continue
                results.append(f"{one_line(title, 80)} | {one_line(summary, 160)} | {path}")
                if len(results) == max(1, min(limit, 10)):
                    break
            return results

    def refresh(self, db):
        deadline = time.monotonic() + INDEX_BUDGET_SECONDS
        indexed = {path: (rowid, stamp) for path, rowid, stamp
                   in db.execute("SELECT path, rowid, stamp FROM files")}
        for category in CATEGORIES:
            try:
                notes = sorted(self.folder(category).glob("*.md"))
            except (OSError, ValueError):
                continue
            for note in notes:
                path = note.relative_to(self.root).as_posix()
                rowid, old_stamp = indexed.pop(path, (None, None))
                try:
                    stat = note.lstat()
                    if not S_ISREG(stat.st_mode) or stat.st_size > MAX_NOTE_BYTES:
                        if rowid is not None:
                            indexed[path] = (rowid, old_stamp)
                        continue
                    stamp = f"{stat.st_mtime_ns}:{stat.st_size}:{stat.st_ino}"
                    if old_stamp == stamp or time.monotonic() > deadline:
                        continue
                    contents = note.read_text(encoding="utf-8-sig", errors="replace")
                except OSError:
                    continue
                lines = [line.strip() for line in contents.splitlines() if line.strip()]
                title = lines[0].lstrip("# ") if lines else note.stem
                summary = lines[1] if len(lines) > 1 else ""
                db.execute("DELETE FROM notes WHERE rowid = ?", (rowid,))
                rowid = db.execute("INSERT OR REPLACE INTO files VALUES (?, ?)",
                                   (path, stamp)).lastrowid
                db.execute("INSERT INTO notes(rowid, path, title, summary, body)"
                           " VALUES (?, ?, ?, ?, ?)", (rowid, path, title, summary, contents))
        for path, (rowid, _) in indexed.items():
            db.execute("DELETE FROM notes WHERE rowid = ?", (rowid,))
            db.execute("DELETE FROM files WHERE path = ?", (path,))

    def read(self, path, offset=0, size=1600):
        path = Path(path)
        if path.anchor or len(path.parts) not in (2, 4):
            raise ValueError("Use um caminho retornado pela memória")
        if len(path.parts) == 2 and path.parts[0] in CATEGORIES and path.suffix == ".md":
            if ":" in path.name:
                raise ValueError("Use um caminho retornado pela memória")
        elif len(path.parts) == 4 and path.parts[0] == "respostas" and path.suffix == ".txt":
            for part in (*path.parts[1:3], path.stem):
                slug(part)
        else:
            raise ValueError("Caminho fora das categorias da memória")
        target = (self.root / path).resolve()
        if not target.is_relative_to(self.root):
            raise ValueError("Caminho fora da memória")
        offset, size = max(0, offset), max(1, min(4000, size))
        if not target.is_file():
            raise ValueError("Nota não encontrada na memória")
        with target.open(encoding="utf-8-sig", errors="replace") as handle:
            while offset:
                skipped = handle.read(min(offset, 4096))
                if not skipped:
                    return "", None
                offset -= len(skipped)
            page = handle.read(size + 1)
        return page[:size], len(page) > size


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("registrar")
    search = commands.add_parser("buscar")
    search.add_argument("query")
    search.add_argument("--limite", type=int, default=4)
    search.add_argument("--relevancia", type=float, default=0.15)
    search.add_argument("--termos", type=int, default=1)
    read = commands.add_parser("ler")
    read.add_argument("path")
    read.add_argument("--offset", type=int, default=0)
    read.add_argument("--tamanho", type=int, default=1600)
    args = parser.parse_args()
    try:
        memory = Memory(args.root)
        if args.command == "registrar":
            print(memory.record(**json.loads(sys.stdin.buffer.read())))
        elif args.command == "buscar":
            print("\n".join(memory.search(args.query, args.limite, args.relevancia, args.termos)))
        else:
            page, more = memory.read(args.path, args.offset, args.tamanho)
            print(page, end="")
            if more:
                print(f"\n[continua em --offset {max(0, args.offset) + len(page)}]")
    except KeyError as error:
        parser.exit(1, f"Campo obrigatório ausente: {error}\n")
    except (OSError, ValueError, TypeError, sqlite3.Error) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
