/**
 * Textos "Sobre a NeuraField" (NeuraHub, NeuraPartners e NeuraCollaborators).
 * Tudo num arquivo só para a equipe revisar e editar sem mexer no layout.
 * Fonte dos fatos: neuraflow/README.md e infrastructure/docs/roadmap.md.
 * REVISAR: benefícios de parceiros e colaboradores (não estavam documentados; escritos a partir do que a plataforma já oferece).
 */
export const SOBRE = {
  oQueFaz: {
    titulo: 'O que a NeuraField faz',
    texto: 'Automação com inteligência artificial para pequenos negócios e varejo. Atendimento, análise de dados e divulgação '
      + 'nas redes, feitos pela Neura, a IA da NF, e gerenciados num painel só, sem precisar configurar chave de API nem contratar um time técnico.',
  },
  hoje: {
    titulo: 'Como a NF se desenvolve hoje',
    texto: 'O foco até 31 de março de 2027 é a NeuraFlow: os três produtos abaixo, feitos e testados um de cada vez. '
      + 'A equipe trabalha com código revisado em pull request (nada vai direto para produção), tarefas organizadas no Trello '
      + 'e uma reunião semanal para decidir os próximos passos.',
    produtos: [
      ['NeuraBot', 'Agente de IA que atende seus clientes no WhatsApp e no Telegram, com as informações do seu negócio.'],
      ['NeuraSheet', 'Analisa dados, cria e organiza planilhas e gera relatórios automáticos. Recebe dados direto do seu site.'],
      ['NeuraWave', 'Planeja, escreve e agenda posts para Instagram e TikTok, e aprende com o que deu certo.'],
    ] as [string, string][],
  },
  objetivo: {
    titulo: 'Objetivo e onde queremos chegar',
    texto: 'Ser a plataforma onde o pequeno negócio resolve o operacional com IA: um produto para cada tarefa repetitiva, '
      + 'todos conversando entre si pela mesma memória.',
    etapas: [
      ['Agora', 'NeuraBot, NeuraSheet e NeuraWave prontos e estáveis.'],
      ['Próxima etapa', 'NeuraBan, organização Kanban no Trello e ferramentas parecidas, e novos produtos em avaliação.'],
      ['Futuro', 'NeuraStudios, voltado ao desenvolvimento de jogos.'],
    ] as [string, string][],
  },
  problema: {
    titulo: 'O problema que resolvemos',
    texto: 'O dono de um negócio pequeno responde cliente, cuida de planilha e posta nas redes, tudo ao mesmo tempo, e as ferramentas de IA '
      + 'que existem pedem conhecimento técnico, chaves de API e várias assinaturas separadas. A NF entrega isso pronto: você compra, '
      + 'diz como quer que a Neura trabalhe e acompanha tudo no NeuraManager.',
  },
  diferencial: {
    titulo: 'Nosso diferencial',
    itens: [
      ['Uma IA, vários produtos', 'A Neura do NeuraBot, da NeuraSheet e da NeuraWave pode compartilhar a mesma memória: o que uma aprende, as outras sabem.'],
      ['Pronto para usar', 'Nada de chave de API ou servidor para configurar. A IA já vem ligada.'],
      ['Feito para quem não é técnico', 'Linguagem simples, acessibilidade (leitura em voz alta, texto maior, alto contraste) e suporte que responde na hora.'],
      ['Seus dados sob controle', 'Você vê e apaga o que a Neura lembra, exporta seus dados e tem backups, 2FA e chaves de acesso.'],
      ['A NF usa o que vende', 'Nosso suporte é o NeuraBot, nossa divulgação é a NeuraWave e nossos números passam pela NeuraSheet.'],
    ] as [string, string][],
  },
  parceiro: {
    titulo: 'Como virar parceiro',
    passos: ['Envie o formulário do NeuraPartners contando quem você é e a parceria que imagina.',
      'A equipe responde e marca uma conversa para entender o encaixe.',
      'Combinada a parceria, sua empresa aparece na rede de parceiros e recebe acesso à integração.'],
    beneficios: [
      ['Visibilidade', 'Sua empresa na página NeuraPartners, vista por quem usa a plataforma.'],
      ['Integração', 'API Keys para conectar seu sistema aos produtos da NF, e conexões de dados da NeuraSheet.'],
      ['Canal direto', 'Contato direto com a equipe que constrói os produtos.'],
      ['Acesso antecipado', 'Conhecer e testar produtos novos, como o NeuraBan, antes do lançamento.'],
    ] as [string, string][],
  },
  colaborador: {
    titulo: 'Como virar colaborador',
    passos: ['Mande uma mensagem pelo suporte (botão "Ajuda") dizendo sua área e o que você quer construir.',
      'Uma conversa com a equipe para conhecer você e apresentar o projeto.',
      'Você entra no GitHub e no Trello da NF e começa por uma tarefa pequena, com revisão.'],
    beneficios: [
      ['Produto real', 'Trabalhar em IA aplicada que pessoas usam de verdade: atendimento, dados e marketing.'],
      ['Aprender com revisão', 'Todo código passa por pull request e revisão, um jeito profissional de trabalhar desde o começo.'],
      ['Portfólio', 'Seu nome e seu trabalho no NeuraCollaborators.'],
      ['Participar das decisões', 'Reunião semanal onde a equipe decide os próximos passos juntos.'],
    ] as [string, string][],
  },
};
