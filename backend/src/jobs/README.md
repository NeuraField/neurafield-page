# jobs/
Tarefas agendadas do backend. Ligue com `TAREFAS=true` no `.env` (em uma instância só).

- `tarefas.js` — roda 1 min depois de subir e depois a cada 24 h:
  - **backups**: cópia automática dos dados de quem tem plano (Essencial guarda 7 dias, Core 30).
  - **metricasNF**: manda os números do dia da NF para a NeuraSheet da própria NF
    (`NF_METRICAS_URL` + `NF_METRICAS_TOKEN`, de uma fonte de "entrada" criada no NeuraManager).
