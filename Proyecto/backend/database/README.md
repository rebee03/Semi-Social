# Base de datos

`schema.sql` contiene el esquema completo para crear una base nueva. Usa el esquema
`semi_social_g12`, igual que el backend y las migraciones incrementales.

```bash
psql "$DATABASE_URL" -f database/schema.sql
```

Para una base existente se recomienda ejecutar `npm run db:migrate`, que aplica solamente
las migraciones pendientes y respeta `DB_SCHEMA`.
