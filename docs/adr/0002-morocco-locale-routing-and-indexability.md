# Locale-prefixed Morocco routes with explicit indexability

Morocco public URLs are namespaced by published locale (`/fr`, `/ar`) inside one Country Application, and programmatic city × category combinations resolve only when both slugs are known. They stay `noindex` until quality rules promote them, so filter and search URLs cannot become a second canonical landing page for the same intent.

## Considered options

- Keeping the homepage at `/` while prefixing only inner routes was rejected because it splits the canonical tree and weakens hreflang.
- Generating every city × service URL at build time was rejected because it creates thin crawl space before real Country Data exists.
- Scoping professional or company profiles by city or specialty was rejected because those attributes change and would break stable canonical URLs.
