export const locales = ["en", "pt", "es", "fr"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";
export const localeCookieName = "poe2ai-locale";

export const localeLabels: Record<Locale, string> = {
  en: "English",
  pt: "Portugues",
  es: "Espanol",
  fr: "Francais",
};

export function isLocale(value: string | undefined | null): value is Locale {
  return locales.includes(value as Locale);
}

export const dictionaries = {
  en: {
    common: {
      appName: "Path of Exile 2 AI",
      openInChatGPT: "Open in ChatGPT",
      dashboard: "Dashboard",
      signIn: "Sign in",
      signOut: "Sign out",
      connectAccount: "Connect account",
      myDashboard: "My dashboard",
      language: "Language",
      loading: "Loading...",
      working: "Working...",
      unknown: "Unknown",
    },
    metadata: {
      title: "PoE2 AI — Ask AI About Your Path of Exile 2 Build",
      description:
        "Connect your PoE2 account and get AI-powered build advice, item analysis, and farming tips based on your real characters.",
    },
    home: {
      badge: "Path of Exile 2 + ChatGPT",
      headlinePrefix: "Your personal",
      headlineHighlight: "build guide",
      heroBody:
        "Connect your PoE2 account and ask AI about builds, items, and farming with answers based on your real character.",
      questionEyebrow: "What you can ask",
      questionTitle: "Real questions, answers from your character",
      stepEyebrow: "How it works",
      stepTitle: "In 3 steps",
      ctaEyebrow: "Ready to play better?",
      ctaTitle: "Connect and ask now",
      ctaBody: "Connect your account once. AI handles the rest.",
      demoEyebrow: "See it in action",
      demoTitle: "Ask while you play",
      demoUserLabel: "You",
      demoAiLabel: "PoE2 AI",
      demoUserMessage: "What's the next item I should upgrade in my build?",
      demoAiMessage:
        "Your Helmet is the priority — your Evasion is too low for your level and your Elemental Resistances aren't capped. Look for a high Evasion base with 500+ Evasion Rating, 70+ Life, and two Resistance mods to cap your Fire and Cold.",
      demoUserMessage2: "How can I increase my Poison damage?",
      demoAiMessage2:
        "Add Heightened Toxicity support to your main skill — it multiplies Poison damage per stack. Pair it with a Chaos DoT Multiplier belt and Virulent Arrows if you're on a bow build.",
      footer: "Not affiliated with Grinding Gear Games. Path of Exile 2 is a registered trademark of GGG.",
      privacyLink: "Privacy Policy",
      exampleQuestions: [
        "What is the next step to improve my build?",
        "Which items should I prioritize for my Monk?",
        "Where can I farm Chaos Orbs efficiently?",
        "Can my character handle T15 maps?",
        "What is the best passive tree for fire damage?",
        "How can I improve defense without losing DPS?",
      ],
      steps: [
        {
          number: "01",
          title: "Connect your account",
          body: "Authorize access to your Path of Exile 2 account with one click. Your data stays secure.",
        },
        {
          number: "02",
          title: "Open ChatGPT",
          body: "Use the PoE2 AI assistant directly in ChatGPT, already configured with your characters and items.",
        },
        {
          number: "03",
          title: "Ask anything",
          body: "Builds, farming, items, passives: AI answers using your real character.",
        },
      ],
    },
    login: {
      title: "Sign in",
      body: "Connect your account to access the dashboard and start the GGG OAuth flow.",
      mockSignIn: "Sign in as MockExile",
      mockMode: "Mock mode active - no Supabase required",
    },
    auth: {
      email: "Email",
      password: "Password",
      createAccount: "Create account",
      createNewAccount: "Create a new account",
      alreadyHaveAccount: "I already have an account",
      confirmEmail: "Check your email to confirm your account, then sign in.",
    },
    dashboard: {
      gggConnection: "GGG Connection",
      checking: "Checking...",
      connected: "Connected",
      disconnected: "Disconnected",
      account: "Account",
      gggId: "GGG ID",
      scopes: "Scopes",
      connectGgg: "Connect GGG",
      disconnect: "Disconnect",
      refresh: "Refresh",
      refreshStatus: "Refresh status",
      disconnectedMessage: "GGG account disconnected.",
      unableToDisconnect: "Unable to disconnect.",
      unableToLoadCharacters: "Unable to load characters.",
      characters: "Characters",
      unnamedCharacter: "Unnamed character",
      unknownClass: "Unknown class",
      unknownLeague: "Unknown league",
      level: "Lv",
      noCharacters: "No characters returned by the GGG API yet.",
      connectToList: "Connect your GGG account to list characters.",
    },
    privacy: {
      title: "Privacy Policy",
      lastUpdated: "Last updated: May 16, 2026",
      sections: [
        {
          title: "What This App Does",
          paragraphs: [
            "Path of Exile 2 AI connects your Supabase-authenticated app account to your Grinding Gear Games account using official OAuth. The app exposes limited API endpoints so a configured GPT can help analyze your Path of Exile account and character data.",
            "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.",
          ],
        },
        {
          title: "Information We Store",
          paragraphs: [
            "We may store your app account email, Supabase user id, GGG account id/name, OAuth scopes, connection timestamps, and encrypted OAuth access/refresh tokens. Tokens are encrypted server-side before they are stored.",
          ],
        },
        {
          title: "Information We Do Not Collect",
          paragraphs: [
            "We do not ask for or store your Path of Exile password, POESESSID, browser cookies, or browser session data. We do not return OAuth tokens to the browser or to GPT Actions.",
          ],
        },
        {
          title: "How GPT Actions Use Data",
          paragraphs: [
            "When you use the configured GPT, it can call this app's API to retrieve safe account summaries, character lists, and character details from official GGG APIs. The GPT receives only the JSON returned by these endpoints and never receives stored OAuth tokens.",
          ],
        },
        {
          title: "Data Sharing",
          paragraphs: [
            "Data is shared only with service providers needed to operate the app, including Supabase, Vercel, OpenAI GPT Actions, and Grinding Gear Games APIs. We do not sell personal data.",
          ],
        },
        {
          title: "Disconnecting",
          paragraphs: [
            "You can disconnect your GGG account from the dashboard. Disconnecting deactivates the saved connection and clears the stored token fields for that connection.",
          ],
        },
        {
          title: "Security",
          paragraphs: [
            "We use server-side token encryption, Supabase Row Level Security, server-only service-role access for sensitive tables, and rate limiting for API endpoints. No security system is perfect, but the app is designed to keep GGG tokens out of frontend and GPT responses.",
          ],
        },
        {
          title: "Contact",
          paragraphs: [
            "For privacy or security requests, contact the app operator using the support channel or email published with this deployment.",
          ],
        },
      ],
    },
    notFound: {
      title: "Page not found",
      body: "This route is not part of the Path of Exile 2 AI bridge.",
      backHome: "Back home",
    },
  },
  pt: {
    common: {
      appName: "Path of Exile 2 AI",
      openInChatGPT: "Abrir no ChatGPT",
      dashboard: "Dashboard",
      signIn: "Entrar",
      signOut: "Sair",
      connectAccount: "Conectar conta",
      myDashboard: "Meu dashboard",
      language: "Idioma",
      loading: "Carregando...",
      working: "Processando...",
      unknown: "Desconhecido",
    },
    metadata: {
      title: "PoE2 AI — Pergunte à IA Sobre Sua Build de Path of Exile 2",
      description:
        "Conecte sua conta PoE2 e receba conselhos de build, análise de itens e dicas de farm baseadas nos seus personagens reais.",
    },
    home: {
      badge: "Path of Exile 2 + ChatGPT",
      headlinePrefix: "Seu guia de",
      headlineHighlight: "build pessoal",
      heroBody:
        "Conecte sua conta PoE2 e pergunte a IA sobre builds, itens e farm com respostas baseadas no seu personagem real.",
      questionEyebrow: "O que voce pode perguntar",
      questionTitle: "Perguntas reais, respostas do seu personagem",
      stepEyebrow: "Como funciona",
      stepTitle: "Em 3 passos",
      ctaEyebrow: "Pronto para jogar melhor?",
      ctaTitle: "Conecte e pergunte agora",
      ctaBody: "Conecte sua conta uma vez. A IA cuida do resto.",
      demoEyebrow: "Veja em ação",
      demoTitle: "Pergunte enquanto joga",
      demoUserLabel: "Você",
      demoAiLabel: "PoE2 AI",
      demoUserMessage: "Qual o próximo item que devo trocar na minha build?",
      demoAiMessage:
        "O Helmet é a prioridade — sua Evasão está baixa para o nível e suas Resistências Elementais estão fora do cap. Busque uma base de alta Evasão com 500+ de Evasion Rating, 70+ de Vida e dois mods de Resistência para capar Fogo e Frio.",
      demoUserMessage2: "Como posso aumentar meu dano de Poison?",
      demoAiMessage2:
        "Adicione o suporte Heightened Toxicity na habilidade principal — multiplica dano de Poison por pilha. Combine com cinto de Multiplicador de DoT de Caos e Virulent Arrows em build de arco.",
      footer: "Nao afiliado a Grinding Gear Games. Path of Exile 2 e marca registrada da GGG.",
      privacyLink: "Politica de Privacidade",
      exampleQuestions: [
        "Qual o proximo passo para evoluir minha build?",
        "Quais itens devo priorizar para meu Monk?",
        "Onde farmar Chaos Orbs com eficiencia?",
        "Meu personagem aguenta mapas T15?",
        "Qual a melhor arvore de passivas para dano de fogo?",
        "Como melhorar minha defesa sem perder DPS?",
      ],
      steps: [
        {
          number: "01",
          title: "Conecte sua conta",
          body: "Autorize o acesso a sua conta Path of Exile 2 com um clique. Seus dados ficam seguros.",
        },
        {
          number: "02",
          title: "Abra o ChatGPT",
          body: "Acesse o assistente PoE2 AI direto no ChatGPT, ja configurado com seus personagens e itens.",
        },
        {
          number: "03",
          title: "Pergunte qualquer coisa",
          body: "Build, farm, itens, passivas: a IA responde com base no seu personagem real.",
        },
      ],
    },
    login: {
      title: "Entrar",
      body: "Conecte sua conta para acessar o dashboard e iniciar o fluxo OAuth da GGG.",
      mockSignIn: "Entrar como MockExile",
      mockMode: "Modo mock ativo - Supabase nao e necessario",
    },
    auth: {
      email: "Email",
      password: "Senha",
      createAccount: "Criar conta",
      createNewAccount: "Criar uma nova conta",
      alreadyHaveAccount: "Ja tenho uma conta",
      confirmEmail: "Verifique seu email para confirmar a conta e depois entre.",
    },
    dashboard: {
      gggConnection: "Conexao GGG",
      checking: "Verificando...",
      connected: "Conectado",
      disconnected: "Desconectado",
      account: "Conta",
      gggId: "GGG ID",
      scopes: "Escopos",
      connectGgg: "Conectar GGG",
      disconnect: "Desconectar",
      refresh: "Atualizar",
      refreshStatus: "Atualizar status",
      disconnectedMessage: "Conta GGG desconectada.",
      unableToDisconnect: "Nao foi possivel desconectar.",
      unableToLoadCharacters: "Nao foi possivel carregar personagens.",
      characters: "Personagens",
      unnamedCharacter: "Personagem sem nome",
      unknownClass: "Classe desconhecida",
      unknownLeague: "Liga desconhecida",
      level: "Nv",
      noCharacters: "A API da GGG ainda nao retornou personagens.",
      connectToList: "Conecte sua conta GGG para listar personagens.",
    },
    privacy: {
      title: "Politica de Privacidade",
      lastUpdated: "Ultima atualizacao: 16 de maio de 2026",
      sections: [
        {
          title: "O Que Este App Faz",
          paragraphs: [
            "Path of Exile 2 AI conecta sua conta autenticada no app via Supabase a sua conta Grinding Gear Games usando OAuth oficial. O app expoe endpoints limitados para que um GPT configurado ajude a analisar sua conta e seus personagens de Path of Exile.",
            "Este produto nao e afiliado nem endossado pela Grinding Gear Games.",
          ],
        },
        {
          title: "Informacoes Que Armazenamos",
          paragraphs: [
            "Podemos armazenar o email da sua conta no app, id de usuario do Supabase, id/nome da conta GGG, escopos OAuth, datas de conexao e tokens OAuth de acesso/refresh criptografados. Os tokens sao criptografados no servidor antes de serem armazenados.",
          ],
        },
        {
          title: "Informacoes Que Nao Coletamos",
          paragraphs: [
            "Nao pedimos nem armazenamos sua senha de Path of Exile, POESESSID, cookies do navegador ou dados de sessao do navegador. Nao retornamos tokens OAuth ao navegador nem ao GPT Actions.",
          ],
        },
        {
          title: "Como GPT Actions Usa Dados",
          paragraphs: [
            "Ao usar o GPT configurado, ele pode chamar a API deste app para obter resumos seguros da conta, listas de personagens e detalhes de personagens das APIs oficiais da GGG. O GPT recebe apenas o JSON retornado por esses endpoints e nunca recebe tokens OAuth armazenados.",
          ],
        },
        {
          title: "Compartilhamento de Dados",
          paragraphs: [
            "Dados sao compartilhados apenas com provedores necessarios para operar o app, incluindo Supabase, Vercel, OpenAI GPT Actions e APIs da Grinding Gear Games. Nao vendemos dados pessoais.",
          ],
        },
        {
          title: "Desconexao",
          paragraphs: [
            "Voce pode desconectar sua conta GGG no dashboard. A desconexao desativa a conexao salva e limpa os campos de token armazenados para essa conexao.",
          ],
        },
        {
          title: "Seguranca",
          paragraphs: [
            "Usamos criptografia de tokens no servidor, Supabase Row Level Security, acesso service-role apenas no servidor para tabelas sensiveis e limitacao de taxa em endpoints da API. Nenhum sistema de seguranca e perfeito, mas o app foi projetado para manter tokens GGG fora do frontend e das respostas do GPT.",
          ],
        },
        {
          title: "Contato",
          paragraphs: [
            "Para pedidos de privacidade ou seguranca, contate o operador do app pelo canal de suporte ou email publicado com este deployment.",
          ],
        },
      ],
    },
    notFound: {
      title: "Pagina nao encontrada",
      body: "Esta rota nao faz parte da ponte Path of Exile 2 AI.",
      backHome: "Voltar ao inicio",
    },
  },
  es: {
    common: {
      appName: "Path of Exile 2 AI",
      openInChatGPT: "Abrir en ChatGPT",
      dashboard: "Panel",
      signIn: "Iniciar sesion",
      signOut: "Cerrar sesion",
      connectAccount: "Conectar cuenta",
      myDashboard: "Mi panel",
      language: "Idioma",
      loading: "Cargando...",
      working: "Procesando...",
      unknown: "Desconocido",
    },
    metadata: {
      title: "PoE2 AI — Pregunta a la IA Sobre Tu Build de Path of Exile 2",
      description:
        "Conecta tu cuenta de PoE2 y obtén consejos de build, análisis de objetos y tips de farmeo basados en tus personajes reales.",
    },
    home: {
      badge: "Path of Exile 2 + ChatGPT",
      headlinePrefix: "Tu guia personal",
      headlineHighlight: "de builds",
      heroBody:
        "Conecta tu cuenta de PoE2 y pregunta a la IA sobre builds, objetos y farmeo con respuestas basadas en tu personaje real.",
      questionEyebrow: "Que puedes preguntar",
      questionTitle: "Preguntas reales, respuestas de tu personaje",
      stepEyebrow: "Como funciona",
      stepTitle: "En 3 pasos",
      ctaEyebrow: "Listo para jugar mejor?",
      ctaTitle: "Conecta y pregunta ahora",
      ctaBody: "Conecta tu cuenta una vez. La IA se encarga del resto.",
      demoEyebrow: "Véalo en acción",
      demoTitle: "Pregunta mientras juegas",
      demoUserLabel: "Tú",
      demoAiLabel: "PoE2 AI",
      demoUserMessage: "¿Cuál es el próximo objeto que debería cambiar en mi build?",
      demoAiMessage:
        "El Casco es la prioridad — tu Evasión está baja para tu nivel y tus Resistencias Elementales no están al cap. Busca una base de alta Evasión con 500+ de Evasion Rating, 70+ de Vida y dos mods de Resistencia para llegar al cap de Fuego y Frío.",
      demoUserMessage2: "¿Cómo puedo aumentar mi daño de Veneno?",
      demoAiMessage2:
        "Agrega el soporte Heightened Toxicity a tu habilidad principal — multiplica el daño de Veneno por pila. Combínalo con un cinturón de Multiplicador de DoT de Caos y Virulent Arrows en una build de arco.",
      footer: "No afiliado a Grinding Gear Games. Path of Exile 2 es una marca registrada de GGG.",
      privacyLink: "Politica de Privacidad",
      exampleQuestions: [
        "Cual es el siguiente paso para mejorar mi build?",
        "Que objetos deberia priorizar para mi Monk?",
        "Donde puedo farmear Chaos Orbs con eficiencia?",
        "Mi personaje aguanta mapas T15?",
        "Cual es el mejor arbol de pasivas para dano de fuego?",
        "Como mejoro mi defensa sin perder DPS?",
      ],
      steps: [
        {
          number: "01",
          title: "Conecta tu cuenta",
          body: "Autoriza el acceso a tu cuenta de Path of Exile 2 con un clic. Tus datos se mantienen seguros.",
        },
        {
          number: "02",
          title: "Abre ChatGPT",
          body: "Usa el asistente PoE2 AI directamente en ChatGPT, ya configurado con tus personajes y objetos.",
        },
        {
          number: "03",
          title: "Pregunta lo que quieras",
          body: "Builds, farmeo, objetos, pasivas: la IA responde usando tu personaje real.",
        },
      ],
    },
    login: {
      title: "Iniciar sesion",
      body: "Conecta tu cuenta para acceder al panel e iniciar el flujo OAuth de GGG.",
      mockSignIn: "Iniciar sesion como MockExile",
      mockMode: "Modo mock activo - Supabase no es necesario",
    },
    auth: {
      email: "Email",
      password: "Contrasena",
      createAccount: "Crear cuenta",
      createNewAccount: "Crear una cuenta nueva",
      alreadyHaveAccount: "Ya tengo una cuenta",
      confirmEmail: "Revisa tu email para confirmar la cuenta y luego inicia sesion.",
    },
    dashboard: {
      gggConnection: "Conexion GGG",
      checking: "Verificando...",
      connected: "Conectado",
      disconnected: "Desconectado",
      account: "Cuenta",
      gggId: "GGG ID",
      scopes: "Permisos",
      connectGgg: "Conectar GGG",
      disconnect: "Desconectar",
      refresh: "Actualizar",
      refreshStatus: "Actualizar estado",
      disconnectedMessage: "Cuenta GGG desconectada.",
      unableToDisconnect: "No se pudo desconectar.",
      unableToLoadCharacters: "No se pudieron cargar los personajes.",
      characters: "Personajes",
      unnamedCharacter: "Personaje sin nombre",
      unknownClass: "Clase desconocida",
      unknownLeague: "Liga desconocida",
      level: "Nv",
      noCharacters: "La API de GGG aun no devolvio personajes.",
      connectToList: "Conecta tu cuenta GGG para listar personajes.",
    },
    privacy: {
      title: "Politica de Privacidad",
      lastUpdated: "Ultima actualizacion: 16 de mayo de 2026",
      sections: [
        {
          title: "Que Hace Esta App",
          paragraphs: [
            "Path of Exile 2 AI conecta tu cuenta autenticada en la app mediante Supabase con tu cuenta de Grinding Gear Games usando OAuth oficial. La app expone endpoints limitados para que un GPT configurado pueda ayudarte a analizar tu cuenta y datos de personajes de Path of Exile.",
            "Este producto no esta afiliado ni respaldado por Grinding Gear Games.",
          ],
        },
        {
          title: "Informacion Que Almacenamos",
          paragraphs: [
            "Podemos almacenar el email de tu cuenta en la app, id de usuario de Supabase, id/nombre de cuenta GGG, permisos OAuth, fechas de conexion y tokens OAuth de acceso/refresh cifrados. Los tokens se cifran en el servidor antes de guardarse.",
          ],
        },
        {
          title: "Informacion Que No Recopilamos",
          paragraphs: [
            "No solicitamos ni almacenamos tu contrasena de Path of Exile, POESESSID, cookies del navegador ni datos de sesion del navegador. No devolvemos tokens OAuth al navegador ni a GPT Actions.",
          ],
        },
        {
          title: "Como GPT Actions Usa Datos",
          paragraphs: [
            "Cuando usas el GPT configurado, puede llamar la API de esta app para obtener resumenes seguros de cuenta, listas de personajes y detalles de personajes desde APIs oficiales de GGG. El GPT recibe solo el JSON devuelto por estos endpoints y nunca recibe tokens OAuth almacenados.",
          ],
        },
        {
          title: "Compartir Datos",
          paragraphs: [
            "Los datos se comparten solo con proveedores necesarios para operar la app, incluidos Supabase, Vercel, OpenAI GPT Actions y APIs de Grinding Gear Games. No vendemos datos personales.",
          ],
        },
        {
          title: "Desconexion",
          paragraphs: [
            "Puedes desconectar tu cuenta GGG desde el panel. La desconexion desactiva la conexion guardada y limpia los campos de token almacenados para esa conexion.",
          ],
        },
        {
          title: "Seguridad",
          paragraphs: [
            "Usamos cifrado de tokens en el servidor, Supabase Row Level Security, acceso service-role solo en servidor para tablas sensibles y limitacion de tasa en endpoints API. Ningun sistema de seguridad es perfecto, pero la app esta disenada para mantener los tokens GGG fuera del frontend y de las respuestas del GPT.",
          ],
        },
        {
          title: "Contacto",
          paragraphs: [
            "Para solicitudes de privacidad o seguridad, contacta al operador de la app usando el canal de soporte o email publicado con este deployment.",
          ],
        },
      ],
    },
    notFound: {
      title: "Pagina no encontrada",
      body: "Esta ruta no forma parte del puente Path of Exile 2 AI.",
      backHome: "Volver al inicio",
    },
  },
  fr: {
    common: {
      appName: "Path of Exile 2 AI",
      openInChatGPT: "Ouvrir dans ChatGPT",
      dashboard: "Tableau de bord",
      signIn: "Se connecter",
      signOut: "Se deconnecter",
      connectAccount: "Connecter le compte",
      myDashboard: "Mon tableau",
      language: "Langue",
      loading: "Chargement...",
      working: "Traitement...",
      unknown: "Inconnu",
    },
    metadata: {
      title: "PoE2 AI — Demandez à l'IA Votre Build Path of Exile 2",
      description:
        "Connectez votre compte PoE2 et obtenez des conseils de build, analyses d'objets et astuces de farm basés sur vos vrais personnages.",
    },
    home: {
      badge: "Path of Exile 2 + ChatGPT",
      headlinePrefix: "Votre guide",
      headlineHighlight: "de build personnel",
      heroBody:
        "Connectez votre compte PoE2 et demandez a l'IA des conseils sur les builds, objets et farms avec des reponses basees sur votre vrai personnage.",
      questionEyebrow: "Ce que vous pouvez demander",
      questionTitle: "Des questions reelles, des reponses de votre personnage",
      stepEyebrow: "Comment ca marche",
      stepTitle: "En 3 etapes",
      ctaEyebrow: "Pret a mieux jouer ?",
      ctaTitle: "Connectez et demandez maintenant",
      ctaBody: "Connectez votre compte une seule fois. L'IA s'occupe du reste.",
      demoEyebrow: "Voir en action",
      demoTitle: "Posez des questions en jouant",
      demoUserLabel: "Vous",
      demoAiLabel: "PoE2 AI",
      demoUserMessage: "Quel est le prochain objet que je devrais changer dans mon build ?",
      demoAiMessage:
        "Le Casque est la priorité — votre Évasion est trop basse pour votre niveau et vos Résistances Élémentaires ne sont pas au cap. Cherchez une base haute Évasion avec 500+ d'Évasion, 70+ Vie et deux mods de Résistance pour capper Feu et Froid.",
      demoUserMessage2: "Comment puis-je augmenter mes dégâts de Poison ?",
      demoAiMessage2:
        "Ajoutez le support Heightened Toxicity à votre compétence principale — il multiplie les dégâts de Poison par pile. Associez-le à une ceinture Multiplicateur de DoT de Chaos et Virulent Arrows pour une build arc.",
      footer: "Non affilie a Grinding Gear Games. Path of Exile 2 est une marque deposee de GGG.",
      privacyLink: "Politique de Confidentialite",
      exampleQuestions: [
        "Quelle est la prochaine etape pour ameliorer mon build ?",
        "Quels objets dois-je prioriser pour mon Monk ?",
        "Ou farmer des Chaos Orbs efficacement ?",
        "Mon personnage peut-il tenir les maps T15 ?",
        "Quel est le meilleur arbre de passifs pour les degats de feu ?",
        "Comment ameliorer ma defense sans perdre de DPS ?",
      ],
      steps: [
        {
          number: "01",
          title: "Connectez votre compte",
          body: "Autorisez l'acces a votre compte Path of Exile 2 en un clic. Vos donnees restent securisees.",
        },
        {
          number: "02",
          title: "Ouvrez ChatGPT",
          body: "Utilisez l'assistant PoE2 AI directement dans ChatGPT, deja configure avec vos personnages et objets.",
        },
        {
          number: "03",
          title: "Demandez n'importe quoi",
          body: "Builds, farms, objets, passifs : l'IA repond avec votre vrai personnage.",
        },
      ],
    },
    login: {
      title: "Se connecter",
      body: "Connectez votre compte pour acceder au tableau de bord et lancer le flux OAuth GGG.",
      mockSignIn: "Se connecter comme MockExile",
      mockMode: "Mode mock actif - Supabase non requis",
    },
    auth: {
      email: "Email",
      password: "Mot de passe",
      createAccount: "Creer un compte",
      createNewAccount: "Creer un nouveau compte",
      alreadyHaveAccount: "J'ai deja un compte",
      confirmEmail: "Verifiez votre email pour confirmer votre compte, puis connectez-vous.",
    },
    dashboard: {
      gggConnection: "Connexion GGG",
      checking: "Verification...",
      connected: "Connecte",
      disconnected: "Deconnecte",
      account: "Compte",
      gggId: "GGG ID",
      scopes: "Autorisations",
      connectGgg: "Connecter GGG",
      disconnect: "Deconnecter",
      refresh: "Actualiser",
      refreshStatus: "Actualiser le statut",
      disconnectedMessage: "Compte GGG deconnecte.",
      unableToDisconnect: "Impossible de se deconnecter.",
      unableToLoadCharacters: "Impossible de charger les personnages.",
      characters: "Personnages",
      unnamedCharacter: "Personnage sans nom",
      unknownClass: "Classe inconnue",
      unknownLeague: "Ligue inconnue",
      level: "Nv",
      noCharacters: "L'API GGG n'a pas encore renvoye de personnages.",
      connectToList: "Connectez votre compte GGG pour afficher les personnages.",
    },
    privacy: {
      title: "Politique de Confidentialite",
      lastUpdated: "Derniere mise a jour : 16 mai 2026",
      sections: [
        {
          title: "Ce Que Fait Cette App",
          paragraphs: [
            "Path of Exile 2 AI connecte votre compte app authentifie via Supabase a votre compte Grinding Gear Games avec OAuth officiel. L'app expose des endpoints limites afin qu'un GPT configure puisse analyser votre compte Path of Exile et vos personnages.",
            "Ce produit n'est ni affilie ni approuve par Grinding Gear Games.",
          ],
        },
        {
          title: "Informations Stockees",
          paragraphs: [
            "Nous pouvons stocker l'email de votre compte app, l'id utilisateur Supabase, l'id/nom du compte GGG, les autorisations OAuth, les dates de connexion et les tokens OAuth d'acces/refresh chiffres. Les tokens sont chiffres cote serveur avant stockage.",
          ],
        },
        {
          title: "Informations Non Collectees",
          paragraphs: [
            "Nous ne demandons ni ne stockons votre mot de passe Path of Exile, POESESSID, cookies de navigateur ou donnees de session navigateur. Nous ne renvoyons pas les tokens OAuth au navigateur ni a GPT Actions.",
          ],
        },
        {
          title: "Utilisation Des Donnees Par GPT Actions",
          paragraphs: [
            "Lorsque vous utilisez le GPT configure, il peut appeler l'API de cette app pour recuperer des resumes de compte, listes de personnages et details de personnages depuis les APIs officielles GGG. Le GPT recoit uniquement le JSON retourne par ces endpoints et jamais les tokens OAuth stockes.",
          ],
        },
        {
          title: "Partage Des Donnees",
          paragraphs: [
            "Les donnees sont partagees uniquement avec les fournisseurs necessaires au fonctionnement de l'app, dont Supabase, Vercel, OpenAI GPT Actions et les APIs Grinding Gear Games. Nous ne vendons pas de donnees personnelles.",
          ],
        },
        {
          title: "Deconnexion",
          paragraphs: [
            "Vous pouvez deconnecter votre compte GGG depuis le tableau de bord. La deconnexion desactive la connexion sauvegardee et efface les champs de token stockes pour cette connexion.",
          ],
        },
        {
          title: "Securite",
          paragraphs: [
            "Nous utilisons le chiffrement serveur des tokens, Supabase Row Level Security, l'acces service-role cote serveur pour les tables sensibles et la limitation de debit sur les endpoints API. Aucun systeme de securite n'est parfait, mais l'app est concue pour garder les tokens GGG hors du frontend et des reponses GPT.",
          ],
        },
        {
          title: "Contact",
          paragraphs: [
            "Pour les demandes de confidentialite ou de securite, contactez l'operateur de l'app via le canal de support ou l'email publie avec ce deployment.",
          ],
        },
      ],
    },
    notFound: {
      title: "Page introuvable",
      body: "Cette route ne fait pas partie de la passerelle Path of Exile 2 AI.",
      backHome: "Retour a l'accueil",
    },
  },
} as const;

export type Dictionary = (typeof dictionaries)[Locale];
