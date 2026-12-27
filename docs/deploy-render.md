# API do site no Render e banco no Neon: limites grátis e o que fazer quando para

> Números conferidos em 26/12/2026 nas páginas oficiais: [Render grátis](https://render.com/docs/free),
> [preços do Render](https://render.com/pricing) e [planos do Neon](https://neon.com/docs/introduction/plans).
> Eles mudam: confira antes de decidir.

## Resumo

| | O que é de graça | O que acontece quando acaba |
|---|---|---|
| **Render** (as duas APIs) | 750 horas por mês, **somando todos os serviços** da conta | **Todas** as APIs grátis param até o dia 1º |
| **Neon** (o banco) | 100 "CU-horas" por mês em cada projeto | O banco daquele projeto para até o próximo ciclo |

Nos dois casos **nada é apagado**. O serviço volta sozinho quando o mês vira, ou na hora se você passar para o plano pago.

## Render: como as horas são gastas

- Um mês de 31 dias tem **744 horas**. A API do site fica acordada o mês todo (o UptimeRobot chama a cada 5 minutos),
  então ela sozinha gasta quase tudo: **sobram 6 horas** para a neura-api.
- A neura-api dorme depois de 15 minutos sem uso. Cada vez que alguém abre o NeuraManager, um cliente escreve para um bot
  ou o backup roda, ela acorda e fica pelo menos 15 minutos ligada.
- Com 1 hora por dia de neura-api, as horas acabam por volta do dia 30. Com 4 horas por dia, por volta do dia 26. Com um
  bot atendendo o dia inteiro, por volta do dia 15.

**Onde ver:** Render → **Billing** → uso do mês. Olhe toda semana.

**O que fazer, do melhor para o provisório:**

1. **Pagar só a neura-api** (menor plano pago: US$ 7 por mês, perto de R$ 41 com imposto). Ela deixa de dormir e de
   gastar as horas grátis, os bots respondem sem atraso e os posts saem na hora. A API do site continua no grátis, com
   as 744 horas dela. É em Render → neura-api → **Settings → Instance Type**.
2. **Enquanto não pagar:** nunca coloque a neura-api no UptimeRobot e, se as horas estiverem no fim, **pause o monitor da
   API do site**. Ela passa a dormir à noite e gasta muito menos (a primeira visita depois disso espera cerca de 1 minuto).

## Neon: como as CU-horas são gastas

- No tamanho mínimo (0,25 CU), 100 CU-horas dão **400 horas** de banco ligado. Um mês tem 744.
- O banco dorme sozinho depois de **5 minutos sem nenhuma consulta**. O segredo é deixar ele dormir: se algo consultar o
  banco a cada 5 minutos, ele nunca dorme e a cota acaba por volta do **dia 17**.
- Era isso que acontecia: o `/health` antigo consultava o banco, e o UptimeRobot chama o `/health` a cada 5 minutos.
  **Agora o `/health` não toca no banco.**

**Regras para não gastar à toa**

- O UptimeRobot vigia só `/health`. **Nunca** aponte um monitor para `/health/banco`.
- Não aumente a frequência das tarefas automáticas (hoje, uma rodada a cada 6 horas).
- O banco do site e o da neura-api ficam melhor em **projetos separados** no Neon: a cota é por projeto.

**Onde ver:** Neon → o projeto → **Usage** (CU-hours).

**O que fazer se acabar:** passar o projeto para o plano **Launch**. Não tem mensalidade mínima: cobra US$ 0,106 por
CU-hora usada. Com uso leve são poucos dólares por mês; ligado direto no tamanho mínimo, perto de US$ 20.

## O site parou. E agora?

1. Abra `https://neurafield-api-fc01.onrender.com/health`.

| O que aparece | O que é | O que fazer |
|---|---|---|
| Nada, fica carregando por mais de 2 minutos, ou "Service Suspended" | A API não está rodando | Render → **Billing** (horas) e **Logs** |
| `"status":"iniciando"` | Acabou de subir e está falando com o banco | Espere 1 minuto |
| `"status":"sem_banco"` | A API está no ar, o banco não responde | Neon → **Usage** e **Monitoring** |
| `"status":"online"` | API e banco estavam bem quando ela subiu | Abra `/health/banco` **uma vez** para testar o banco agora |

2. `/health/banco` consulta o banco de verdade e mostra o motivo. O código `53000` costuma ser cota esgotada; `28P01` é
   senha do banco errada (alguém trocou no Neon e não atualizou `DATABASE_URL` no Render).
3. Voltou o banco? **Não precisa reiniciar**: a API tenta de novo sozinha, no máximo a cada 5 minutos.

Se o banco ficar mais de 10 minutos sem responder, a API manda um e-mail para os endereços de `ADMIN_EMAILS` (no máximo
um a cada 6 horas; precisa de `RESEND_API_KEY`).

## Antes de mudar o render.yaml

O Render relê o arquivo a cada push que muda ele. Onde houver `value:`, ele **troca o que está no painel** pelo que está no
arquivo. Por isso `CORS_ORIGIN`, `FRONTEND_URL` e `EMAIL_FROM` são `sync: false`: quem manda é o painel. Os valores certos:

- `FRONTEND_URL` = `https://neurafield.com.br`
- `CORS_ORIGIN` = `https://neurafield.com.br` (mais o endereço da NeuraMetrics, se estiver no ar, separado por vírgula)
- `EMAIL_FROM` = o remetente do domínio verificado no Resend

Depois de publicar, abra **Logs**: se `FRONTEND_URL` e `CORS_ORIGIN` não combinarem, aparece um aviso logo no começo.
Variável `sync: false` criada depois do primeiro deploy **não é pedida** pelo Render: acrescente à mão em **Environment**.

## Se uma atualização do banco (migration) falhar

- **Erro no comando SQL:** a API encerra e o Render mantém a versão anterior no ar. Veja o motivo em **Logs**.
- **Banco fora do ar:** a API sobe, responde "O site está voltando" e aplica a atualização assim que o banco voltar.
