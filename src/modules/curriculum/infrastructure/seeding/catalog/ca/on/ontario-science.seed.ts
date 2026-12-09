import type { OfficialCurriculumProfileSeed } from '../../types';

export const ontarioScienceCurriculum: OfficialCurriculumProfileSeed = {
  shortCode: 'CA-ON-SCI',
  name: 'Ontario Science Curriculum',
  countryCode: 'CA',
  jurisdictionCode: 'CA-ON',
  authority: 'Ontario Ministry of Education',
  description:
    'Ontario Secondary Science curriculum framework. Currently includes complete Grade 10 Academic (SNC2D) expectations across Scientific Investigation Skills, Biology, Chemistry, Earth and Space Science, and Physics (Issued: 2008).',
  version: 'Grades 9–12: Science (Grade 10, 2008)',
  sourceUrl:
    'https://www.dcp.edu.gov.on.ca/en/curriculum/secondary-science/courses/snc2d',
  nodes: [
    // =========================================================================
    // Key Stage & Grade Root (Secondary Education -> Grade 10 -> Courses)
    // =========================================================================
    {
      code: 'CA-ON-SEC',
      name: 'Secondary Education (Grades 9–12)',
      nodeType: 'keystage',
      gradeLevel: 'Grades 9–12',
      educationStage: 'secondary',
      description:
        'Ontario Secondary School Diploma (OSSD) curriculum framework covering Grades 9 through 12.',
      platformSubjectCode: 'GSCI',
    },
    {
      code: 'CA-ON-SCI-GR10',
      name: 'Grade 10',
      nodeType: 'grade',
      gradeLevel: 'Grade 10',
      gradeNumber: 10,
      educationStage: 'secondary',
      description:
        'Ontario Secondary Grade 10 Science courses.',
      parentCode: 'CA-ON-SEC',
    },

    // =========================================================================
    // COURSE: Science, Grade 10, Academic (SNC2D)
    // =========================================================================
    {
      code: 'CA-ON-SNC2D',
      name: 'Science, Grade 10, Academic (SNC2D)',
      nodeType: 'course',
      gradeLevel: 'Grade 10',
      gradeNumber: 10,
      courseCode: 'SNC2D',
      educationStage: 'secondary',
      description:
        'This course enables students to enhance their understanding of concepts in biology, chemistry, Earth and space science, and physics, and of the interrelationships between science, technology, society, and the environment. Students are also given opportunities to further develop their scientific investigation skills. Students will plan and conduct investigations and develop their understanding of scientific theories related to the connections between cells and systems in animals and plants; chemical reactions, with a particular focus on acid-base reactions; forces that affect climate and climate change; and the interaction of light and matter. Prerequisite: Science, Grade 9 (SNC1W / SNC1D / SNC1P).',
      parentCode: 'CA-ON-SCI-GR10',
    },

    // -------------------------------------------------------------------------
    // Strand A: Scientific Investigation Skills and Career Exploration
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-SNC2D-A',
      name: 'A. Scientific Investigation Skills and Career Exploration',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: A1. Demonstrate scientific investigation skills (related to both inquiry and research) in initiating and planning [IP], performing and recording [PR], analysing and interpreting [AI], and communicating [C]; A2. Identify and describe careers related to the fields of science under study and scientists, including Canadians, who contributed to those fields.',
      parentCode: 'CA-ON-SNC2D',
    },
    {
      code: 'CA-ON-SNC2D-A1',
      name: 'A1. Scientific Investigation Skills',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation A1: Demonstrate scientific investigation skills (related to both inquiry and research) in the four areas of skills (initiating and planning, performing and recording, analysing and interpreting, and communicating).',
      parentCode: 'CA-ON-SNC2D-A',
    },
    {
      code: 'CA-ON-SNC2D.A1.1',
      name: 'Formulate scientific questions, make predictions, and state hypotheses [IP]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Initiating and Planning [IP]: Formulate scientific questions about observed relationships, ideas, problems, and/or issues, make predictions, and/or formulate hypotheses to focus inquiries or research.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.2',
      name: 'Select appropriate instruments and materials for scientific inquiries [IP]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Initiating and Planning [IP]: Select appropriate instruments (e.g., a microscope, laboratory glassware, an optical bench) and materials (e.g., prepared slides, an aquarium, lenses, pH paper) for particular inquiries.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.3',
      name: 'Identify and locate print, electronic, and human research sources [IP]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Initiating and Planning [IP]: Identify and locate print, electronic, and human sources that are relevant to research questions.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.4',
      name: 'Apply WHMIS and laboratory safety practices when planning investigations [IP]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Initiating and Planning [IP]: Apply knowledge and understanding of safe practices and procedures when planning investigations (e.g., handling, storing, and disposing of laboratory materials following WHMIS; safe operation of optical equipment; safe handling and disposal of biological materials), with the aid of support materials.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.5',
      name: 'Conduct inquiries controlling variables and using equipment safely to collect data [PR]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Performing and Recording [PR]: Conduct inquiries, controlling some variables, adapting or extending procedures as required, and using standard equipment and materials safely, accurately, and effectively, to collect observations and data.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.6',
      name: 'Gather and record data using tables, flow charts, graphs, and diagrams [PR]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Performing and Recording [PR]: Gather data from laboratory and other sources, and organize and record the data using appropriate formats, including tables, flow charts, graphs, and/or diagrams.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.7',
      name: 'Select, organize, and document research information in accepted formats [PR]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Performing and Recording [PR]: Select, organize, and record relevant information on research topics from various sources, including electronic, print, and/or human sources (e.g., public health websites, federal and provincial government publications, reference books, personal interviews), using recommended formats and an accepted form of academic documentation.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.8',
      name: 'Analyse data against hypotheses and identify error, bias, or uncertainty [AI]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analysing and Interpreting [AI]: Analyse and interpret qualitative and/or quantitative data to determine whether the evidence supports or refutes the initial prediction or hypothesis, identifying possible sources of error, bias, or uncertainty.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.9',
      name: 'Evaluate research sources for reliability and bias [AI]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analysing and Interpreting [AI]: Analyse the information gathered from research sources for reliability and bias.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.10',
      name: 'Draw and justify conclusions based on inquiry results and research [AI]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analysing and Interpreting [AI]: Draw conclusions based on inquiry results and research findings, and justify their conclusions.',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.11',
      name: 'Communicate scientific ideas, procedures, and results in varied formats [C]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Communication [C]: Communicate ideas, plans, procedures, results, and conclusions orally, in writing, and/or in electronic presentations, using appropriate language and a variety of formats (e.g., data tables, laboratory reports, presentations, debates, simulations, models).',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.12',
      name: 'Use numeric, symbolic, and graphic representations with appropriate units [C]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Communication [C]: Use appropriate numeric, symbolic, and graphic modes of representation, and appropriate units of measurement (e.g., SI and imperial units).',
      parentCode: 'CA-ON-SNC2D-A1',
    },
    {
      code: 'CA-ON-SNC2D.A1.13',
      name: 'Express calculation results accurately and precisely [C]',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Communication [C]: Express the results of any calculations involving data accurately and precisely.',
      parentCode: 'CA-ON-SNC2D-A1',
    },

    {
      code: 'CA-ON-SNC2D-A2',
      name: 'A2. Career Exploration',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation A2: Identify and describe a variety of careers related to the fields of science under study, and identify scientists, including Canadians, who have made contributions to those fields.',
      parentCode: 'CA-ON-SNC2D-A',
    },
    {
      code: 'CA-ON-SNC2D.A2.1',
      name: 'Identify science careers and their required education and training',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify and describe a variety of careers related to the fields of science under study (e.g., meteorologist, medical illustrator, geochemist, optical physicist) and the education and training necessary for these careers.',
      parentCode: 'CA-ON-SNC2D-A2',
    },
    {
      code: 'CA-ON-SNC2D.A2.2',
      name: 'Identify scientists, including Canadians, who contributed to these fields',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify scientists, including Canadians (e.g., Sheela Basrur, William Richard Peltier, Alice Wilson, Willard Doyle), who have made a contribution to the fields of science under study.',
      parentCode: 'CA-ON-SNC2D-A2',
    },

    // -------------------------------------------------------------------------
    // Strand B: Biology: Tissues, Organs, and Systems of Living Things
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-SNC2D-B',
      name: 'B. Biology: Tissues, Organs, and Systems of Living Things',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Big Ideas: Plants and animals, including humans, are made of specialized cells, tissues, and organs that are organized into systems; developments in medicine and medical technology can have social and ethical implications.',
      parentCode: 'CA-ON-SNC2D',
    },
    {
      code: 'CA-ON-SNC2D-B1',
      name: 'B1. Relating Science to Technology, Society, and the Environment',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation B1: Evaluate the importance of medical and other technological developments related to systems biology, and analyse their societal and ethical implications.',
      parentCode: 'CA-ON-SNC2D-B',
    },
    {
      code: 'CA-ON-SNC2D.B1.1',
      name: 'Analyse ethical issues in systems biology technologies (cloning, stem cells, transplants)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse, on the basis of research, ethical issues related to a technological development in the field of systems biology (e.g., cloning, stem-cell research, live organ transplants, transgenic transplants), and communicate their findings [IP, PR, AI, C]. Sample issue: DNA screening reveals genetic predisposition but raises privacy, choice, access, and ownership questions.',
      parentCode: 'CA-ON-SNC2D-B1',
    },
    {
      code: 'CA-ON-SNC2D.B1.2',
      name: 'Assess medical imaging technologies (ultrasound, X-rays, CT, MRI, biophotonics)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Assess the importance to human health and/or society of medical imaging technologies (e.g., ultrasound, X-rays, CT or CAT scan, MRI, microscopy, biophotonics) used in Canada in diagnosing or treating abnormalities in tissues, organs, and/or systems [AI, C].',
      parentCode: 'CA-ON-SNC2D-B1',
    },
    {
      code: 'CA-ON-SNC2D.B1.3',
      name: 'Describe public health strategies in systems biology and assess societal impact',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe public health strategies related to systems biology (e.g., cancer screening and prevention programs; vaccines against HPV and MMR; AIDS education), and assess their impact on society [AI, C].',
      parentCode: 'CA-ON-SNC2D-B1',
    },

    {
      code: 'CA-ON-SNC2D-B2',
      name: 'B2. Developing Skills of Investigation and Communication',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation B2: Investigate cell division, cell specialization, organs, and systems in animals and plants, using research and inquiry skills, including various laboratory techniques.',
      parentCode: 'CA-ON-SNC2D-B',
    },
    {
      code: 'CA-ON-SNC2D.B2.1',
      name: 'Use appropriate terminology for cells, tissues, organs, and living systems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use appropriate terminology related to cells, tissues, organs, and systems of living things, including, but not limited to: absorption, anaphase, capillaries, concentration, differentiation, diffusion, meristematic, mesophyll, phloem, prophase, red blood cells, regeneration, stomate, and xylem [C].',
      parentCode: 'CA-ON-SNC2D-B2',
    },
    {
      code: 'CA-ON-SNC2D.B2.2',
      name: 'Examine cells under a microscope to identify stages of mitosis',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Examine cells under a microscope or similar instrument to identify the various stages of mitosis in plants and animals [PR, AI].',
      parentCode: 'CA-ON-SNC2D-B2',
    },
    {
      code: 'CA-ON-SNC2D.B2.3',
      name: 'Examine plant and animal cells and draw labelled organelle diagrams',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Examine different plant and animal cells (e.g., cheek cells, onion cells) under a microscope or similar instrument, and draw labelled biological diagrams to show how the cells’ organelles differ [PR, C].',
      parentCode: 'CA-ON-SNC2D-B2',
    },
    {
      code: 'CA-ON-SNC2D.B2.4',
      name: 'Investigate specialized human and plant cells and diagram structural differences',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate, using a microscope or similar instrument, specialized cells in the human body or in plants, focusing on different types of cells (e.g., bone, muscle, leaf, root cells), and draw labelled biological diagrams to show the cells’ structural differences [PR, C].',
      parentCode: 'CA-ON-SNC2D-B2',
    },
    {
      code: 'CA-ON-SNC2D.B2.5',
      name: 'Compare cell division rates in cancerous and non-cancerous cells',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate the rate of cell division in cancerous and non-cancerous cells, using pictures, videos, or images, and predict the impact of this rate of cell division on an organism [PR, AI].',
      parentCode: 'CA-ON-SNC2D-B2',
    },
    {
      code: 'CA-ON-SNC2D.B2.6',
      name: 'Investigate organ system interrelationships via laboratory or simulated dissection',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate, through a laboratory or computer-simulated dissection of a plant, worm, fish, or frog, the interrelationships between organ systems of a plant or an animal (e.g., between root and leaf systems in a plant; between digestive and circulatory systems in an animal) [PR, AI].',
      parentCode: 'CA-ON-SNC2D-B2',
    },
    {
      code: 'CA-ON-SNC2D.B2.7',
      name: 'Research a disease or abnormality of human or plant tissues, organs, or systems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use a research process to investigate a disease or abnormality related to tissues, organs, or systems of humans or plants (e.g., heart disease, tobacco mosaic virus, wheat rust) [IP, PR, C].',
      parentCode: 'CA-ON-SNC2D-B2',
    },

    {
      code: 'CA-ON-SNC2D-B3',
      name: 'B3. Understanding Basic Concepts',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation B3: Demonstrate an understanding of the hierarchical organization of cells, from tissues, to organs, to systems in animals and plants.',
      parentCode: 'CA-ON-SNC2D-B',
    },
    {
      code: 'CA-ON-SNC2D.B3.1',
      name: 'Describe the cell cycle and explain mitosis in cell growth and tissue repair',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the cell cycle in plants and animals, and explain the importance of mitosis for the growth of cells and repair of tissues.',
      parentCode: 'CA-ON-SNC2D-B3',
    },
    {
      code: 'CA-ON-SNC2D.B3.2',
      name: 'Explain cell division and specialization in generating tissues and organs',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain the importance of cell division and cell specialization in generating new tissues and organs (e.g., division of stem cells into specialized muscle or nerve cells in humans; division of meristematic cells to expand and differentiate plant tissue).',
      parentCode: 'CA-ON-SNC2D-B3',
    },
    {
      code: 'CA-ON-SNC2D.B3.3',
      name: 'Explain hierarchical links between specialized cells, tissues, organs, and systems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain the links between specialized cells, tissues, organs, and systems in plants and animals (e.g., muscle and nerve cells form heart tissue in the circulatory system; granum and thylakoid structures in chloroplasts produce carbohydrates for plant growth).',
      parentCode: 'CA-ON-SNC2D-B3',
    },
    {
      code: 'CA-ON-SNC2D.B3.4',
      name: 'Explain the primary functions of major organ systems in animals',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain the primary functions of a variety of systems in animals (e.g., the circulatory system transports materials through the organism; the respiratory system supplies oxygen to and removes carbon dioxide from the body).',
      parentCode: 'CA-ON-SNC2D-B3',
    },
    {
      code: 'CA-ON-SNC2D.B3.5',
      name: 'Explain how animal or plant organ systems interact for survival',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain the interaction of different systems within an organism (e.g., the respiratory system brings oxygen into the body, and the circulatory system transports the oxygen to cells) and why such interactions are necessary for the organism’s survival.',
      parentCode: 'CA-ON-SNC2D-B3',
    },

    // -------------------------------------------------------------------------
    // Strand C: Chemistry: Chemical Reactions
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-SNC2D-C',
      name: 'C. Chemistry: Chemical Reactions',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Big Ideas: Chemicals react with each other in predictable ways; chemical reactions may have a negative impact on the environment, but they can also be used to address environmental challenges.',
      parentCode: 'CA-ON-SNC2D',
    },
    {
      code: 'CA-ON-SNC2D-C1',
      name: 'C1. Relating Science to Technology, Society, and the Environment',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation C1: Analyse a variety of safety and environmental issues associated with chemical reactions, including the ways in which chemical reactions can be applied to address environmental challenges.',
      parentCode: 'CA-ON-SNC2D-C',
    },
    {
      code: 'CA-ON-SNC2D.C1.1',
      name: 'Analyse safety and environmental issues of chemical reactions and products',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse, on the basis of research, various safety and environmental issues associated with chemical reactions and their reactants and/or product(s) (e.g., cyanide in gold mining, bridge metal corrosion, chlorine and bromine pool agents, mixing ammonia and bleach, WHMIS and MSDS) [IP, PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-C1',
    },
    {
      code: 'CA-ON-SNC2D.C1.2',
      name: 'Analyse how chemical properties and reactions solve environmental challenges',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse how an understanding of the properties of chemical substances and their reactions can be applied to solve environmental challenges (e.g., renewing the Great Lakes, neutralizing acid spills, scrubbing smokestack emissions, biological oil spill agents) [AI, C].',
      parentCode: 'CA-ON-SNC2D-C1',
    },

    {
      code: 'CA-ON-SNC2D-C2',
      name: 'C2. Developing Skills of Investigation and Communication',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation C2: Investigate, through inquiry, the characteristics of chemical reactions.',
      parentCode: 'CA-ON-SNC2D-C',
    },
    {
      code: 'CA-ON-SNC2D.C2.1',
      name: 'Use appropriate chemical reaction terminology (compounds, product, reactant)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use appropriate terminology related to chemical reactions, including, but not limited to: compounds, product, and reactant [C].',
      parentCode: 'CA-ON-SNC2D-C2',
    },
    {
      code: 'CA-ON-SNC2D.C2.2',
      name: 'Construct and diagram molecular models for simple chemical reactions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Construct molecular models to illustrate the structure of molecules in simple chemical reactions (e.g., C + O₂ → CO₂; 2H₂ + O₂ → 2H₂O), and produce diagrams of these models [PR, C].',
      parentCode: 'CA-ON-SNC2D-C2',
    },
    {
      code: 'CA-ON-SNC2D.C2.3',
      name: 'Investigate synthesis, decomposition, and displacement reactions in varied formats',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate simple chemical reactions, including synthesis, decomposition, and displacement reactions, and represent them using a variety of formats (e.g., molecular models, word equations, balanced chemical equations) [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-C2',
    },
    {
      code: 'CA-ON-SNC2D.C2.4',
      name: 'Investigate the law of conservation of mass and explain discrepancies',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use an inquiry process to investigate the law of conservation of mass in a chemical reaction (e.g., compare the values before and after the reaction), and account for any discrepancies [PR, AI].',
      parentCode: 'CA-ON-SNC2D-C2',
    },
    {
      code: 'CA-ON-SNC2D.C2.5',
      name: 'Plan and conduct an inquiry to observe evidence of chemical change',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Plan and conduct an inquiry to identify the evidence of chemical change (e.g., the formation of a gas or precipitate, a change in colour or odour, a change in temperature) [IP, PR, AI].',
      parentCode: 'CA-ON-SNC2D-C2',
    },
    {
      code: 'CA-ON-SNC2D.C2.6',
      name: 'Classify common substances as acidic, basic, or neutral using indicators',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Plan and conduct an inquiry to classify some common substances as acidic, basic, or neutral (e.g., use acid-base indicators or pH test strips to classify common household substances) [IP, PR, AI].',
      parentCode: 'CA-ON-SNC2D-C2',
    },

    {
      code: 'CA-ON-SNC2D-C3',
      name: 'C3. Understanding Basic Concepts',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation C3: Demonstrate an understanding of the general principles of chemical reactions, and various ways to represent them.',
      parentCode: 'CA-ON-SNC2D-C',
    },
    {
      code: 'CA-ON-SNC2D.C3.1',
      name: 'Relate chemical formulae, composition, and names of binary compounds',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the relationships between chemical formulae, composition, and names of binary compounds (e.g., carbon dioxide, CO₂, has two oxygen atoms and one carbon atom).',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.2',
      name: 'Explain balancing chemical equations via conservation of mass and atomic theory',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain, using the law of conservation of mass and atomic theory, the rationale for balancing chemical equations.',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.3',
      name: 'Describe types of observable evidence indicating chemical change',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the types of evidence that indicate chemical change (e.g., changes in colour, the production of a gas, the formation of a precipitate, the production or absorption of heat, the production of light).',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.4',
      name: 'Write word equations and balanced chemical equations for simple reactions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Write word equations and balanced chemical equations for simple chemical reactions (e.g., 2H₂ + O₂ → 2H₂O).',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.5',
      name: 'Describe reactants and products in synthesis, decomposition, and displacement reactions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe, on the basis of observation, the reactants in and products of a variety of chemical reactions, including synthesis, decomposition, and displacement reactions (e.g., burning magnesium, oxygen from hydrogen peroxide, iron and copper sulphate, fossil fuel combustion).',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.6',
      name: 'Describe the process of acid-base neutralization forming a salt and water',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the process of acid-base neutralization (i.e., an acid reacts with a base to form a salt and often water).',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.7',
      name: 'Describe how the pH scale classifies acidic, basic, and neutral solutions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe how the pH scale is used to classify solutions as acidic, basic, or neutral (e.g., a solution with a pH of 1 is highly acidic; a solution with a pH of 7 is neutral).',
      parentCode: 'CA-ON-SNC2D-C3',
    },
    {
      code: 'CA-ON-SNC2D.C3.8',
      name: 'Identify and write formulae for ionic, polyatomic, molecular compounds, and acids',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify simple ionic compounds (e.g., NaCl), simple compounds involving polyatomic ions (e.g., KNO₃, NaOH), molecular compounds (e.g., CO₂, H₂O, NH₃), and acids (e.g., HCl(aq), H₂SO₄(aq)), using the periodic table and common polyatomic ions (e.g., OH⁻, SO₄²⁻), and write the formulae.',
      parentCode: 'CA-ON-SNC2D-C3',
    },

    // -------------------------------------------------------------------------
    // Strand D: Earth and Space Science: Climate Change
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-SNC2D-D',
      name: 'D. Earth and Space Science: Climate Change',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Big Ideas: Earth’s climate is dynamic and is the result of interacting systems and processes; global climate change is influenced by both natural and human factors; climate change affects living things and natural systems; people have the responsibility to assess their impact and take action.',
      parentCode: 'CA-ON-SNC2D',
    },
    {
      code: 'CA-ON-SNC2D-D1',
      name: 'D1. Relating Science to Technology, Society, and the Environment',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation D1: Analyse some of the effects of climate change around the world, and assess the effectiveness of initiatives that attempt to address the issue of climate change.',
      parentCode: 'CA-ON-SNC2D-D',
    },
    {
      code: 'CA-ON-SNC2D.D1.1',
      name: 'Analyse positive and negative effects of climate change on humans and ecosystems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse current and/or potential effects, both positive and negative, of climate change on human activity and natural systems (e.g., Arctic ice shrinkage affecting polar bears and Inuit lifestyles, desertification and famine, coastal flooding and water-borne disease, extended growing seasons, Ontario smog days) [AI, C].',
      parentCode: 'CA-ON-SNC2D-D1',
    },
    {
      code: 'CA-ON-SNC2D.D1.2',
      name: 'Assess climate change initiatives and propose further courses of action',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Assess, on the basis of research, the effectiveness of some current individual, regional, national, or international initiatives that address climate change (e.g., Drive Clean, ENERGY STAR, building retrofit rebates, carbon offsets, tree planting, municipal recycling, IPCC), and propose a further course of action [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-D1',
    },

    {
      code: 'CA-ON-SNC2D-D2',
      name: 'D2. Developing Skills of Investigation and Communication',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation D2: Investigate various natural and human factors that influence Earth’s climate and climate change.',
      parentCode: 'CA-ON-SNC2D-D',
    },
    {
      code: 'CA-ON-SNC2D.D2.1',
      name: 'Use appropriate climate change terminology (albedo, anthropogenic, heat sinks)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use appropriate terminology related to climate change, including, but not limited to: albedo, anthropogenic, atmosphere, cycles, heat sinks, and hydrosphere [C].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.2',
      name: 'Build a model comparing natural and anthropogenic greenhouse effects',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Design and build a model to illustrate the natural greenhouse effect, and use the model to explain the anthropogenic greenhouse effect [IP, PR, C].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.3',
      name: 'Analyse proxy climate data (ice cores, tree rings, lake cores, fossils)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse different sources of scientific data (e.g., lake cores, tree rings, fossils and preserved organisms, ice cores) for evidence of natural climate change and climate change influenced by human activity [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.4',
      name: 'Investigate climate cause-and-effect hypotheses using simulations and trend data',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate a popular hypothesis on a cause-and-effect relationship having to do with climate change (e.g., fossil fuels or atmospheric CO₂ and rising temperatures; severe storms) using simulations and/or time-trend data (e.g., Statistics Canada and Environment Canada) [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.5',
      name: 'Investigate heat transfer within the hydrosphere and atmosphere',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate, through laboratory inquiry or simulations, the effects of heat transfer within the hydrosphere and atmosphere [PR, AI].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.6',
      name: 'Investigate how water in solid, liquid, and vapour states influences climate',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate, through laboratory inquiry or simulations, how water in its various states influences climate patterns (e.g., water bodies moderate climate, water vapour is a greenhouse gas, ice increases Earth’s albedo) [PR, AI].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.7',
      name: 'Investigate ocean currents’ influence on heat transfer and precipitation',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Investigate, through research or simulations, the influence of ocean currents on local and global heat transfer and precipitation patterns [PR, AI].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.8',
      name: 'Classify regional climate and compare with other Ontario and global regions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Classify the climate of their local region using various tools or systems (e.g., Ecoregions of Canada, bioclimate profiles), and compare their region to other regions in Ontario, Canada, and the world [AI, C].',
      parentCode: 'CA-ON-SNC2D-D2',
    },
    {
      code: 'CA-ON-SNC2D.D2.9',
      name: 'Compare perspectives and biases in scientific and non-scientific climate media',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Compare different perspectives and/or biases evident in discussions of climate change in scientific and non-scientific media (e.g., with reference to knowledge, beliefs, and values) [AI, C].',
      parentCode: 'CA-ON-SNC2D-D2',
    },

    {
      code: 'CA-ON-SNC2D-D3',
      name: 'D3. Understanding Basic Concepts',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation D3: Demonstrate an understanding of natural and human factors, including the greenhouse effect, that influence Earth’s climate and contribute to climate change.',
      parentCode: 'CA-ON-SNC2D-D',
    },
    {
      code: 'CA-ON-SNC2D.D3.1',
      name: 'Describe principal components of Earth’s climate system and how it works',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the principal components of Earth’s climate system (e.g., the sun, oceans, and atmosphere; the topography and configuration of land masses) and how the system works.',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.2',
      name: 'Explain heat transfer in hydrosphere and atmosphere and effects on currents',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe and explain heat transfer in the hydrosphere and atmosphere and its effects on air and water currents.',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.3',
      name: 'Distinguish between the natural and anthropogenic greenhouse effects',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the natural greenhouse effect, explain its importance for life, and distinguish it from the anthropogenic greenhouse effect.',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.4',
      name: 'Identify natural phenomena and human activities affecting Canada’s climate role',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify natural phenomena (e.g., plate tectonics, uplift and weathering, solar radiance, cosmic ray cycles) and human activities (e.g., forest fires, deforestation, burning fossil fuels, industrial emissions) known to affect climate, and describe the role of both in Canada’s contribution to climate change.',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.5',
      name: 'Describe natural and anthropogenic sources and sinks of greenhouse gases',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the principal sources and sinks, both natural and/or anthropogenic, of greenhouse gases (e.g., carbon dioxide, methane, nitrous oxide, halocarbons, water vapour).',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.6',
      name: 'Describe how carbon and nitrogen compounds trap heat in atmosphere and oceans',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe how different carbon and nitrogen compounds (e.g., carbon dioxide, methane, nitrous oxide) influence the trapping of heat in the atmosphere and hydrosphere.',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.7',
      name: 'Describe causes and effects of greenhouse warming, ozone depletion, and smog',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe, in general terms, the causes and effects of the anthropogenic greenhouse effect, the depletion of stratospheric and tropospheric ozone, and the formation of ground-level ozone and smog.',
      parentCode: 'CA-ON-SNC2D-D3',
    },
    {
      code: 'CA-ON-SNC2D.D3.8',
      name: 'Identify and describe global climate change indicators',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify and describe indicators of global climate change (e.g., changes in glacial and polar ice, sea levels, wind patterns, and global carbon budget assessments).',
      parentCode: 'CA-ON-SNC2D-D3',
    },

    // -------------------------------------------------------------------------
    // Strand E: Physics: Light and Geometric Optics
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-SNC2D-E',
      name: 'E. Physics: Light and Geometric Optics',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Big Ideas: Light has characteristics and properties that can be manipulated with mirrors and lenses for a range of uses; society has benefited from the development of a range of optical devices and technologies.',
      parentCode: 'CA-ON-SNC2D',
    },
    {
      code: 'CA-ON-SNC2D-E1',
      name: 'E1. Relating Science to Technology, Society, and the Environment',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation E1: Evaluate the effectiveness of technological devices and procedures designed to make use of light, and assess their social benefits.',
      parentCode: 'CA-ON-SNC2D-E',
    },
    {
      code: 'CA-ON-SNC2D.E1.1',
      name: 'Analyse technologies related to human vision (glasses, laser surgery, sensors)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse a technological device or procedure related to human perception of light (e.g., eyeglasses, contact lenses, infrared or low-light vision sensors, laser surgery), and evaluate its effectiveness [AI, C].',
      parentCode: 'CA-ON-SNC2D-E1',
    },
    {
      code: 'CA-ON-SNC2D.E1.2',
      name: 'Analyse optical devices (microscope, camera, retroreflector, solar oven) in society',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Analyse a technological device that uses the properties of light (e.g., microscope, retroreflector, solar oven, camera, optical fibres), and explain how it has enhanced society [AI, C].',
      parentCode: 'CA-ON-SNC2D-E1',
    },

    {
      code: 'CA-ON-SNC2D-E2',
      name: 'E2. Developing Skills of Investigation and Communication',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation E2: Investigate, through inquiry, the properties of light, and predict its behaviour, particularly with respect to reflection in plane and curved mirrors and refraction in converging lenses.',
      parentCode: 'CA-ON-SNC2D-E',
    },
    {
      code: 'CA-ON-SNC2D.E2.1',
      name: 'Use appropriate optics terminology (incidence, reflection, refraction, focal point)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use appropriate terminology related to light and optics, including, but not limited to: angle of incidence, angle of reflection, angle of refraction, focal point, luminescence, magnification, mirage, and virtual image [C].',
      parentCode: 'CA-ON-SNC2D-E2',
    },
    {
      code: 'CA-ON-SNC2D.E2.2',
      name: 'Investigate the laws of reflection in plane and curved mirrors with ray diagrams',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use an inquiry process to investigate the laws of reflection, using plane and curved mirrors, and draw ray diagrams to summarize their findings [PR, C].',
      parentCode: 'CA-ON-SNC2D-E2',
    },
    {
      code: 'CA-ON-SNC2D.E2.3',
      name: 'Predict and test qualitative image characteristics in plane and curved mirrors',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Predict the qualitative characteristics of images formed by plane and curved mirrors (e.g., location, relative distance, orientation, and size in plane mirrors; location, orientation, size, type in curved mirrors), test their predictions through inquiry, and summarize their findings [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-E2',
    },
    {
      code: 'CA-ON-SNC2D.E2.4',
      name: 'Investigate refraction across media of different refractive indices',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use an inquiry process to investigate the refraction of light as it passes through media of different refractive indices, compile data on their findings, and analyse the data to determine if there is a trend [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-E2',
    },
    {
      code: 'CA-ON-SNC2D.E2.5',
      name: 'Predict and test image position and characteristics for converging lenses',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Predict, using ray diagrams and algebraic equations, the position and characteristics of an image produced by a converging lens, and test their predictions through inquiry [PR, AI, C].',
      parentCode: 'CA-ON-SNC2D-E2',
    },
    {
      code: 'CA-ON-SNC2D.E2.6',
      name: 'Calculate light velocity using refractive indices and relate to refraction angles',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Calculate, using the indices of refraction, the velocity of light as it passes through a variety of media, and explain the angles of refraction with reference to the variations in velocity [PR, C].',
      parentCode: 'CA-ON-SNC2D-E2',
    },

    {
      code: 'CA-ON-SNC2D-E3',
      name: 'E3. Understanding Basic Concepts',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation E3: Demonstrate an understanding of various characteristics and properties of light, particularly with respect to reflection in mirrors and reflection and refraction in lenses.',
      parentCode: 'CA-ON-SNC2D-E',
    },
    {
      code: 'CA-ON-SNC2D.E3.1',
      name: 'Describe light emission types (chemiluminescence, bioluminescence, LED, etc.)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe and explain various types of light emissions (e.g., chemiluminescence, bioluminescence, incandescence, fluorescence, phosphorescence, triboluminescence; from an electric discharge or light-emitting diode [LED]).',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.2',
      name: 'Identify and label visible and invisible regions of the electromagnetic spectrum',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify and label the visible and invisible regions of the electromagnetic spectrum.',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.3',
      name: 'Describe mirror images using ray diagrams and algebraic equations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe, on the basis of observation, the characteristics and positions of images formed by plane and curved mirrors (e.g., location, orientation, size, type), with the aid of ray diagrams and algebraic equations, where appropriate.',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.4',
      name: 'Explain conditions for partial reflection/refraction and total internal reflection',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain the conditions required for partial reflection/refraction and for total internal reflection in lenses, and describe the reflection/refraction using labelled ray diagrams.',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.5',
      name: 'Describe converging lens image properties with the aid of ray diagrams',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe the characteristics and positions of images formed by converging lenses (e.g., orientation, size, type), with the aid of ray diagrams.',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.6',
      name: 'Explain how mirror and lens properties govern optical instruments',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify ways in which the properties of mirrors and lenses (both converging and diverging) determine their use in optical instruments (e.g., cameras, telescopes, binoculars, microscopes).',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.7',
      name: 'Identify qualitative and quantitative factors affecting refraction across media',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify the factors, in qualitative and quantitative terms, that affect the refraction of light as it passes from one medium to another.',
      parentCode: 'CA-ON-SNC2D-E3',
    },
    {
      code: 'CA-ON-SNC2D.E3.8',
      name: 'Explain natural optical phenomena (apparent depth, shimmering, mirage, rainbow)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe properties of light, and use them to explain naturally occurring optical phenomena (e.g., apparent depth, shimmering, a mirage, a rainbow).',
      parentCode: 'CA-ON-SNC2D-E3',
    },
  ],
};
