import { DatabaseSync } from "node:sqlite";
export function openDatabase(path) {
  const sqlite = new DatabaseSync(path);
  sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  return {
    migrate: (sql) => sqlite.exec(sql),
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      function bind(...args) {
        return {
          first: async () => statement.get(...args) || null,
          run: async () => statement.run(...args),
          all: async () => ({ results: statement.all(...args) }),
        };
      }
      return { bind, ...bind() };
    },
  };
}
