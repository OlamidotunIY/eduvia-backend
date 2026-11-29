export interface PlatformSubjectSeedEntry {
  shortCode: string;
  slug: string;
  name: string;
  category: string;
  featured: boolean;
  displayOrder: number;
  description: string;
}

export const PLATFORM_SUBJECTS_CATALOG: readonly PlatformSubjectSeedEntry[] = [
  // ── Mathematics & Quantitative ─────────────────────────────────────────────
  {
    shortCode: 'MAT',
    slug: 'mathematics',
    name: 'Mathematics',
    category: 'Mathematics & Quantitative',
    featured: true,
    displayOrder: 10,
    description:
      'Number systems, arithmetic, algebra, geometry, trigonometry, probability, statistics, calculus, and quantitative problem solving.',
  },
  {
    shortCode: 'AMAT',
    slug: 'further-mathematics',
    name: 'Further & Additional Mathematics',
    category: 'Mathematics & Quantitative',
    featured: false,
    displayOrder: 20,
    description:
      'Advanced algebra, matrices, complex numbers, mechanics, discrete mathematics, differential equations, and proof techniques.',
  },
  {
    shortCode: 'STAT',
    slug: 'statistics-and-probability',
    name: 'Statistics & Probability',
    category: 'Mathematics & Quantitative',
    featured: false,
    displayOrder: 30,
    description:
      'Descriptive statistics, probability distributions, hypothesis testing, regression, inference, and experimental data analysis.',
  },
  {
    shortCode: 'CALC',
    slug: 'calculus',
    name: 'Calculus & Mathematical Analysis',
    category: 'Mathematics & Quantitative',
    featured: false,
    displayOrder: 40,
    description:
      'Limits, continuity, differentiation, integration, infinite series, multivariable calculus, and differential equations.',
  },
  {
    shortCode: 'ALGE',
    slug: 'linear-and-abstract-algebra',
    name: 'Linear & Abstract Algebra',
    category: 'Mathematics & Quantitative',
    featured: false,
    displayOrder: 50,
    description:
      'Vector spaces, linear transformations, eigenvalues, matrices, groups, rings, fields, and algebraic structures.',
  },
  {
    shortCode: 'GEOM',
    slug: 'geometry-and-trigonometry',
    name: 'Geometry & Trigonometry',
    category: 'Mathematics & Quantitative',
    featured: false,
    displayOrder: 60,
    description:
      'Euclidean geometry, circle theorems, coordinate geometry, transformations, trigonometric identities, and spatial reasoning.',
  },
  {
    shortCode: 'ACTU',
    slug: 'financial-mathematics',
    name: 'Financial & Business Mathematics',
    category: 'Mathematics & Quantitative',
    featured: false,
    displayOrder: 70,
    description:
      'Compound interest, annuities, amortization, risk modeling, optimization, and quantitative financial decision making.',
  },

  // ── Sciences ───────────────────────────────────────────────────────────────
  {
    shortCode: 'PHY',
    slug: 'physics',
    name: 'Physics',
    category: 'Sciences',
    featured: true,
    displayOrder: 110,
    description:
      'Classical mechanics, waves, optics, thermodynamics, electricity, magnetism, electronics, atomic, and nuclear physics.',
  },
  {
    shortCode: 'CHEM',
    slug: 'chemistry',
    name: 'Chemistry',
    category: 'Sciences',
    featured: true,
    displayOrder: 120,
    description:
      'Atomic structure, stoichiometry, chemical bonding, thermodynamics, kinetics, equilibrium, organic, and analytical chemistry.',
  },
  {
    shortCode: 'BIO',
    slug: 'biology',
    name: 'Biology',
    category: 'Sciences',
    featured: true,
    displayOrder: 130,
    description:
      'Cell biology, genetics, evolution, plant and human physiology, microbiology, biotechnology, and ecology.',
  },
  {
    shortCode: 'GSCI',
    slug: 'general-science',
    name: 'General & Integrated Science',
    category: 'Sciences',
    featured: false,
    displayOrder: 140,
    description:
      'Scientific inquiry, matter, energy, living organisms, earth systems, and foundational laboratory investigation skills.',
  },
  {
    shortCode: 'EASC',
    slug: 'environmental-science',
    name: 'Earth & Environmental Science',
    category: 'Sciences',
    featured: false,
    displayOrder: 150,
    description:
      'Ecosystems, climate systems, geology, oceanography, renewable energy, conservation, and sustainability science.',
  },
  {
    shortCode: 'BIOC',
    slug: 'biochemistry',
    name: 'Biochemistry & Molecular Biology',
    category: 'Sciences',
    featured: false,
    displayOrder: 160,
    description:
      'Proteins, enzymes, nucleic acids, metabolic pathways, gene regulation, and molecular cellular mechanisms.',
  },
  {
    shortCode: 'ASTR',
    slug: 'astronomy-and-astrophysics',
    name: 'Astronomy & Astrophysics',
    category: 'Sciences',
    featured: false,
    displayOrder: 170,
    description:
      'Planetary systems, stellar evolution, orbital mechanics, cosmology, telescopes, and observational astrophysics.',
  },

  // ── Computing, Programming & Technology ────────────────────────────────────
  {
    shortCode: 'CSC',
    slug: 'computer-science',
    name: 'Computer Science',
    category: 'Computing & Programming',
    featured: true,
    displayOrder: 210,
    description:
      'Computational thinking, binary systems, computer architecture, operating systems, algorithms, networks, and software design.',
  },
  {
    shortCode: 'PYT',
    slug: 'python-programming',
    name: 'Python Programming',
    category: 'Computing & Programming',
    featured: true,
    displayOrder: 220,
    description:
      'Python syntax, control flow, functions, object-oriented design, file handling, automation, and problem-solving projects.',
  },
  {
    shortCode: 'WEB',
    slug: 'web-development',
    name: 'Web Development',
    category: 'Computing & Programming',
    featured: true,
    displayOrder: 230,
    description:
      'Full-stack web architecture covering semantic markup, responsive layout, browser DOM, APIs, and web deployment.',
  },
  {
    shortCode: 'HTML',
    slug: 'html-and-web-structure',
    name: 'HTML5 & Web Semantics',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 240,
    description:
      'Document structure, accessible landmarks, forms, media embeds, metadata, and standards-compliant markup.',
  },
  {
    shortCode: 'CSS',
    slug: 'css-and-ui-styling',
    name: 'CSS & Modern UI Styling',
    category: 'Computing & Programming',
    featured: true,
    displayOrder: 250,
    description:
      'Selectors, cascade, Flexbox, CSS Grid, responsive breakpoints, typography, transitions, and design-system styling.',
  },
  {
    shortCode: 'JS',
    slug: 'javascript-programming',
    name: 'JavaScript',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 260,
    description:
      'Core language fundamentals, closures, asynchronous promises, DOM manipulation, events, and browser applications.',
  },
  {
    shortCode: 'TS',
    slug: 'typescript-programming',
    name: 'TypeScript',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 270,
    description:
      'Static type systems, interfaces, generics, discriminated unions, strict tooling, and maintainable application architecture.',
  },
  {
    shortCode: 'CPP',
    slug: 'cpp-programming',
    name: 'C++ Programming',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 280,
    description:
      'Memory management, pointers and references, STL containers, modern algorithms, and systems engineering.',
  },
  {
    shortCode: 'C',
    slug: 'c-programming',
    name: 'C Programming',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 290,
    description:
      'Procedural programming, memory layout, pointers, structs, file I/O, and foundational systems concepts.',
  },
  {
    shortCode: 'CSH',
    slug: 'csharp-programming',
    name: 'C# & .NET Programming',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 300,
    description:
      'Object-oriented C#, LINQ, asynchronous programming, game scripting, and backend web application development.',
  },
  {
    shortCode: 'JAV',
    slug: 'java-programming',
    name: 'Java Programming',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 310,
    description:
      'Object-oriented principles, inheritance, polymorphism, collections, recursion, and clean software architecture.',
  },
  {
    shortCode: 'SQL',
    slug: 'databases-and-sql',
    name: 'Databases & SQL',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 320,
    description:
      'Relational data modeling, normalization, joins, aggregations, indexing, transactions, and analytical querying.',
  },
  {
    shortCode: 'DSA',
    slug: 'data-structures-and-algorithms',
    name: 'Data Structures & Algorithms',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 330,
    description:
      'Complexity analysis, trees, graphs, heaps, dynamic programming, greedy methods, and algorithmic problem solving.',
  },
  {
    shortCode: 'DAT',
    slug: 'data-science-and-machine-learning',
    name: 'Data Science & Machine Learning',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 340,
    description:
      'Data cleaning, exploratory visualization, statistical inference, supervised models, neural networks, and model evaluation.',
  },
  {
    shortCode: 'MOB',
    slug: 'mobile-app-development',
    name: 'Mobile App Development',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 350,
    description:
      'Cross-platform UI layouts, state management, device APIs, navigation, and native mobile publishing workflows.',
  },
  {
    shortCode: 'ROB',
    slug: 'robotics-and-embedded-systems',
    name: 'Robotics & Embedded Systems',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 360,
    description:
      'Sensors, actuators, microcontrollers, kinematics, circuit prototyping, and autonomous control systems.',
  },
  {
    shortCode: 'CYB',
    slug: 'cybersecurity-and-networking',
    name: 'Cybersecurity & Networking',
    category: 'Computing & Programming',
    featured: false,
    displayOrder: 370,
    description:
      'TCP/IP protocols, cryptography basics, web application security, threat modeling, and defensive system hygiene.',
  },

  // ── English, Literature & World Languages ──────────────────────────────────
  {
    shortCode: 'ENG',
    slug: 'english-language',
    name: 'English Language',
    category: 'Languages & Literature',
    featured: true,
    displayOrder: 410,
    description:
      'Reading comprehension, grammar, vocabulary, essay composition, rhetoric, summary skills, and oral communication.',
  },
  {
    shortCode: 'LIT',
    slug: 'literature-in-english',
    name: 'Literature in English',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 420,
    description:
      'Prose, poetry, drama, literary devices, comparative criticism, and contextual textual analysis.',
  },
  {
    shortCode: 'ESL',
    slug: 'esl-english-fluency',
    name: 'English as a Second Language (ESL)',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 430,
    description:
      'Phonics, conversational fluency, pronunciation, academic writing, and structured language proficiency progression.',
  },
  {
    shortCode: 'WRIT',
    slug: 'creative-and-academic-writing',
    name: 'Creative & Academic Writing',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 440,
    description:
      'Storytelling craft, argumentative essays, research citations, editing clarity, and persuasive structure.',
  },
  {
    shortCode: 'FRE',
    slug: 'french',
    name: 'French',
    category: 'Languages & Literature',
    featured: true,
    displayOrder: 450,
    description:
      'French phonetics, grammar, reading comprehension, composition, and spoken conversation.',
  },
  {
    shortCode: 'SPA',
    slug: 'spanish',
    name: 'Spanish',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 460,
    description:
      'Spanish vocabulary, verb conjugation, listening comprehension, written fluency, and cultural literacy.',
  },
  {
    shortCode: 'GER',
    slug: 'german',
    name: 'German',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 470,
    description:
      'German grammar, case system, reading, written structure, and spoken communication.',
  },
  {
    shortCode: 'ARA',
    slug: 'arabic',
    name: 'Arabic',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 480,
    description:
      'Arabic script, Modern Standard Arabic grammar, morphology, reading comprehension, and spoken mastery.',
  },
  {
    shortCode: 'CHI',
    slug: 'mandarin-chinese',
    name: 'Mandarin Chinese',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 490,
    description:
      'Pinyin tones, character strokes, practical vocabulary progression, reading, and conversational fluency.',
  },
  {
    shortCode: 'YOR',
    slug: 'yoruba',
    name: 'Yoruba',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 500,
    description:
      'Yoruba orthography, diacritics and tonal accuracy, oral literature, essay writing, and cultural heritage.',
  },
  {
    shortCode: 'IGB',
    slug: 'igbo',
    name: 'Igbo',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 510,
    description:
      'Igbo grammar, orthography, proverbs, comprehension, literature, and cultural expression.',
  },
  {
    shortCode: 'HAU',
    slug: 'hausa',
    name: 'Hausa',
    category: 'Languages & Literature',
    featured: false,
    displayOrder: 520,
    description:
      'Hausa reading, written composition, syntax, oral tradition, and fluent communication.',
  },

  // ── Humanities & Social Sciences ───────────────────────────────────────────
  {
    shortCode: 'HIS',
    slug: 'history',
    name: 'History',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 610,
    description:
      'World, African, European, and modern history with primary source analysis and historical argumentation.',
  },
  {
    shortCode: 'GEO',
    slug: 'geography',
    name: 'Geography',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 620,
    description:
      'Physical landscapes, weather systems, human settlement, GIS map reading, and global development.',
  },
  {
    shortCode: 'GOV',
    slug: 'government-and-politics',
    name: 'Government & Political Science',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 630,
    description:
      'Constitutional frameworks, public institutions, comparative politics, international relations, and civic policy.',
  },
  {
    shortCode: 'CVE',
    slug: 'civic-education',
    name: 'Civic Education',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 640,
    description:
      'Human rights, rule of law, democratic values, community leadership, and civic responsibilities.',
  },
  {
    shortCode: 'CRS',
    slug: 'christian-religious-studies',
    name: 'Christian Religious Studies',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 650,
    description:
      'Biblical texts, ethical leadership themes, historical context, and textual exposition.',
  },
  {
    shortCode: 'IRS',
    slug: 'islamic-religious-studies',
    name: 'Islamic Religious Studies',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 660,
    description:
      'Quranic themes, Hadith studies, Islamic jurisprudence principles, history, and moral character.',
  },
  {
    shortCode: 'PSY',
    slug: 'psychology',
    name: 'Psychology',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 670,
    description:
      'Cognitive processes, developmental stages, research methods, behavioral science, and social psychology.',
  },
  {
    shortCode: 'SOC',
    slug: 'sociology',
    name: 'Sociology',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 680,
    description:
      'Social institutions, stratification, culture, demographic change, and qualitative/quantitative social research.',
  },
  {
    shortCode: 'PHL',
    slug: 'philosophy-and-logic',
    name: 'Philosophy & Critical Thinking',
    category: 'Humanities & Social Sciences',
    featured: false,
    displayOrder: 690,
    description:
      'Formal and informal logic, ethics, epistemology, argument analysis, and philosophical inquiry.',
  },

  // ── Business, Economics & Accounting ───────────────────────────────────────
  {
    shortCode: 'ECO',
    slug: 'economics',
    name: 'Economics',
    category: 'Business & Economics',
    featured: true,
    displayOrder: 710,
    description:
      'Microeconomics, macroeconomics, elasticity, market structures, fiscal and monetary policy, and international trade.',
  },
  {
    shortCode: 'ACC',
    slug: 'financial-accounting',
    name: 'Financial Accounting',
    category: 'Business & Economics',
    featured: false,
    displayOrder: 720,
    description:
      'Double-entry bookkeeping, ledgers, trial balances, financial statements, partnerships, and ratio analysis.',
  },
  {
    shortCode: 'BUS',
    slug: 'business-studies',
    name: 'Business Studies & Management',
    category: 'Business & Economics',
    featured: false,
    displayOrder: 730,
    description:
      'Operations, organizational strategy, human resources, marketing fundamentals, and business case analysis.',
  },
  {
    shortCode: 'COM',
    slug: 'commerce',
    name: 'Commerce',
    category: 'Business & Economics',
    featured: false,
    displayOrder: 740,
    description:
      'Trade channels, banking, insurance, logistics, consumer protection, and commercial enterprise principles.',
  },
  {
    shortCode: 'ENT',
    slug: 'entrepreneurship-and-finance',
    name: 'Entrepreneurship & Financial Literacy',
    category: 'Business & Economics',
    featured: false,
    displayOrder: 750,
    description:
      'Budgeting, venture validation, pricing unit economics, saving/investing basics, and venture planning.',
  },

  // ── Applied Sciences, Vocational & Arts ────────────────────────────────────
  {
    shortCode: 'AGR',
    slug: 'agricultural-science',
    name: 'Agricultural Science',
    category: 'Applied Sciences & Arts',
    featured: false,
    displayOrder: 810,
    description:
      'Soil science, crop production, animal husbandry, agricultural economics, and sustainable farming systems.',
  },
  {
    shortCode: 'TDR',
    slug: 'technical-drawing-and-cad',
    name: 'Technical Drawing & CAD',
    category: 'Applied Sciences & Arts',
    featured: false,
    displayOrder: 820,
    description:
      'Orthographic projection, isometric drawing, geometric construction, engineering tolerances, and CAD workflows.',
  },
  {
    shortCode: 'HMN',
    slug: 'home-economics-and-nutrition',
    name: 'Home Economics & Nutrition',
    category: 'Applied Sciences & Arts',
    featured: false,
    displayOrder: 830,
    description:
      'Human nutrition, food science, family resource management, textiles, and practical life planning.',
  },
  {
    shortCode: 'PHE',
    slug: 'physical-and-health-education',
    name: 'Physical & Health Education',
    category: 'Applied Sciences & Arts',
    featured: false,
    displayOrder: 840,
    description:
      'Human anatomy for movement, fitness science, nutrition habits, teamwork, and preventive health.',
  },
  {
    shortCode: 'ART',
    slug: 'art-and-visual-design',
    name: 'Art & Visual Design',
    category: 'Applied Sciences & Arts',
    featured: false,
    displayOrder: 850,
    description:
      'Drawing fundamentals, color theory, composition, illustration, art history, and portfolio development.',
  },
  {
    shortCode: 'MUS',
    slug: 'music-theory-and-performance',
    name: 'Music Theory & Performance',
    category: 'Applied Sciences & Arts',
    featured: false,
    displayOrder: 860,
    description:
      'Notation, harmony, ear training, rhythm, composition, and graded instrumental or vocal coaching.',
  },

  // ── Foundational Studies ───────────────────────────────────────────────────
  {
    shortCode: 'PRI',
    slug: 'primary-foundations',
    name: 'Primary Numeracy & Literacy',
    category: 'Foundational Studies',
    featured: false,
    displayOrder: 910,
    description:
      'Phonics, early reading fluency, mental arithmetic, fractions, and confident problem solving for early learners.',
  },
];
