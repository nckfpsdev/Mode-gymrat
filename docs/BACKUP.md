# Backup, restauração e exclusão de dados

Hypertrophy OS é **local-first**: não há conta nem nuvem. Seus dados existem apenas no aparelho (SQLite privado no Android, IndexedDB no navegador) e nos backups que **você** exportar.

## Exportar

Configurações → Dados → **Exportar backup (JSON)**.

- Android: o arquivo é salvo em `Documentos/HypertrophyOS/hypertrophy-os-backup-AAAA-MM-DD.json`.
- Navegador: download pelo navegador.

O backup contém todas as coleções (perfil, metas, planos, alimentação, treinos, sono, check-ins, suplementos, medidas **e fotos de progresso**). Trate-o como documento de saúde sensível: não envie a terceiros e guarde em local protegido.

Formato:

```json
{ "app": "hypertrophy-os", "schemaVersion": 3, "exportedAt": "…", "data": { "profile": [...], "foodLogs": [...], ... } }
```

## Restaurar

Configurações → Dados → **Restaurar backup**.

1. O arquivo inteiro é validado contra os schemas (`src/domain/schemas.ts`) **antes** de qualquer alteração.
2. Se houver qualquer registro inválido, nada é alterado e os primeiros erros são exibidos.
3. Se válido, após confirmação, **todos** os dados atuais do aparelho são substituídos.
4. Backups de versões anteriores recebem as migrações pendentes após a restauração (ex.: um backup v2 ganha os produtos do catálogo v3). Backups de uma versão mais nova do app são recusados.

Para trocar de celular: exporte no antigo → copie o JSON → instale o APK no novo → restaure.

## Exportar CSV

Relatórios → **CSV**: um resumo diário (peso, macros, água, sono, check-in, treinos, cafeína) no período selecionado, com separador `;` e vírgula decimal (abre corretamente em planilhas pt-BR). Dias sem registro ficam vazios, nunca zero.

## Excluir tudo

Configurações → Dados → digite `EXCLUIR` → **Excluir tudo**. Apaga todos os registros e recria apenas a configuração inicial. Irreversível — exporte antes.

## Backup automático do Android

Desativado de propósito (`allowBackup=false` e `data_extraction_rules.xml`) para que dados de saúde não sejam copiados para a nuvem sem decisão explícita. A desinstalação do app apaga os dados — exporte antes.
