# Default curriculum: Mein Ilmihal / Moj ilmihal

Copied from the `ilmihal-web` project (`content/master/`, `site/js/graphics.js`,
`site/js/data/quran.js` → `quran.json`). German and Bosnian text; doctrine per
Ahl as-Sunna (Maturidi), worship per the Hanafi madhhab (Islamska zajednica).

After changing anything here, run:

```bash
pnpm ilmihal:build
```

It regenerates the illustrations in `apps/web/public/lessons/ilmihal/` and the
migration `supabase/migrations/20261021210000_ilmihal_default_curriculum.sql`.
For a content update after that migration has shipped, write a new migration
instead (`pnpm ilmihal:build supabase/migrations/<new-timestamp>_ilmihal_update.sql`):
`app.install_default_curriculum` upserts by `source_key`, so lesson ids (and
student progress) are kept.
