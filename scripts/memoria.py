import argparse
from contextlib import closing
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import sys
from tempfile import NamedTemporaryFile


CATEGORIES = ("decisoes", "descobertas", "pendencias", "resultados")


def slug(value):
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,79}", value) or re.fullmatch(
        r"con|prn|aux|nul|(?:com|lpt)[0-9]", value
    ):
        raise ValueError(f"Identificador inválido: {value}")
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
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


class Memory:
    def __init__(self, root):
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def connect(self):
        db = sqlite3.connect(self.root / "indice.sqlite", timeout=15)
        db.executescript("""
            CREATE TABLE IF NOT EXISTS files (
                path TEXT PRIMARY KEY, stamp TEXT NOT NULL
            );
            CREATE VIRTUAL TABLE IF NOT EXISTS notes USING fts5(
                path UNINDEXED, title, summary, body,
                tokenize='unicode61 remove_diacritics 2'
            );
        """)
        return db

    def record(self, *, run, agent, response_id, response, notes):
        source = Path("respostas", slug(run), slug(agent), slug(response_id) + ".txt")
        response_key = hashlib.sha256(source.as_posix().encode("utf-8")).hexdigest()
        receipt = self.root / "resultados" / f"resposta-{response_key}.md"
        changes = {}
        for note in notes:
            category = note["categoria"]
            if category not in CATEGORIES:
                raise ValueError(f"Categoria inválida: {category}")
            path = Path(category, slug(note["assunto"]) + ".md")
            if path in changes or self.root / path == receipt:
                raise ValueError(f"Assunto repetido na captura: {path}")
            title = one_line(note["titulo"], 120)
            summary = one_line(note["resumo"], 160)
            if not title or not summary:
                raise ValueError("Título e resumo são obrigatórios")
            changes[path] = (
                f"# {title}\n\n{summary}\n\n{note.get('detalhes', '').strip()}\n\n"
                f"## Fonte\n\n{source.as_posix()}\n"
            )
        summaries = [body.splitlines()[2] for body in changes.values()]
        preview = one_line(" ".join(summaries) or response, 160)
        related = "\n".join(f"- [[{path.with_suffix('').as_posix()}]]" for path in changes)
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            raw = self.root / source
            if raw.exists() and raw.read_bytes() != response.encode("utf-8"):
                raise ValueError("Esse ID já identifica outra resposta")
            if raw.exists() and receipt.exists():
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

    def search(self, query, limit=4):
        terms = re.findall(r"[^\W_]+", query)[:12]
        if not terms:
            return []
        match = " OR ".join(f'"{term}"' for term in terms)
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            indexed = dict(db.execute("SELECT path, stamp FROM files"))
            for category in CATEGORIES:
                for note in (self.root / category).glob("*.md"):
                    if not note.is_file() or note.is_symlink():
                        continue
                    path = note.relative_to(self.root).as_posix()
                    stat = note.stat()
                    stamp = f"{stat.st_mtime_ns}:{stat.st_size}:{stat.st_ino}"
                    if indexed.pop(path, None) == stamp:
                        continue
                    contents = note.read_text(encoding="utf-8-sig")
                    lines = [line.strip() for line in contents.splitlines() if line.strip()]
                    title = lines[0].lstrip("# ") if lines else note.stem
                    summary = lines[1] if len(lines) > 1 else ""
                    db.execute("DELETE FROM notes WHERE path = ?", (path,))
                    db.execute("INSERT INTO notes VALUES (?, ?, ?, ?)",
                               (path, title, summary, contents))
                    db.execute("INSERT OR REPLACE INTO files VALUES (?, ?)", (path, stamp))
            for path in indexed:
                db.execute("DELETE FROM notes WHERE path = ?", (path,))
                db.execute("DELETE FROM files WHERE path = ?", (path,))
            rows = db.execute(
                """SELECT path, title, summary FROM notes WHERE notes MATCH ?
                   ORDER BY bm25(notes, 0, 6, 3, 1), path LIMIT ?""",
                (match, max(1, min(limit, 10))),
            )
            return [
                f"{one_line(title, 80)} | {one_line(summary, 160)} | {path}"
                for path, title, summary in rows
            ]

    def read(self, path, offset=0, size=1600):
        path = Path(path)
        if path.anchor or len(path.parts) not in (2, 4):
            raise ValueError("Use um caminho retornado pela memória")
        if len(path.parts) == 2 and path.parts[0] in CATEGORIES and path.suffix == ".md":
            slug(path.stem)
        elif len(path.parts) == 4 and path.parts[0] == "respostas" and path.suffix == ".txt":
            for part in (*path.parts[1:3], path.stem):
                slug(part)
        else:
            raise ValueError("Caminho fora das categorias da memória")
        target = (self.root / path).resolve()
        if not target.is_relative_to(self.root):
            raise ValueError("Caminho fora da memória")
        offset, size = max(0, offset), max(1, min(4000, size))
        with target.open(encoding="utf-8-sig") as handle:
            while offset:
                skipped = handle.read(min(offset, 4096))
                if not skipped:
                    return "", None
                offset -= len(skipped)
            page = handle.read(size + 1)
        return page[:size], len(page) > size


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("registrar")
    search = commands.add_parser("buscar")
    search.add_argument("query")
    search.add_argument("--limite", type=int, default=4)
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
            print("\n".join(memory.search(args.query, args.limite)))
        else:
            page, more = memory.read(args.path, args.offset, args.tamanho)
            print(page, end="")
            if more:
                print(f"\n[continua em --offset {max(0, args.offset) + len(page)}]")
    except (OSError, ValueError, KeyError, TypeError, sqlite3.Error) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
